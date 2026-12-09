package com.chessanalyzer.engine;

import java.util.List;

/**
 * What callers get from EngineFactory for Stockfish: looks like an engine of its own, but each search
 * borrows a process from the shared StockfishPool and gives it straight back. close() has nothing to
 * stop, so the callers' try-with-resources blocks still work unchanged.
 */
public class PooledStockfish implements Engine {

    private final StockfishPool pool;
    private final int threads;
    private final int skillLevel;
    private final int multiPv;

    PooledStockfish(StockfishPool pool, int threads, int skillLevel, int multiPv) {
        this.pool = pool;
        this.threads = threads;
        this.skillLevel = skillLevel;
        this.multiPv = multiPv;
    }

    @Override
    public String name() {
        return EngineFactory.STOCKFISH;
    }

    @Override
    public Evaluation evaluate(String fen, int depth) {
        return pool.use(threads, skillLevel, multiPv, engine -> engine.evaluate(fen, depth));
    }

    /** The best lines (see StockfishEngine.lines). */
    public List<StockfishEngine.Line> lines(String fen, int depth, int count, List<String> onlyMoves) {
        return pool.use(threads, skillLevel, count, engine -> engine.lines(fen, depth, count, onlyMoves));
    }

    @Override
    public void close() {
        // nothing to stop: the process went back to the pool after each search
    }
}
