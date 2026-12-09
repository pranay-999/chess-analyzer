package com.chessanalyzer.engine;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.Semaphore;
import java.util.function.Function;

/**
 * A few Stockfish processes shared by everything that needs one (game analysis, bots, the analysis
 * board's lines, Explain, puzzles), lent out for ONE search at a time.
 *
 * Why: every Stockfish process needs about 150 MB (mostly its neural network), whatever it's doing.
 * On a small server (Render's free plan has 512 MB for everything) two or three at once would get the
 * app killed. With a pool of 1 there, the whole app uses a single Stockfish, and because it's lent out
 * per search (well under a second), a long game analysis and your bot game simply take turns.
 *
 * Processes start lazily (the first time one is needed) and are reused; one that fails is thrown away
 * and replaced next time. The semaphore is fair: whoever has waited longest goes next.
 */
public class StockfishPool implements AutoCloseable {

    private final String path;
    private final Semaphore slots;
    private final Deque<StockfishEngine> idle = new ArrayDeque<>();

    public StockfishPool(String path, int maxProcesses) {
        this.path = path;
        this.slots = new Semaphore(Math.max(1, maxProcesses), true);
    }

    /** Borrows a process set up with these options, runs {@code work} with it, and gives it back. */
    public <T> T use(int threads, int skillLevel, int multiPv, Function<StockfishEngine, T> work) {
        slots.acquireUninterruptibly();
        StockfishEngine engine;
        synchronized (idle) {
            engine = idle.poll();
        }
        try {
            if (engine == null) {
                engine = new StockfishEngine(path, threads, skillLevel, multiPv);
            } else {
                engine.configure(threads, skillLevel, multiPv);
            }
            T result = work.apply(engine);
            synchronized (idle) {
                idle.push(engine);   // healthy: keep it for the next search
            }
            return result;
        } catch (RuntimeException e) {
            if (engine != null) engine.close();   // in an unknown state: don't reuse it
            throw e;
        } finally {
            slots.release();
        }
    }

    /** Stops the idle processes (when the app shuts down). */
    @Override
    public void close() {
        synchronized (idle) {
            idle.forEach(StockfishEngine::close);
            idle.clear();
        }
    }
}
