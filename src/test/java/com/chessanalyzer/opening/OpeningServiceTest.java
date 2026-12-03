package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Board;
import com.chessanalyzer.chess.Color;
import com.chessanalyzer.chess.Move;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The explore/practice parts need no database, so the JdbcClient is simply null here. */
class OpeningServiceTest {

    private final OpeningService service = new OpeningService(null);

    @Test
    void searchMatchesEveryWordAndListsShortLinesFirst() {
        var results = service.search("sicilian najdorf", 10);
        assertFalse(results.isEmpty());
        assertTrue(results.stream().allMatch(l -> l.name().contains("Sicilian") && l.name().contains("Najdorf")));
        assertTrue(results.getFirst().san().size() <= results.getLast().san().size());
        assertEquals("C50", service.search("italian game", 1).getFirst().eco());
    }

    @Test
    void replayNamesTheOpeningAndGivesEveryPosition() {
        var line = service.replay(List.of("e4", "e5", "Nf3", "Nc6", "Bc4"));
        assertEquals("Italian Game", line.name());
        assertEquals(5, line.moves().size());
        assertEquals("f1c4", line.moves().get(4).uci());
        assertThrows(IllegalArgumentException.class, () -> service.replay(List.of("e4", "Ke2", "Ke7", "Qh5??")));
    }

    @Test
    void positionListsBookMovesWithWhereTheyLead() {
        var start = service.position(Board.START_FEN);
        assertTrue(start.inBook());
        assertEquals("e2e4", start.continuations().getFirst().uci());   // the most lines start 1. e4
        var afterE4 = service.position(Board.startingPosition().makeMove(Move.fromUci("e2e4")).toFen());
        assertTrue(afterE4.continuations().stream().anyMatch(c -> c.san().equals("c5") && c.name().startsWith("Sicilian")));
    }

    @Test
    void outOfBookPositionHasNoContinuations() {
        var silly = service.position("rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1"); // 1. a3 is a book move…
        var deeper = service.position("rnbqkbnr/1ppppp1p/p5p1/8/8/P6P/1PPPPPP1/RNBQKBNR w KQkq - 0 3"); // …this isn't
        assertTrue(silly.inBook());
        assertFalse(deeper.inBook());
        assertTrue(deeper.continuations().isEmpty());
    }

    @Test
    void reportFindsTheFamilyResultAndYourDeviation() {
        // You (White) play 1. e4 c5 2. Nf3 d6 3. Bc4?! (book: d4) and lose.
        List<OpeningService.Row> game = rows(1, "0-1", Color.WHITE, "e4", "c5", "Nf3", "d6", "Bc4", "Nf6");
        Map<String, OpeningService.Family> families = new LinkedHashMap<>();
        OpeningService.addGame(game, families);

        OpeningService.OpeningReport report = families.get("Sicilian Defense").toReport();
        assertEquals(1, report.games());
        assertEquals(1, report.losses());
        assertEquals(1, report.yourDeviations().size());
        OpeningService.Deviation d = report.yourDeviations().getFirst();
        assertEquals("Bc4", d.played());
        assertEquals(5, d.ply());
        assertTrue(d.bookMoves().contains("d4"), d.bookMoves().toString());
        assertEquals(List.of("e4", "c5", "Nf3", "d6"), d.san());   // the moves that led to your decision
    }

    @Test
    void opponentLeavingTheBookIsNotYourDeviation() {
        // You (Black): 1. e4 c5 2. Ba6?? — White left theory, not you.
        List<OpeningService.Row> game = rows(2, "0-1", Color.BLACK, "e4", "c5", "Ba6", "bxa6");
        Map<String, OpeningService.Family> families = new LinkedHashMap<>();
        OpeningService.addGame(game, families);
        var report = families.get("Sicilian Defense").toReport();
        assertEquals(1, report.wins());
        assertTrue(report.yourDeviations().isEmpty());
    }

    @Test
    void outcomeFromMySide() {
        assertEquals(1, OpeningService.outcome("1-0", Color.WHITE));
        assertEquals(-1, OpeningService.outcome("1-0", Color.BLACK));
        assertEquals(0, OpeningService.outcome("1/2-1/2", Color.BLACK));
        assertEquals(2, OpeningService.outcome("*", Color.WHITE));
    }

    /** Builds database-like rows for a game played from the start. */
    private static List<OpeningService.Row> rows(long id, String result, Color me, String... san) {
        var line = new OpeningService(null).replay(List.of(san));
        List<OpeningService.Row> rows = new ArrayList<>();
        for (var m : line.moves()) rows.add(new OpeningService.Row(id, result, me, m.ply(), m.san(), m.fenAfter()));
        return rows;
    }

    @Test
    void movesOutsideTheBookKeepTheLastNameReached() {
        // 1. e4 e5 is "King's Pawn Game"; 2. Ke2 is the Bongcloud (in the list); 2... Ke7 is not.
        var line = service.replay(List.of("e4", "e5", "Ke2", "Ke7"));
        assertEquals(4, line.moves().size());
        assertTrue(line.name() != null && !line.name().isBlank());
    }
}
