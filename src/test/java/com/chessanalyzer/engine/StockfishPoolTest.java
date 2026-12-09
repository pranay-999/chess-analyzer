package com.chessanalyzer.engine;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@EnabledIf("stockfishInstalled")
class StockfishPoolTest {

    static boolean stockfishInstalled() {
        return Files.isExecutable(Path.of("/usr/games/stockfish"));
    }

    private static final String START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

    @Test
    void manyCallersShareOneProcessAndAllGetAnswers() throws Exception {
        EngineFactory engines = new EngineFactory("/usr/games/stockfish", 1, 5, 2_000, 1);   // a pool of ONE
        ExecutorService callers = Executors.newFixedThreadPool(4);
        try {
            List<Future<Evaluation>> answers = new ArrayList<>();
            for (int i = 0; i < 4; i++) {
                // Analysis-style, bot-style (weak) and lines-style searches all at once: they take turns.
                int kind = i;
                answers.add(callers.submit(() -> switch (kind % 3) {
                    case 0 -> engines.open(EngineFactory.STOCKFISH).evaluate(START, 8);
                    case 1 -> engines.openStockfish(0).evaluate(START, 5);
                    default -> {
                        var lines = engines.openStockfishLines().lines(START, 6, 3, List.of());
                        assertEquals(3, lines.size());
                        yield engines.openStockfish(20).evaluate(START, 6);
                    }
                }));
            }
            for (Future<Evaluation> answer : answers) {
                assertNotNull(answer.get().bestMoveUci());
            }
        } finally {
            callers.shutdown();
            engines.destroy();
        }
    }
}
