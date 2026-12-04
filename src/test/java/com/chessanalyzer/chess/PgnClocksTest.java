package com.chessanalyzer.chess;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PgnClocksTest {

    private static final String CHESS_COM = """
            [White "a"]
            [Black "b"]
            [TimeControl "600+5"]

            1. e4 {[%clk 0:10:03]} 1... e5 {[%clk 0:10:01.5]} 2. Nf3 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 1-0
            """;

    @Test
    void readsTheClockAfterEachMove() {
        assertEquals(List.of(603_000L, 601_500L, 590_000L, 580_000L), PgnClocks.remainingAfterEachMove(CHESS_COM));
    }

    @Test
    void timeSpentIsClockBeforeMinusAfterPlusIncrement() {
        // White: 600 -> 603 with +5 = 2 s; then 603 -> 590 with +5 = 18 s. Black: 600 -> 601.5 = 3.5 s; 601.5 -> 580 = 26.5 s.
        assertEquals(List.of(2_000L, 3_500L, 18_000L, 26_500L), PgnClocks.timeSpent(CHESS_COM, "600+5"));
    }

    @Test
    void noTimesForDailyGamesOrGamesWithoutClocks() {
        assertTrue(PgnClocks.timeSpent(CHESS_COM, "1/86400").isEmpty());
        assertTrue(PgnClocks.timeSpent("1. e4 e5 2. Nf3 *", "600").isEmpty());
    }

    @Test
    void variationsDontShiftTheMoves() {
        String pgn = "1. e4 {[%clk 0:05:00]} (1. d4 {[%clk 0:04:00]} d5) 1... c5 {[%clk 0:04:58]} *";
        assertEquals(Arrays.asList(300_000L, 298_000L), PgnClocks.remainingAfterEachMove(pgn));
    }

    @Test
    void writerAndReaderAgree() {
        var headers = new LinkedHashMap<String, String>();
        headers.put("TimeControl", "180+2");
        String pgn = PgnWriter.write(headers, List.of("e2e4", "e7e5", "g1f3"), List.of(181_000L, 179_400L, 170_000L), "*");
        assertTrue(pgn.contains("1. e4 {[%clk 0:03:01.0]} e5 {[%clk 0:02:59.4]} 2. Nf3 {[%clk 0:02:50.0]}"), pgn);
        assertEquals(List.of(181_000L, 179_400L, 170_000L), PgnClocks.remainingAfterEachMove(pgn));
        assertEquals(List.of("e4", "e5", "Nf3"), PgnParser.parse(pgn).sanMoves());   // comments don't confuse the parser
    }

    @Test
    void formatsLikeChessCom() {
        assertEquals("0:09:57.6", PgnClocks.format(597_600));
        assertEquals("1:00:00.0", PgnClocks.format(3_600_000));
    }
}
