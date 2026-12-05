package com.chessanalyzer.analysis;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GameRatingTest {

    private static List<Integer> moves(int count, int loss) {
        return Collections.nCopies(count, loss);
    }

    @Test
    void followsTheCurve() {
        assertEquals(1900, GameRating.estimate(moves(20, 50)));    // 3100·e^-0.5 = 1880 -> 1900
        assertEquals(1150, GameRating.estimate(moves(20, 100)));   // 3100·e^-1   = 1140 -> 1150
        assertEquals(3000, GameRating.estimate(moves(20, 0)));     // perfect play is capped at 3000
    }

    @Test
    void oneBlunderDoesNotRuinAGoodGame() {
        List<Integer> good = moves(19, 20);
        List<Integer> withBlunder = new java.util.ArrayList<>(good);
        withBlunder.add(1000);                                       // capped to 500
        int clean = GameRating.estimate(good);
        int blundered = GameRating.estimate(withBlunder);
        assertTrue(blundered < clean && blundered > 1800, clean + " vs " + blundered);
    }

    @Test
    void tooFewMovesGivesNoEstimate() {
        assertNull(GameRating.estimate(moves(7, 30)));
        assertNull(GameRating.estimate(Arrays.asList(10, null, 10, null, 10, 10, 10, 10)));   // only 6 known
    }

    @Test
    void neverBelowTheFloor() {
        assertEquals(GameRating.LOWEST, GameRating.estimate(moves(20, 500)));   // 3100·e^-5 = 21 -> 100
    }
}
