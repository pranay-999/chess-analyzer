package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Board;
import com.chessanalyzer.chess.Color;
import com.chessanalyzer.chess.Move;
import com.chessanalyzer.chess.OpeningBook;
import com.chessanalyzer.chess.San;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Learning openings: search the opening list, replay a line on a board, explore the tree
 * of book moves from any position, and see where YOUR games leave theory.
 *
 * The opening data lives in memory (chess.OpeningBook); only the "my games" report
 * reads the database.
 */
@Service
public class OpeningService {

    static final int MAX_RESULTS = 60;
    /** The report looks at the first 20 moves (40 plies) of your latest 400 games. */
    static final int REPORT_PLIES = 40;
    static final int REPORT_GAMES = 400;

    private final JdbcClient jdbc;

    public OpeningService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // ------------------------------------------------------------------ explore

    public record LineSummary(int id, String eco, String name, List<String> san) {
        static LineSummary of(OpeningBook.Line l) {
            return new LineSummary(l.id(), l.eco(), l.name(), l.san());
        }
    }

    public record MoveView(int ply, String san, String uci, String fenAfter) {
    }

    /** A move sequence from the start, replayed: every position, plus the opening it reaches. */
    public record LineDetail(String eco, String name, List<MoveView> moves) {
    }

    public record PositionInfo(String fen, boolean inBook, String name, String eco, List<ContinuationView> continuations) {
    }

    public record ContinuationView(String uci, String san, String fenAfter, String name, String eco, int lines) {
    }

    public List<LineSummary> search(String query, int limit) {
        return OpeningBook.search(query, Math.clamp(limit, 1, MAX_RESULTS)).stream().map(LineSummary::of).toList();
    }

    /** All lines of one opening and its variations (Play → Learn an opening: the bot plays these). */
    public List<LineSummary> family(String name) {
        return OpeningBook.family(name).stream().map(LineSummary::of).toList();
    }

    /**
     * Plays SAN moves from the starting position. Throws IllegalArgumentException (HTTP 400)
     * on an illegal move. The name is the most specific opening the moves pass through.
     */
    public LineDetail replay(List<String> san) {
        Board board = Board.startingPosition();
        List<MoveView> moves = new ArrayList<>();
        OpeningBook.Line named = null;
        boolean inBook = true;
        for (String token : san) {
            Move move = San.fromSan(board, token);
            String moveSan = San.toSan(board, move);
            board = board.makeMove(move);
            String fen = board.toFen();
            moves.add(new MoveView(moves.size() + 1, moveSan, move.toUci(), fen));
            inBook = inBook && OpeningBook.contains(fen);
            if (inBook) named = OpeningBook.lineEndingAt(fen).orElse(named);
        }
        return new LineDetail(named == null ? null : named.eco(), named == null ? null : named.name(), moves);
    }

    /** Where are we in the opening tree, and which book moves continue from here? */
    public PositionInfo position(String fen) {
        Board board = Board.fromFen(fen);   // validates the FEN (bad FEN -> 400)
        String normal = board.toFen();
        OpeningBook.Line named = OpeningBook.lineEndingAt(normal).or(() -> OpeningBook.lineThrough(normal)).orElse(null);
        List<ContinuationView> next = OpeningBook.continuations(normal).stream()
                .map(c -> new ContinuationView(c.uci(), c.san(), board.makeMove(Move.fromUci(c.uci())).toFen(),
                        c.name(), c.eco(), c.lines()))
                .toList();
        return new PositionInfo(normal, OpeningBook.contains(normal),
                named == null ? null : named.name(), named == null ? null : named.eco(), next);
    }

    // ------------------------------------------------------------------ from my games

    /** One opening family you play ("Sicilian Defense"), with your results and where you leave theory. */
    public record OpeningReport(String family, String eco, int games, int wins, int draws, int losses,
                                double averageBookMoves, List<Deviation> yourDeviations) {
    }

    /**
     * "In this position you played X; the book plays Y." {@code fen} is the position before your move
     * and {@code san} the moves that led there, so the page can open it in Explore or practise from it.
     */
    public record Deviation(String fen, List<String> san, int ply, String played, List<String> bookMoves, int times,
                            long exampleGameId, String opening) {
    }

    public record Report(String player, int gamesLookedAt, List<OpeningReport> openings) {
    }

    /** One move of one game, as read from the database. */
    record Row(long gameId, String result, Color me, int ply, String san, String fenAfter) {
    }

