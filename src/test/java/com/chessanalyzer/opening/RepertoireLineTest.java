package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Color;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RepertoireLineTest {

    private final Instant now = Instant.parse("2026-12-03T10:00:00Z");

    @Test
    void perfectRunsDoubleTheInterval() {
        RepertoireLine line = new RepertoireLine(null, "Italian Game", "C50", "e4 e5 Nf3 Nc6 Bc4", Color.WHITE, now);
        assertEquals(now, line.getDueAt());                  // new lines are due at once
        line.recordPractice(true, now);
        assertEquals(1, line.getIntervalDays());
        line.recordPractice(true, now);
        line.recordPractice(true, now);
        assertEquals(4, line.getIntervalDays());
        assertEquals(now.plus(Duration.ofDays(4)), line.getDueAt());
        assertEquals(3, line.getSuccesses());
    }

    @Test
    void aMistakeStartsOver() {
        RepertoireLine line = new RepertoireLine(null, null, null, "d4 d5", Color.BLACK, now);
        line.recordPractice(true, now);
        line.recordPractice(false, now);
        assertEquals(0, line.getIntervalDays());
        assertEquals(now.plus(RepertoireLine.RETRY_AFTER_MISTAKE), line.getDueAt());
        assertEquals(2, line.getAttempts());
    }
}
