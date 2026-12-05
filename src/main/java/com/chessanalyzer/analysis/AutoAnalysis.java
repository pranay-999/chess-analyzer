package com.chessanalyzer.analysis;

import com.chessanalyzer.game.GamesImportedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Starts a Stockfish review for every newly imported game, so it's ready when you open it.
 *
 * Only the newest MAX_PER_IMPORT games of one import are queued: a first sync can bring in
 * thousands of games, and each review keeps Stockfish busy for a while (2 at a time locally,
 * 1 on the server). Older games can still be analysed by hand from their page.
 *
 * @EventListener: Spring calls this method whenever a GamesImportedEvent is published. It runs on
 * the publisher's thread, but start() only saves a PENDING row and hands the work to the @Async pool.
 */
@Component
public class AutoAnalysis {

    static final int MAX_PER_IMPORT = 10;
    static final String ENGINE = "stockfish";
    static final int DEPTH = 16;   // the review page's "Normal" depth

    private static final Logger log = LoggerFactory.getLogger(AutoAnalysis.class);

    private final AnalysisService analyses;
    private final boolean enabled;

    public AutoAnalysis(AnalysisService analyses, @Value("${auto-analysis.enabled:true}") boolean enabled) {
        this.analyses = analyses;
        this.enabled = enabled;
    }

    @EventListener
    public void onGamesImported(GamesImportedEvent event) {
        if (!enabled) {
            return;
        }
        for (long gameId : event.gameIds().stream().limit(MAX_PER_IMPORT).toList()) {
            try {
                analyses.start(gameId, ENGINE, DEPTH);
            } catch (RuntimeException e) {   // one bad game must not stop the others (or fail the import)
                log.warn("Could not start the automatic analysis of game {}: {}", gameId, e.getMessage());
            }
        }
        log.info("Queued automatic analysis for {} of {} new games", Math.min(MAX_PER_IMPORT, event.gameIds().size()),
                event.gameIds().size());
    }
}