    @Transactional(readOnly = true)
    public Report report(String player) {
        String u = player.trim().toLowerCase(Locale.ROOT);
        List<Row> rows = jdbc.sql("""
                        WITH mine AS (
                          SELECT g.id, g.result,
                                 CASE WHEN lower(g.white) = :u THEN 'WHITE'
                                      WHEN lower(g.black) = :u THEN 'BLACK'
                                      ELSE g.player_color END AS color
                          FROM games g LEFT JOIN players p ON p.id = g.player_id
                          WHERE (p.username = :u OR lower(g.white) = :u OR lower(g.black) = :u)
                            AND g.pgn NOT LIKE '%[FEN "%'          -- games from a custom position have no opening
                          ORDER BY g.played_at DESC
                          LIMIT :games
                        )
                        SELECT mine.id, mine.result, mine.color, m.ply, m.san, m.fen_after
                        FROM mine JOIN moves m ON m.game_id = mine.id
                        WHERE m.ply <= :plies
                        ORDER BY mine.id, m.ply""")
                .param("u", u).param("games", REPORT_GAMES).param("plies", REPORT_PLIES)
                .query((rs, i) -> new Row(rs.getLong("id"), rs.getString("result"), Color.valueOf(rs.getString("color")),
                        rs.getInt("ply"), rs.getString("san"), rs.getString("fen_after")))
                .list();

        // Group the rows by game (they're sorted by game id, then ply).
        Map<Long, List<Row>> byGame = new LinkedHashMap<>();
        for (Row r : rows) byGame.computeIfAbsent(r.gameId(), k -> new ArrayList<>()).add(r);

        Map<String, Family> families = new LinkedHashMap<>();
        for (List<Row> game : byGame.values()) {
            addGame(game, families);
        }
        List<OpeningReport> openings = families.values().stream()
                .sorted(Comparator.comparingInt((Family f) -> f.games).reversed())
                .limit(12)
                .map(Family::toReport)
                .toList();
        return new Report(u, byGame.size(), openings);
    }

    /** Walks one game until it leaves the book; records its opening family, result and (if it was you) the deviation. */
    static void addGame(List<Row> game, Map<String, Family> families) {
        Color me = game.getFirst().me();
        String before = Board.START_FEN;
        OpeningBook.Line deepest = null;
        int bookPlies = 0;
        Row leftAt = null;
        String fenBeforeLeaving = null;
        List<String> sanBefore = new ArrayList<>();
        for (Row r : game) {
            if (!OpeningBook.contains(r.fenAfter())) {
                leftAt = r;
                fenBeforeLeaving = before;
                break;
            }
            sanBefore.add(r.san());
            bookPlies = r.ply();
            deepest = OpeningBook.lineEndingAt(r.fenAfter()).orElse(deepest);
            before = r.fenAfter();
        }
        if (deepest == null) return;   // left the book on move 1: no opening to speak of

        String familyName = deepest.name().split(":")[0];
        Family f = families.computeIfAbsent(familyName, Family::new);
        f.add(game.getFirst(), bookPlies);
        if (f.eco == null) f.eco = deepest.eco();

        boolean myMove = leftAt != null && moverOf(leftAt.ply()) == me;   // standard start: odd plies are White's
        if (myMove) {
            List<String> book = OpeningBook.continuations(fenBeforeLeaving).stream()
                    .limit(3).map(OpeningBook.Continuation::san).toList();
            // Where the named lines simply end there's no "book move" you missed: not a deviation.
            if (!book.isEmpty()) f.deviation(fenBeforeLeaving, List.copyOf(sanBefore), leftAt, book, deepest.name());
        }
    }

    private static Color moverOf(int ply) {
        return ply % 2 == 1 ? Color.WHITE : Color.BLACK;
    }

    /** Running totals for one opening family while we walk the games. */
    static final class Family {
        final String name;
        String eco;
        int games, wins, draws, losses, bookPlies;
        final Map<String, Deviation> deviations = new LinkedHashMap<>();   // key: position + move played

        Family(String name) {
            this.name = name;
        }

        void add(Row first, int plies) {
            games++;
            bookPlies += plies;
            switch (outcome(first.result(), first.me())) {
                case 1 -> wins++;
                case 0 -> draws++;
                case -1 -> losses++;
                default -> { }   // unfinished / unknown
            }
        }

        void deviation(String fen, List<String> san, Row played, List<String> book, String opening) {
            String key = OpeningBook.key(fen) + " " + played.san();   // same position, same move = same habit
            Deviation old = deviations.get(key);
            deviations.put(key, old == null
                    ? new Deviation(fen, san, played.ply(), played.san(), book, 1, played.gameId(), opening)
                    : new Deviation(old.fen(), old.san(), old.ply(), old.played(), old.bookMoves(), old.times() + 1,
                            old.exampleGameId(), old.opening()));
        }

        OpeningReport toReport() {
            List<Deviation> top = deviations.values().stream()
                    .sorted(Comparator.comparingInt(Deviation::times).reversed().thenComparingInt(Deviation::ply))
                    .limit(3).toList();
            double avgMoves = games == 0 ? 0 : Math.round(bookPlies / 2.0 / games * 10) / 10.0;
            return new OpeningReport(name, eco, games, wins, draws, losses, avgMoves, top);
        }
    }

    /** 1 = I won, 0 = draw, -1 = I lost, 2 = unknown. */
    static int outcome(String result, Color me) {
        return switch (result) {
            case "1/2-1/2" -> 0;
            case "1-0" -> me == Color.WHITE ? 1 : -1;
            case "0-1" -> me == Color.BLACK ? 1 : -1;
            default -> 2;
        };
    }
}
