package com.chessanalyzer;

import com.chessanalyzer.analysis.Analysis;
import com.chessanalyzer.analysis.AnalysisRepository;
import com.chessanalyzer.analysis.AnalysisService;
import com.chessanalyzer.analysis.AnalysisStatus;
import com.chessanalyzer.analysis.AnalysisView;
import com.chessanalyzer.analysis.Classification;
import com.chessanalyzer.chess.Color;
import com.chessanalyzer.chesscom.ChessComClient;
import com.chessanalyzer.chesscom.ChessComGame;
import com.chessanalyzer.chesscom.ChessComGame.ChessComPlayer;
import com.chessanalyzer.game.GameDetail;
import com.chessanalyzer.game.GameRepository;
import com.chessanalyzer.game.GameSource;
import com.chessanalyzer.game.GameSummary;
import com.chessanalyzer.game.PageResponse;
import com.chessanalyzer.game.SyncResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

/**
 * End-to-end test of the REAL application: real Spring context, real HTTP server,
 * real Flyway migrations, real Hibernate, real PostgreSQL, real @Async thread pool.
 * Only Chess.com is faked (tests must not depend on the internet).
 *
 * How the pieces connect:
 *  - @Testcontainers + @Container: before the tests, start a throw-away "postgres:17"
 *    Docker container; stop it afterwards. Needs Docker running.
 *  - @ServiceConnection: Spring Boot reads the container's random port/user/password
 *    and points spring.datasource.* at it, overriding application.yml.
 *  - @SpringBootTest(RANDOM_PORT): starts the whole app on a free port, like `mvn spring-boot:run`.
 *  - @MockitoBean: replaces the ChessComClient bean inside the app with a Mockito mock.
 *
 * Unit tests prove each class works alone; this proves they work TOGETHER
 * (SQL migrations match entities, transactions commit, async jobs finish, JSON is right).
 */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"my-engine.max-depth=2", "my-engine.time-limit-ms=500",   // keep the engine quick
                "lichess.explorer-token=",    // no token, whatever is set on this machine
                "auto-analysis.enabled=false"})   // tests start their own analyses (AutoAnalysisTest covers the automatic ones)
class AppIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    // The CURRENT month: a re-sync only fetches archives from the month of the last sync onward,
    // so a fixed month (e.g. 2026/11) would silently be skipped once the calendar moves past it.
    private static final String ARCHIVE = "https://api.chess.com/pub/player/alice/games/"
            + YearMonth.now(ZoneOffset.UTC).toString().replace('-', '/');

    @MockitoBean
    ChessComClient chessCom;

    @LocalServerPort
    int port;

    RestClient http;

    @BeforeEach
    void setUp() {
        http = new TestBrowser(port).http;   // keeps cookies and sends the CSRF header, like the React app
        when(chessCom.fetchArchiveUrls("alice")).thenReturn(List.of(ARCHIVE));
        when(chessCom.fetchGames(ARCHIVE)).thenReturn(List.of(scholarsMate()));
    }

    @Test
    void importBrowseAndAnalyseAGame() throws InterruptedException {
        // 1. Import (twice: the second sync must not create duplicates).
        SyncResult first = http.post().uri("/api/players/Alice/sync").retrieve().body(SyncResult.class);
        assertEquals(1, first.imported());
        SyncResult second = http.post().uri("/api/players/alice/sync").retrieve().body(SyncResult.class);
        assertEquals(0, second.imported());
        assertEquals(1, second.alreadyStored());

        // 2. Browse the list.
        PageResponse<GameSummary> page = http.get().uri("/api/players/alice/games").retrieve()
                .body(new ParameterizedTypeReference<>() { });
        assertEquals(1, page.totalElements());
        GameSummary summary = page.content().getFirst();
        assertEquals("LOSS", summary.outcome());   // alice was black and got mated

        // 3. Open the game with all its moves.
        GameDetail game = http.get().uri("/api/games/{id}", summary.id()).retrieve().body(GameDetail.class);
        assertEquals(7, game.moves().size());
        assertEquals("h5f7", game.moves().getLast().uci());

        // 3b. Move statistics from the app's own games: after 1. e4 e5 2. Bc4 Nc6 3. Qh5 (only in this game),
        //     the one game continued 3... Nf6 and White won.
        Map<?, ?> stats = http.get().uri(uri -> uri.path("/api/openings/stats").queryParam("source", "games")
                        .queryParam("fen", game.moves().get(4).fenAfter()).build())
                .retrieve().body(Map.class);
        List<?> next = (List<?>) stats.get("moves");
        assertEquals(1, next.size());
        assertEquals("Nf6", ((Map<?, ?>) next.getFirst()).get("san"));
        assertEquals(1, ((Number) stats.get("white")).intValue());

        // The Lichess database without a token: 503 with a message saying how to switch it on.
        HttpServerErrorException noToken = assertThrows(HttpServerErrorException.class, () -> http.get()
                .uri(uri -> uri.path("/api/openings/stats").queryParam("source", "lichess")
                        .queryParam("fen", game.startFen()).build())
                .retrieve().body(String.class));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, noToken.getStatusCode());
        // …and the page can find that out first, to show the app's own games instead.
        Map<?, ?> sources = http.get().uri("/api/openings/stats/sources").retrieve().body(Map.class);
        assertEquals(false, sources.get("lichess"));
        assertEquals(true, sources.get("games"));

        // 4. Analyse it with our own engine (fast, and no Stockfish needed on the test machine).
        ResponseEntity<AnalysisView> started = http.post()
                .uri("/api/games/{id}/analysis?engine=my-engine&depth=2", summary.id())
                .retrieve().toEntity(AnalysisView.class);
        assertEquals(HttpStatus.ACCEPTED, started.getStatusCode());

        // 5. Poll like the browser does until the background job finishes.
        AnalysisView analysis = started.getBody();
        for (int i = 0; i < 60 && analysis.status() != AnalysisStatus.DONE && analysis.status() != AnalysisStatus.FAILED; i++) {
            Thread.sleep(500);
            analysis = http.get().uri("/api/games/{id}/analysis?engine=my-engine", summary.id())
                    .retrieve().body(AnalysisView.class);
        }
        assertEquals(AnalysisStatus.DONE, analysis.status(), "error: " + analysis.error());
        assertEquals(7, analysis.moves().size());
        assertEquals(Classification.BEST, analysis.moves().getLast().classification());   // Qxf7# is the best move
        assertNotNull(analysis.accuracyWhite());
    }

    @Test
    void pastedPgnBecomesAGameWithMoves() {
        String pgn = """
                [White "Me"]
                [Black "Friend"]
                [Result "0-1"]
                [WhiteElo "1200"]

                1. f3 e5 2. g4 Qh4# 0-1
                """;
        ResponseEntity<GameSummary> created = http.post().uri("/api/games/import")
                .body(Map.of("text", pgn, "playerColor", "WHITE"))
                .retrieve().toEntity(GameSummary.class);
        assertEquals(HttpStatus.CREATED, created.getStatusCode());
        GameSummary summary = created.getBody();
        assertEquals(GameSource.PASTED, summary.source());
        assertEquals("LOSS", summary.outcome());
        assertEquals(1200, summary.whiteRating());

        GameDetail game = http.get().uri("/api/games/{id}", summary.id()).retrieve().body(GameDetail.class);
        assertEquals(4, game.moves().size());
        assertEquals(null, game.chesscomUrl());
    }

    @Autowired AnalysisRepository analysisRepository;
    @Autowired AnalysisService analysisService;
    @Autowired GameRepository gameRepository;

    /** Render's free plan sleeps mid-review: on waking, unfinished reviews (and ones failed that way) run again. */
    @Test
    void reviewsCutOffByARestartCarryOnAfterwards() throws InterruptedException {
        GameSummary game = http.post().uri("/api/games/import")
                .body(Map.of("text", "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *", "playerColor", "WHITE"))
                .retrieve().body(GameSummary.class);
        var entity = gameRepository.findById(game.id()).orElseThrow();
        long unfinished = analysisRepository.save(new Analysis(entity, "my-engine", 2)).getId();   // left PENDING
        long failed = analysisRepository.save(new Analysis(entity, "my-engine", 2)).getId();
        analysisRepository.markFailed(failed, "The server restarted before this analysis finished. Run it again.");

        analysisService.resumeInterruptedAnalyses();   // what happens when the app starts

        for (long id : List.of(unfinished, failed)) {
            AnalysisStatus status = null;
            for (int i = 0; i < 60 && status != AnalysisStatus.DONE; i++) {
                Thread.sleep(250);
                status = analysisRepository.findById(id).orElseThrow().getStatus();
            }
            assertEquals(AnalysisStatus.DONE, status, "analysis " + id);
        }
    }

    @Test
    void finishedBotGamesAreStoredAndListed() {
        String pgn = """
                [Event "Game vs bot"]
                [White "You"]
                [Black "Casual (bot)"]
                [Result "1-0"]
                [TimeControl "300+0"]

                1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 1-0
                """;
        ResponseEntity<GameSummary> created = http.post().uri("/api/bot-games")
                .body(Map.of("pgn", pgn, "you", "WHITE"))
                .retrieve().toEntity(GameSummary.class);
        assertEquals(HttpStatus.CREATED, created.getStatusCode());
        GameSummary game = created.getBody();
        assertEquals(GameSource.BOT, game.source());
        assertEquals("WIN", game.outcome());
        assertEquals("blitz", game.timeClass());   // 5 minutes

        // Logged out, the browser lists its games by id; without the id, they aren't anyone's to see.
        GameSummary[] mine = http.get().uri("/api/bot-games?ids={id}", game.id()).retrieve().body(GameSummary[].class);
        assertEquals(List.of(game.id()), Arrays.stream(mine).map(GameSummary::id).toList());
        assertEquals(0, http.get().uri("/api/bot-games").retrieve().body(GameSummary[].class).length);
    }

    @Test
    void chessComLinkIsFetchedAndYourSideDetected() {
        String pgn = "[Site \"Chess.com\"]\n[White \"bob\"]\n[Black \"alice\"]\n[Result \"0-1\"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n";
        when(chessCom.fetchFinishedGamePgn("live", 4242L)).thenReturn(pgn);

        // What a phone's share menu sends: some text with the link inside.
        GameSummary summary = http.post().uri("/api/games/import")
                .body(Map.of("text", "Check out my game! https://www.chess.com/game/live/4242?username=alice",
                        "asPlayer", "alice"))
                .retrieve().body(GameSummary.class);
        assertEquals(Color.BLACK, summary.playerColor());   // alice was black -> board flipped for her
        assertEquals("WIN", summary.outcome());
    }

    @Test
    void unfinishedChessComPgnIsRefused() {
        String live = "[Site \"Chess.com\"]\n[White \"a\"]\n[Black \"b\"]\n[Result \"*\"]\n\n1. e4 e5 *\n";
        HttpClientErrorException refused = assertThrows(HttpClientErrorException.class,
                () -> http.post().uri("/api/games/import").body(Map.of("text", live)).retrieve().body(String.class));
        assertTrue(refused.getResponseBodyAs(ProblemDetail.class).getDetail().contains("still being played"));
    }

    @Test
    void pastedFenBecomesAGameStartingThere() {
        String fen = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
        GameSummary summary = http.post().uri("/api/games/import")
                .body(Map.of("text", fen)).retrieve().body(GameSummary.class);
        GameDetail game = http.get().uri("/api/games/{id}", summary.id()).retrieve().body(GameDetail.class);
        assertEquals(fen, game.startFen());
        assertEquals(0, game.moves().size());
    }

    @Test
    void badPastesGiveReadable400s() {
        HttpClientErrorException illegal = assertThrows(HttpClientErrorException.class,
                () -> http.post().uri("/api/games/import").body(Map.of("text", "1. e4 e5 2. Ke3"))
                        .retrieve().body(String.class));
        assertEquals(HttpStatus.BAD_REQUEST, illegal.getStatusCode());
        assertTrue(illegal.getResponseBodyAs(ProblemDetail.class).getDetail().startsWith("Illegal move 'Ke3'"));

        HttpClientErrorException noKing = assertThrows(HttpClientErrorException.class,
                () -> http.post().uri("/api/games/import").body(Map.of("text", "8/8/8/8/8/8/8/K7 w - - 0 1"))
                        .retrieve().body(String.class));
        assertEquals(HttpStatus.BAD_REQUEST, noKing.getStatusCode());
    }

    static boolean stockfishInstalled() {
        return java.nio.file.Files.isExecutable(java.nio.file.Path.of("/usr/games/stockfish"));
    }

    record NextPuzzle(Map<String, Object> puzzle, long due, long total) {
    }

    record Attempt(boolean correct, String solutionUci, String yourMoveSan) {
    }

    @Test
    @org.junit.jupiter.api.condition.EnabledIf("stockfishInstalled")
    void yourBlundersBecomePuzzles() throws InterruptedException {
        // "Me" (white) blunders with 2. g4?? allowing Qh4#.
        String pgn = "[White \"Me\"]\n[Black \"Friend\"]\n[Result \"0-1\"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n";
        GameSummary game = http.post().uri("/api/games/import").body(Map.of("text", pgn, "playerColor", "WHITE"))
                .retrieve().body(GameSummary.class);

        AnalysisView analysis = http.post().uri("/api/games/{id}/analysis?engine=stockfish&depth=10", game.id())
                .retrieve().body(AnalysisView.class);
        for (int i = 0; i < 60 && analysis.status() != AnalysisStatus.DONE; i++) {
            Thread.sleep(500);
            analysis = http.get().uri("/api/games/{id}/analysis?engine=stockfish", game.id()).retrieve().body(AnalysisView.class);
        }
        assertEquals(AnalysisStatus.DONE, analysis.status());

        NextPuzzle next = http.get().uri("/api/puzzles/next").retrieve().body(NextPuzzle.class);
        assertNotNull(next.puzzle(), "a puzzle should have been made from the blunder");
        assertTrue(next.due() >= 1);
        Number id = (Number) next.puzzle().get("id");
        String yourBlunderSan = (String) next.puzzle().get("playedSan");
        assertTrue(Set.of("f3", "g4").contains(yourBlunderSan), yourBlunderSan);   // only YOUR (white's) moves
        String yourBlunderUci = yourBlunderSan.equals("g4") ? "g2g4" : "f2f3";

        // Repeating the blunder is wrong; the engine's move is right.
        Attempt wrong = http.post().uri("/api/puzzles/{id}/attempt", id).body(Map.of("uci", yourBlunderUci))
                .retrieve().body(Attempt.class);
        assertFalse(wrong.correct());
        Attempt right = http.post().uri("/api/puzzles/{id}/attempt", id).body(Map.of("uci", wrong.solutionUci()))
                .retrieve().body(Attempt.class);
        assertTrue(right.correct());
    }

    record Split(String label, long games, long wins, long losses, long draws) {
    }

    record Point(String month, double value, long games) {
    }

    record Stats(Split total, List<Split> byColor, List<Split> openings, List<Point> rating) {
    }

    @Test
    void statsAreComputedBySql() {
        // Three games for "zara": a win as White, a loss as Black, a draw as White.
        String[] pgns = {
                "[White \"Zara\"]\n[Black \"x\"]\n[Result \"1-0\"]\n[WhiteElo \"1500\"]\n[Date \"2026.10.05\"]\n[Opening \"Italian Game: Giuoco Piano\"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 1-0\n",
                "[White \"y\"]\n[Black \"zara\"]\n[Result \"1-0\"]\n[BlackElo \"1480\"]\n[Date \"2026.10.20\"]\n[Opening \"French Defense\"]\n\n1. e4 e6 1-0\n",
                "[White \"zara\"]\n[Black \"z\"]\n[Result \"1/2-1/2\"]\n[WhiteElo \"1520\"]\n[Date \"2026.11.02\"]\n[Opening \"Italian Game\"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 1/2-1/2\n",
        };
        for (String pgn : pgns) {
            http.post().uri("/api/games/import").body(Map.of("text", pgn)).retrieve().toBodilessEntity();
        }

        Stats stats = http.get().uri("/api/players/Zara/stats").retrieve().body(Stats.class);
        assertEquals(new Split("All", 3, 1, 1, 1), stats.total());
        assertEquals(new Split("WHITE", 2, 1, 0, 1), stats.byColor().getFirst());
        assertEquals(new Split("Italian Game", 2, 1, 0, 1), stats.openings().getFirst());   // name from [Opening]
        assertEquals(List.of(new Point("2026-10", 1490, 2), new Point("2026-11", 1520, 1)), stats.rating());
    }

    @Test
    void errorsAreProblemDetailJson() {
        HttpClientErrorException notFound = assertThrows(HttpClientErrorException.class,
                () -> http.get().uri("/api/games/999999").retrieve().body(String.class));
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
        assertEquals("Game not found: 999999", notFound.getResponseBodyAs(ProblemDetail.class).getDetail());

        HttpClientErrorException badEngine = assertThrows(HttpClientErrorException.class,
                () -> http.post().uri("/api/games/1/analysis?engine=nope").retrieve().body(String.class));
        assertEquals(HttpStatus.BAD_REQUEST, badEngine.getStatusCode());
    }

    @Test
    void reactAppIsServedForPageUrls() {
        // index.html exists only after `npm run build`; then both "/" and "/games/1" return it.
        // Without a frontend build Spring answers 404 for both, which is also consistent.
        HttpStatus home = statusOf("/");
        assertEquals(home, statusOf("/games/1"));
    }

    private HttpStatus statusOf(String path) {
        Integer code = http.get().uri(path).exchange((req, res) -> res.getStatusCode().value());
        return HttpStatus.valueOf(code);
    }

    private static ChessComGame scholarsMate() {
        String pgn = """
                [White "bob"]
                [Black "alice"]
                [Result "1-0"]
                [ECO "C23"]

                1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0
                """;
        return new ChessComGame("https://www.chess.com/game/live/1", pgn, "blitz", "chess", 1763650000L,
                new ChessComPlayer("bob", 1500, "win"), new ChessComPlayer("alice", 1480, "checkmated"));
    }
}
