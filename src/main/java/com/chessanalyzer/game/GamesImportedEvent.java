package com.chessanalyzer.game;

import java.util.List;

/**
 * "New games were just stored" (from a Chess.com sync or a pasted game), newest first.
 *
 * A Spring application event: GameImportService publishes it and doesn't know who listens.
 * AutoAnalysis (in the analysis package) listens and starts Stockfish. This keeps the game
 * package free of any dependency on the analysis package.
 */
public record GamesImportedEvent(List<Long> gameIds) {
}
