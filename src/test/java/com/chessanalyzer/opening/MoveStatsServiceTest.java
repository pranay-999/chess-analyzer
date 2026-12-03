package com.chessanalyzer.opening;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MoveStatsServiceTest {

    @Test
    void bandsEndWhereTheNextOneStarts() {
        assertEquals(1800, MoveStatsService.upperBound(1600));   // band 1600 = 1600-1799
        assertEquals(1000, MoveStatsService.upperBound(0));
        assertNull(MoveStatsService.upperBound(2500));            // 2500+ has no upper end
    }

    @Test
    void parsesTheBandList() {
        assertEquals(List.of(1600, 1800), MoveStatsService.parseBands(" 1600, 1800 "));
        assertEquals(List.of(), MoveStatsService.parseBands(""));
        assertThrows(NumberFormatException.class, () -> MoveStatsService.parseBands("high"));
    }

    @Test
    void rejectsUnknownBandsAndSpeeds() {
        MoveStatsService service = new MoveStatsService(null, null);
        String start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        assertThrows(IllegalArgumentException.class,
                () -> service.stats(start, MoveStatsService.Source.GAMES, List.of(1650), List.of()));
        assertThrows(IllegalArgumentException.class,
                () -> service.stats(start, MoveStatsService.Source.LICHESS, List.of(), List.of("hyperbullet")));
    }
}
