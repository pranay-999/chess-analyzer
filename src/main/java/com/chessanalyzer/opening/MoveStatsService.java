package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Board;
import com.chessanalyzer.chess.OpeningBook;
import com.chessanalyzer.lichess.LichessExplorerClient;
import com.chessanalyzer.lichess.LichessExplorerClient.ExplorerResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * "How often was each move played here, and how did those games end?" from one of three
 * databases:
 *  - LICHESS: millions of Lichess games, filtered by rating band and speed (needs a token);
 *  - MASTERS: over-the-board master games (same token);
 *  - GAMES:   the games stored in THIS app, straight from PostgreSQL.
 */
@Service
public class MoveStatsService {

    public enum Source { LICHESS, MASTERS, GAMES }

    /** Lichess's rating bands: a band "1600" means average rating 1600-1799 (the last one, 2500+, is open). */
    static final List<Integer> BANDS = List.of(0, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500);
    static final Set<String> SPEEDS = Set.of("bullet", "blitz", "rapid", "classical", "correspondence");
    private static final int CACHE_SIZE = 2000;

    private final LichessExplorerClient lichess;
    private final JdbcClient jdbc;

    /**
     * Lichess answers don't change from minute to minute, and we must not hammer their API, so we
     * remember the last 2,000. A LinkedHashMap in "access order" with removeEldestEntry is the classic
     * tiny LRU cache; synchronized because many request threads use it at once.
     */
    private final Map<String, MoveStats> cache = new LinkedHashMap<>(256, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, MoveStats> eldest) {
            return size() > CACHE_SIZE;
        }
    };

    public MoveStatsService(LichessExplorerClient lichess, JdbcClient jdbc) {
        this.lichess = lichess;
        this.jdbc = jdbc;
    }

    public record MoveStat(String uci, String san, long games, long white, long draws, long black, Integer averageRating) {
    }

    /** {@code games = white + draws + black} for the position itself. */
    public record MoveStats(Source source, long white, long draws, long black, List<MoveStat> moves,
                            String opening, boolean lichessAvailable) {
    }

    /**
     * @param ratings band starts, e.g. [1600, 1800]; empty = all ratings
     * @param speeds  e.g. [blitz, rapid]; empty = all (Lichess only)
     */
    /** Can the Lichess databases (lichess, masters) be asked? Only with a token (see LichessExplorerClient). */
    public boolean lichessAvailable() {
        return lichess.isConfigured();
    }

    public MoveStats stats(String fen, Source source, List<Integer> ratings, List<String> speeds) {
        String normal = Board.fromFen(fen).toFen();   // validates the FEN (bad FEN -> 400)
        List<Integer> bands = ratings.stream().distinct().sorted().toList();
        if (!BANDS.containsAll(bands)) throw new IllegalArgumentException("Rating bands must be among " + BANDS);
        if (!SPEEDS.containsAll(speeds)) throw new IllegalArgumentException("Speeds must be among " + SPEEDS);

        return switch (source) {
            case GAMES -> fromGames(normal, bands);
            case LICHESS -> cached("L|" + normal + "|" + bands + "|" + speeds, () -> fromLichess(
                    lichess.lichessGames(normal, join(bands.isEmpty() ? BANDS : bands), String.join(",",
                            speeds.isEmpty() ? List.of("blitz", "rapid", "classical") : speeds)), Source.LICHESS));
            case MASTERS -> cached("M|" + normal, () -> fromLichess(lichess.masterGames(normal), Source.MASTERS));
        };
    }

    private MoveStats cached(String key, java.util.function.Supplier<MoveStats> load) {
        synchronized (cache) {
            MoveStats hit = cache.get(key);
            if (hit != null) return hit;
        }
        MoveStats fresh = load.get();   // outside the lock: one slow call mustn't block every other request
        synchronized (cache) {
            cache.put(key, fresh);
        }
        return fresh;
    }

    private MoveStats fromLichess(ExplorerResponse r, Source source) {
        List<MoveStat> moves = r.moves() == null ? List.of() : r.moves().stream()
                .map(m -> new MoveStat(m.uci(), m.san(), m.white() + m.draws() + m.black(),
                        m.white(), m.draws(), m.black(), m.averageRating()))
                .toList();
        String opening = r.opening() == null ? null : r.opening().name();
        return new MoveStats(source, r.white(), r.draws(), r.black(), moves, opening, true);
    }

    /**
     * From our own database. A position is "reached" in a game when a move's fen_after has the same
     * key as the book uses (V8 indexes exactly that expression); the NEXT move in that game is what was
     * played from it. The starting position has no previous move, so it's every game's first move.
     */
    private MoveStats fromGames(String fen, List<Integer> bands) {
        String key = OpeningBook.key(fen);
        boolean start = key.equals(OpeningBook.key(Board.START_FEN));
        Integer min = bands.isEmpty() ? null : bands.getFirst();
        Integer max = bands.isEmpty() ? null : upperBound(bands.getLast());

        String reached = start
                ? "SELECT g.id AS game_id, 0 AS ply FROM games g WHERE g.pgn NOT LIKE '%[FEN \"%'"
                : """
                  SELECT m.game_id, m.ply FROM moves m
                  WHERE split_part(m.fen_after, ' ', 1) || ' ' || split_part(m.fen_after, ' ', 2)
                        || ' ' || split_part(m.fen_after, ' ', 3) = :key""";
        List<MoveStat> moves = jdbc.sql("WITH reached AS (" + reached + """
                        )
                        SELECT n.uci, n.san, count(*) AS games,
                               count(*) FILTER (WHERE g.result = '1-0')     AS white,
                               count(*) FILTER (WHERE g.result = '1/2-1/2') AS draws,
                               count(*) FILTER (WHERE g.result = '0-1')     AS black,
                               round(avg((g.white_rating + g.black_rating) / 2.0)) AS avg_rating
                        FROM reached r
                        JOIN moves n ON n.game_id = r.game_id AND n.ply = r.ply + 1
                        JOIN games g ON g.id = r.game_id
                        WHERE (CAST(:min AS int) IS NULL OR (g.white_rating + g.black_rating) / 2 >= CAST(:min AS int))
                          AND (CAST(:max AS int) IS NULL OR (g.white_rating + g.black_rating) / 2 <  CAST(:max AS int))
                        GROUP BY n.uci, n.san
                        ORDER BY games DESC, n.san
                        LIMIT 15""")
                .param("key", key).param("min", min).param("max", max)
                .query((rs, i) -> new MoveStat(rs.getString("uci"), rs.getString("san"), rs.getLong("games"),
                        rs.getLong("white"), rs.getLong("draws"), rs.getLong("black"),
                        rs.getObject("avg_rating") == null ? null : rs.getInt("avg_rating")))
                .list();
        long white = moves.stream().mapToLong(MoveStat::white).sum();
        long draws = moves.stream().mapToLong(MoveStat::draws).sum();
        long black = moves.stream().mapToLong(MoveStat::black).sum();
        String opening = OpeningBook.lineEndingAt(fen).or(() -> OpeningBook.lineThrough(fen))
                .map(OpeningBook.Line::name).orElse(null);
        return new MoveStats(Source.GAMES, white, draws, black, moves, opening, lichess.isConfigured());
    }

    /** The first rating NOT included when the highest selected band is {@code band} (null = no limit). */
    static Integer upperBound(int band) {
        int i = BANDS.indexOf(band);
        return i == BANDS.size() - 1 ? null : BANDS.get(i + 1);
    }

    private static String join(List<Integer> bands) {
        return String.join(",", bands.stream().map(String::valueOf).toList());
    }

    /** "1600,1800" -> [1600, 1800] (also used by the controller). */
    public static List<Integer> parseBands(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        return Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty()).map(Integer::valueOf).toList();
    }
}
