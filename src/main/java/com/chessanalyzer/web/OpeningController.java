package com.chessanalyzer.web;

import com.chessanalyzer.chess.Color;
import com.chessanalyzer.opening.MoveStatsService;
import com.chessanalyzer.opening.MoveStatsService.MoveStats;
import com.chessanalyzer.opening.OpeningService;
import com.chessanalyzer.opening.OpeningService.LineDetail;
import com.chessanalyzer.opening.OpeningService.LineSummary;
import com.chessanalyzer.opening.OpeningService.PositionInfo;
import com.chessanalyzer.opening.OpeningService.Report;
import com.chessanalyzer.opening.RepertoireService;
import com.chessanalyzer.opening.RepertoireService.RepertoireView;
import com.chessanalyzer.user.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;

/**
 * The Openings page. Exploring and practising need no account; the repertoire
 * (/api/repertoire/**) belongs to the logged-in user (see SecurityConfig).
 */
@RestController
public class OpeningController {

    private final OpeningService openings;
    private final RepertoireService repertoire;
    private final MoveStatsService moveStats;

    public OpeningController(OpeningService openings, RepertoireService repertoire, MoveStatsService moveStats) {
        this.openings = openings;
        this.repertoire = repertoire;
        this.moveStats = moveStats;
    }

    /** GET /api/openings?q=sicilian najdorf — named lines matching every word (or an ECO code like B90). */
    @GetMapping("/api/openings")
    public List<LineSummary> search(@RequestParam(defaultValue = "") String q,
                                    @RequestParam(defaultValue = "30") int limit) {
        return openings.search(q, limit);
    }

    /** GET /api/openings/family?name=Sicilian Defense — that opening's lines and all its variations. */
    @GetMapping("/api/openings/family")
    public List<LineSummary> family(@RequestParam String name) {
        return openings.family(name);
    }

    /** GET /api/openings/replay?moves=e4 c5 Nf3 — the moves played out, with every position. */
    @GetMapping("/api/openings/replay")
    public LineDetail replay(@RequestParam String moves) {
        return openings.replay(splitMoves(moves));
    }

    /** GET /api/openings/position?fen=... — the opening name here and the book moves from here. */
    @GetMapping("/api/openings/position")
    public PositionInfo position(@RequestParam String fen) {
        return openings.position(fen);
    }

    /**
     * GET /api/openings/stats?fen=...&source=lichess&ratings=1600,1800&speeds=blitz,rapid
     * How often each move was played here and how those games ended.
     * source = lichess | masters | games (the games stored in this app).
     */
    @GetMapping("/api/openings/stats")
    public MoveStats stats(@RequestParam String fen,
                           @RequestParam(defaultValue = "games") String source,
                           @RequestParam(defaultValue = "") String ratings,
                           @RequestParam(defaultValue = "") String speeds) {
        MoveStatsService.Source db = MoveStatsService.Source.valueOf(source.toUpperCase(java.util.Locale.ROOT));  // bad name -> 400
        List<String> speedList = speeds.isBlank() ? List.of() : List.of(speeds.split(","));
        return moveStats.stats(fen, db, MoveStatsService.parseBands(ratings), speedList);
    }

    /**
     * GET /api/openings/stats/sources — which databases work on this server, e.g. {"lichess": false}
     * without a Lichess token. The page then shows the app's own games instead of failing first.
     */
    @GetMapping("/api/openings/stats/sources")
    public java.util.Map<String, Boolean> statsSources() {
        return java.util.Map.of("lichess", moveStats.lichessAvailable(), "games", true);
    }

    /** GET /api/openings/report?player=edward_nova — your openings and where you leave theory. */
    @GetMapping("/api/openings/report")
    public Report report(@RequestParam String player) {
        if (player.isBlank()) throw new IllegalArgumentException("Give a username");
        return openings.report(player);
    }

    // ---------------------------------------------------------------- repertoire (login needed)

    public record AddLineRequest(String moves, Color color) {
    }

    public record PractisedRequest(boolean perfect) {
    }

    @GetMapping("/api/repertoire")
    public List<RepertoireView> list(@AuthenticationPrincipal UserPrincipal me) {
        return repertoire.list(me);
    }

    /** POST /api/repertoire {"moves": "e4 c5 Nf3 d6", "color": "BLACK"} */
    @PostMapping("/api/repertoire")
    @ResponseStatus(HttpStatus.CREATED)
    public RepertoireView add(@AuthenticationPrincipal UserPrincipal me, @RequestBody AddLineRequest body) {
        return repertoire.add(me, splitMoves(body.moves()), body.color());
    }

    @DeleteMapping("/api/repertoire/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id) {
        repertoire.remove(me, id);
    }

    /** POST /api/repertoire/7/practised {"perfect": true} — after playing the whole line. */
    @PostMapping("/api/repertoire/{id}/practised")
    public RepertoireView practised(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id,
                                    @RequestBody PractisedRequest body) {
        return repertoire.practised(me, id, body.perfect());
    }

    /** "e4 c5  Nf3" -> [e4, c5, Nf3]; also accepts move numbers ("1. e4 c5 2. Nf3"). */
    static List<String> splitMoves(String moves) {
        if (moves == null) return List.of();
        return Arrays.stream(moves.trim().split("\\s+"))
                .filter(t -> !t.isEmpty() && !t.matches("\\d+\\.+"))
                .toList();
    }
}
