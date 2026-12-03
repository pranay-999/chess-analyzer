package com.chessanalyzer.engine;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StockfishEngineTest {

    private static final String STOCKFISH = "/usr/games/stockfish";

    // ---- parsing: no Stockfish needed ----

    @Test
    void parsesCentipawnsForWhiteToMove() {
        Evaluation e = StockfishEngine.parse(
                "info depth 16 seldepth 22 multipv 1 score cp 31 nodes 99791 pv e2e4 e7e5",
                "bestmove e2e4 ponder e7e5", true);
        assertEquals(new Evaluation(31, null, "e2e4"), e);
    }

    @Test
    void flipsScoreWhenBlackToMove() {
        // Stockfish says "-33 for the side to move (black)" = +33 for white.
        Evaluation e = StockfishEngine.parse("info depth 16 score cp -33 pv e7e5", "bestmove e7e5", false);
        assertEquals(33, e.cp());
    }

    @Test
    void parsesMateAndGameOver() {
        assertEquals(new Evaluation(null, -2, "d8h4"),
                StockfishEngine.parse("info depth 5 score mate 2 pv d8h4", "bestmove d8h4", false));
        Evaluation over = StockfishEngine.parse("info depth 0 score mate 0", "bestmove (none)", true);
        assertEquals(0, over.mate());
        assertNull(over.bestMoveUci());
    }

    @Test
    void readsTheSecondBestLine() {
        Evaluation e = StockfishEngine.parse(
                "info depth 14 multipv 1 score cp 120 pv d1d8",
                "info depth 14 multipv 2 score cp -40 pv a2a3",
                "bestmove d1d8", false);   // black to move: both scores flip
        assertEquals(new Evaluation(-120, null, "d1d8", 40, null), e);
    }

    // ---- real engine: runs only if Stockfish is installed ----

    static boolean stockfishInstalled() {
        return Files.isExecutable(Path.of(STOCKFISH));
    }

    @Test
    @EnabledIf("stockfishInstalled")
    void findsMateInOne() {
        try (Engine engine = new StockfishEngine(STOCKFISH, 1)) {
            // White: Rd1, Kg1 vs black king g8 behind its own pawns -> Rd8#
            Evaluation e = engine.evaluate("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", 10);
            assertEquals("d1d8", e.bestMoveUci());
            assertEquals(1, e.mate());
        }
    }

    @Test
    @EnabledIf("stockfishInstalled")
    void multiPvGivesTheSecondBestMove() {
        try (Engine engine = new StockfishEngine(STOCKFISH, 1, 20, 2)) {
            // Rd8# is mate; the second-best move is far worse (no mate).
            Evaluation e = engine.evaluate("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", 10);
            assertEquals(1, e.mate());
            assertTrue(e.hasSecond());
            assertNull(e.secondMate());
        }
    }

    @Test
    @EnabledIf("stockfishInstalled")
    void givesTheTopLinesWithTheirContinuations() {
        try (StockfishEngine engine = new StockfishEngine(STOCKFISH, 1, 20, 1)) {
            var lines = engine.lines("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", 10, 3, List.of());
            assertEquals(3, lines.size());
            assertEquals("d1d8", lines.getFirst().pv().getFirst());   // Rd8# first
            assertEquals(1, lines.getFirst().mate());
            assertTrue(lines.get(1).pv().size() > 1, "a real line, not just one move");

            // searchmoves: score only these two moves, best of them first.
            var only = engine.lines("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 8, 2, List.of("a2a3", "e2e4"));
            assertEquals(2, only.size());
            assertEquals("e2e4", only.getFirst().pv().getFirst());
        }
    }

    @Test
    @EnabledIf("stockfishInstalled")
    void evaluatesManyPositionsWithOneProcess() {
        try (Engine engine = new StockfishEngine(STOCKFISH, 1)) {
            for (int i = 0; i < 3; i++) {
                Evaluation e = engine.evaluate("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 8);
                assertEquals(null, e.mate());
            }
        }
    }
}
