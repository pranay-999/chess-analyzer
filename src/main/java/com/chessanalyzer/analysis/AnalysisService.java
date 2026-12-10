package com.chessanalyzer.analysis;

import com.chessanalyzer.engine.EngineFactory;
import com.chessanalyzer.game.Game;
import com.chessanalyzer.game.GameNotFoundException;
import com.chessanalyzer.game.GameRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * Starting and reading analyses. The heavy lifting is in AnalysisRunner.
 *
 * The "job" pattern used here (very common in real backends):
 *   POST  -> create a row with status PENDING, start background work, answer 202 Accepted at once
 *   GET   -> client polls the row: RUNNING 12/80 ... RUNNING 79/80 ... DONE + results
 */
@Service
public class AnalysisService {

    private static final Logger log = LoggerFactory.getLogger(AnalysisService.class);

    private final GameRepository games;
    private final AnalysisRepository analyses;
    private final AnalysisRunner runner;
    private final EngineFactory engines;

    public AnalysisService(GameRepository games, AnalysisRepository analyses, AnalysisRunner runner,
                           EngineFactory engines) {
        this.games = games;
        this.analyses = analyses;
        this.runner = runner;
        this.engines = engines;
    }

    /**
     * Not @Transactional on purpose: analyses.save(...) commits right away, so the
     * row EXISTS in the database before the background thread looks for it. Inside a
     * transaction, the background thread could start before our commit and find nothing.
     */
    public AnalysisView start(long gameId, String engine, int depth) {
        int maxDepth = engines.maxDepth(engine);   // also rejects unknown engine names
        if (depth < 1) {
            throw new IllegalArgumentException("depth must be at least 1");
        }
        int effectiveDepth = Math.min(depth, maxDepth);   // my-engine can't go as deep as Stockfish
        Game game = games.findById(gameId).orElseThrow(() -> new GameNotFoundException(gameId));

        // Already being analysed by this engine? Return that job instead of starting a second one.
        Optional<Analysis> latest = analyses.findFirstByGameIdAndEngineOrderByCreatedAtDesc(gameId, engine);
        if (latest.isPresent() && latest.get().isInProgress()) {
            return AnalysisView.from(latest.get(), gameId);
        }

        Analysis analysis = analyses.save(new Analysis(game, engine, effectiveDepth));
        runner.run(analysis.getId());   // @Async: returns immediately
        return AnalysisView.from(analysis, gameId);
    }

    @Transactional(readOnly = true)   // keeps the session open to load the lazy evaluations list
    public AnalysisView latest(long gameId, String engine) {
        engines.maxDepth(engine);   // validates the engine name
        Analysis analysis = analyses.findFirstByGameIdAndEngineOrderByCreatedAtDesc(gameId, engine)
                .orElseThrow(() -> new AnalysisNotFoundException(gameId, engine));
        return AnalysisView.from(analysis, gameId);
    }

    /** Runs once when the app has started: jobs cut off by a restart (or a sleeping server) start again. */
    @EventListener(ApplicationReadyEvent.class)
    public void resumeInterruptedAnalyses() {
        // Render's free plan puts the server to sleep after 15 minutes without visitors, even in the middle of
        // the automatic reviews (background work doesn't count as a visitor). So, when it wakes up: carry on.
        // Results are only saved when a review finishes, so starting an interrupted one again is safe.
        List<Long> ids = analyses.findInterrupted(RESTARTED);
        if (ids.isEmpty()) return;
        analyses.resetForRetry(ids);
        ids.forEach(runner::run);   // @Async: queued on the analysis threads, one after another
        log.info("Resuming {} analyses that were interrupted by a restart", ids.size());
    }

    /** The message older versions stored on jobs cut off by a restart (they're resumed now too). */
    static final String RESTARTED = "The server restarted before this analysis finished. Run it again.";
}
