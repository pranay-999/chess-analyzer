package com.chessanalyzer.analysis;

import com.chessanalyzer.game.GamesImportedEvent;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.LongStream;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

class AutoAnalysisTest {

    private final AnalysisService analyses = mock(AnalysisService.class);

    @Test
    void startsStockfishOnTheNewestGamesOnly() {
        List<Long> ids = LongStream.rangeClosed(1, 25).boxed().toList();   // 25 new games, newest first

        new AutoAnalysis(analyses, true).onGamesImported(new GamesImportedEvent(ids));

        verify(analyses, times(AutoAnalysis.MAX_PER_IMPORT)).start(anyLong(), anyString(), anyInt());
        verify(analyses).start(1L, "stockfish", 16);                        // the newest
        verify(analyses, never()).start(11L, "stockfish", 16);              // past the limit
    }

    @Test
    void oneFailureDoesNotStopTheOthers() {
        doThrow(new IllegalStateException("boom")).when(analyses).start(1L, "stockfish", 16);

        new AutoAnalysis(analyses, true).onGamesImported(new GamesImportedEvent(List.of(1L, 2L)));

        verify(analyses).start(2L, "stockfish", 16);
    }

    @Test
    void canBeSwitchedOff() {
        new AutoAnalysis(analyses, false).onGamesImported(new GamesImportedEvent(List.of(1L)));

        verify(analyses, never()).start(anyLong(), anyString(), anyInt());
    }
}
