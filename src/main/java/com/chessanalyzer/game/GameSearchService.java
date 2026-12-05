package com.chessanalyzer.game;

import com.chessanalyzer.chess.Color;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;

/**
 * "Game Search": every game stored in the app (yours and any other player you imported), filtered
 * by player, side, opening, result, time control and date. Plain SQL: each filter is written so that
 * an empty value switches it off ("CAST(:x AS text) IS NULL OR …"), so one query covers every combination.
 */
@Service
@Transactional(readOnly = true)
public class GameSearchService {

    static final int PAGE_SIZE = 25;

    private final JdbcClient jdbc;

    public GameSearchService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** All parameters optional. {@code color}: the side {@code player} had. {@code result}: 1-0, 0-1 or 1/2-1/2. */
    public record Filters(String player, Color color, String opening, String result, String timeClass,
                          LocalDate from, LocalDate to) {
    }

    private static final String WHERE = """
            WHERE (CAST(:player AS text) IS NULL
                   OR (CAST(:color AS text) IS NULL AND (lower(g.white) = :player OR lower(g.black) = :player))
                   OR (CAST(:color AS text) = 'WHITE' AND lower(g.white) = :player)
                   OR (CAST(:color AS text) = 'BLACK' AND lower(g.black) = :player))
              AND (CAST(:opening AS text) IS NULL OR g.pgn ILIKE :opening OR g.opening_eco ILIKE CAST(:openingRaw AS text))
              AND (CAST(:result AS text) IS NULL OR g.result = CAST(:result AS text))
              AND (CAST(:timeClass AS text) IS NULL OR g.time_class = CAST(:timeClass AS text))
              AND (CAST(:from AS timestamptz) IS NULL OR g.played_at >= CAST(:from AS timestamptz))
              AND (CAST(:to AS timestamptz) IS NULL OR g.played_at < CAST(:to AS timestamptz))
            """;

    public PageResponse<GameSummary> search(Filters f, int page) {
        int p = Math.max(0, page);
        String player = blank(f.player()) ? null : f.player().trim().toLowerCase(Locale.ROOT);
        String opening = blank(f.opening()) ? null : f.opening().trim();
        // "Sicilian Najdorf" matches the PGN's opening tags (Chess.com: ECOUrl ".../Sicilian-Defense-Najdorf…",
        // Lichess: [Opening "Sicilian Defense: Najdorf…"]): words in order, separated by anything.
        String openingPattern = opening == null ? null : "%" + String.join("%", opening.split("\\s+")) + "%";
        Instant from = f.from() == null ? null : f.from().atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant to = f.to() == null ? null : f.to().plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        String color = player == null || f.color() == null ? null : f.color().name();

        var count = jdbc.sql("SELECT count(*) FROM games g " + WHERE);
        var rows = jdbc.sql("""
                SELECT g.id, g.white, g.black, g.white_rating, g.black_rating, g.player_color, g.result,
                       g.time_class, g.opening_eco, g.played_at, g.source
                FROM games g
                """ + WHERE + " ORDER BY g.played_at DESC LIMIT :size OFFSET :offset");
        for (var q : List.of(count, rows)) {
            q.param("player", player).param("color", color).param("opening", openingPattern).param("openingRaw", opening)
                    .param("result", blank(f.result()) ? null : f.result()).param("timeClass", blank(f.timeClass()) ? null : f.timeClass())
                    .param("from", from == null ? null : java.sql.Timestamp.from(from))
                    .param("to", to == null ? null : java.sql.Timestamp.from(to));
        }
        long total = count.query(Long.class).single();
        List<GameSummary> games = rows.param("size", PAGE_SIZE).param("offset", p * PAGE_SIZE)
                .query((rs, i) -> {
                    Color playerColor = Color.valueOf(rs.getString("player_color"));
                    String result = rs.getString("result");
                    return new GameSummary(rs.getLong("id"), rs.getString("white"), rs.getString("black"),
                            (Integer) rs.getObject("white_rating"), (Integer) rs.getObject("black_rating"), playerColor,
                            result, GameSummary.outcome(result, playerColor), rs.getString("time_class"),
                            rs.getString("opening_eco"), rs.getTimestamp("played_at").toInstant(),
                            GameSource.valueOf(rs.getString("source")));
                })
                .list();
        int pages = (int) Math.ceil(total / (double) PAGE_SIZE);
        return new PageResponse<>(games, p, PAGE_SIZE, total, pages);
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
