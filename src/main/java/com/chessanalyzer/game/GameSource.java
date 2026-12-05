package com.chessanalyzer.game;

/** Where a stored game came from. */
public enum GameSource {
    CHESSCOM,   // imported with "Sync from Chess.com"
    PASTED,     // a PGN or FEN pasted into the analysis board
    BOT,        // a game against one of the bots, stored automatically when it ends
    ONLINE      // played on this site against another person (online play was removed; older games keep this)
}
