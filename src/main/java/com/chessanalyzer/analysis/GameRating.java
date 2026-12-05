package com.chessanalyzer.analysis;

import java.util.List;

/**
 * "How strong did this player play in THIS game?" as an estimated rating, like the "game rating"
 * some sites show in their game review. Their formulas are secret; this one is simple and documented:
 *
 * <pre>  rating ≈ 3100 × e^(−0.01 × ACPL)</pre>
 *
 * ACPL = average centipawn loss: on average, how many hundredths of a pawn each of your moves lost
 * compared with the engine's best move. This exponential curve is a commonly used rough fit between
 * ACPL and rating (ACPL 20 ≈ 2550, 50 ≈ 1900, 100 ≈ 1150, 150 ≈ 700).
 *
 * Two guards keep it sensible:
 *  - each move's loss is capped at {@value #CAP_PER_MOVE} (a blunder costs the same as "losing a
 *    piece", so one disaster doesn't wipe out a well-played game);
 *  - fewer than {@value #MIN_MOVES} moves is too little to judge, so no estimate.
 *
 * It's an estimate of one game's play, not a real rating: it doesn't know the opponent or the clock.
 */
public final class GameRating {

    static final int CAP_PER_MOVE = 500;
    static final int MIN_MOVES = 8;
    static final int LOWEST = 100;
    static final int HIGHEST = 3000;

    private GameRating() {
    }

    /** @param cpLosses one player's centipawn loss for each of their moves; null when too few moves */
    public static Integer estimate(List<Integer> cpLosses) {
        List<Integer> known = cpLosses.stream().filter(l -> l != null).toList();
        if (known.size() < MIN_MOVES) return null;
        double acpl = known.stream().mapToInt(l -> Math.clamp(l, 0, CAP_PER_MOVE)).average().orElse(0);
        double rating = 3100 * Math.exp(-0.01 * acpl);
        int rounded = (int) (Math.round(rating / 50.0) * 50);   // "about 1150", not a fake-precise 1147
        return Math.clamp(rounded, LOWEST, HIGHEST);
    }
}
