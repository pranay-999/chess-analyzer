package com.chessanalyzer.analysis;

import com.chessanalyzer.chess.Color;
import com.chessanalyzer.chess.PgnParser;

import java.math.BigDecimal;
import java.util.List;

/**
 * JSON for an analysis. While it runs, the browser polls this and shows
 * analyzedPlies / totalPlies; when status is DONE, {@code moves} holds the verdicts.
 * {@code ratingWhite/Black}: the estimated strength of each side's play in this game (see GameRating).
 */
public record AnalysisView(long id, long gameId, String engine, int depth, AnalysisStatus status,
                           int analyzedPlies, int totalPlies, BigDecimal accuracyWhite,
                           BigDecimal accuracyBlack, Integer ratingWhite, Integer ratingBlack,
                           String error, List<MoveEvalView> moves) {

    public record MoveEvalView(int ply, Integer evalCp, Integer mateIn, String bestMoveUci,
                               String bestMoveSan, Integer cpLoss, Classification classification,
                               Double winDrop, Integer materialGivenUp, Double onlyMoveGap) {
    }

    /** Only touches the lazy evaluations list when the analysis is DONE. */
    static AnalysisView from(Analysis a, long gameId) {
        List<MoveEvalView> moves = a.getStatus() != AnalysisStatus.DONE ? List.of()
                : a.getEvaluations().stream()
                .map(e -> new MoveEvalView(e.getPly(), e.getEvalCp(), e.getMateIn(), e.getBestMoveUci(),
                        e.getBestMoveSan(), e.getCpLoss(), e.getClassification(),
                        e.getWinDrop(), e.getMaterialGivenUp(), e.getOnlyMoveGap()))
                .toList();
        Integer ratingWhite = null;
        Integer ratingBlack = null;
        if (!moves.isEmpty()) {
            // Ply 1 is White's move, unless the game started from a position with Black to move.
            boolean whiteFirst = PgnParser.parse(a.getGame().getPgn()).startingBoard().sideToMove() == Color.WHITE;
            ratingWhite = GameRating.estimate(lossesOf(moves, whiteFirst ? 1 : 0));
            ratingBlack = GameRating.estimate(lossesOf(moves, whiteFirst ? 0 : 1));
        }
        return new AnalysisView(a.getId(), gameId, a.getEngine(), a.getDepth(), a.getStatus(),
                a.getAnalyzedPlies(), a.getTotalPlies(), a.getAccuracyWhite(), a.getAccuracyBlack(),
                ratingWhite, ratingBlack, a.getError(), moves);
    }

    /** Centipawn losses of the moves whose ply is odd (remainder 1) or even (remainder 0). */
    private static List<Integer> lossesOf(List<MoveEvalView> moves, int remainder) {
        return moves.stream().filter(m -> m.ply() % 2 == remainder).map(MoveEvalView::cpLoss).toList();
    }
}
