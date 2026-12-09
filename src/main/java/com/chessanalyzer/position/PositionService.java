package com.chessanalyzer.position;

import com.chessanalyzer.chess.Board;
import com.chessanalyzer.chess.Move;
import com.chessanalyzer.chess.San;
import com.chessanalyzer.engine.Engine;
import com.chessanalyzer.engine.EngineFactory;
import com.chessanalyzer.engine.Evaluation;
import com.chessanalyzer.engine.PooledStockfish;
import com.chessanalyzer.engine.StockfishEngine;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Semaphore;

/**
 * Lets the browser explore positions that are NOT part of a stored game: the user
 * drags a piece, and we answer "is that legal, what's the new position, and what
 * does the engine think?". No database involved. It reuses our chess core and engines.
 */
@Service
public class PositionService {

    /** Live requests must answer quickly; Stockfish at depth 18 is well under a second. */
    static final int MAX_LIVE_DEPTH = 18;

    private final EngineFactory engines;

    /**
     * Live engine calls start a Stockfish process each. Clicking quickly through a game could start
     * dozens at once, so at most 2 run at the same time; the others wait their turn (fair = in order).
     */
    private final Semaphore liveEngines = new Semaphore(2, true);

    public PositionService(EngineFactory engines) {
        this.engines = engines;
    }

    /** Every legal move in the position, with its SAN and the position after it. */
    public List<LegalMove> legalMoves(String fen) {
        Board board = Board.fromFen(fen);   // throws IllegalArgumentException for a bad FEN -> HTTP 400
        return board.legalMoves().stream()
                .map(m -> new LegalMove(m.toUci(), San.toSan(board, m), board.makeMove(m).toFen()))
                .toList();
    }

    /** Asks an engine about one position, right now (synchronously). */
    public PositionEval evaluate(String fen, String engineName, int depth) {
        Board board = Board.fromFen(fen);
        int effectiveDepth = Math.clamp(depth, 1, Math.min(engines.maxDepth(engineName), MAX_LIVE_DEPTH));
        liveEngines.acquireUninterruptibly();
        try (Engine engine = engines.open(engineName)) {
            Evaluation e = engine.evaluate(board.toFen(), effectiveDepth);
            String bestSan = e.bestMoveUci() == null ? null : San.toSan(board, Move.fromUci(e.bestMoveUci()));
            return new PositionEval(e.cp(), e.mate(), e.bestMoveUci(), bestSan, engineName, effectiveDepth);
        } finally {
            liveEngines.release();
        }
    }

    public record LegalMove(String uci, String san, String fenAfter) {
    }

    /** One engine line for the analysis board: score (white's view) and the moves in SAN and UCI. */
    public record EngineLine(Integer cp, Integer mate, List<String> san, List<String> uci) {
    }

    static final int MAX_LINES = 5;
    static final int MAX_PV = 14;   // longer continuations are mostly noise for a human reader

    /**
     * The best {@code count} lines here (an analysis board's engine panel). {@code onlyMoves}: score just
     * these moves (UCI), e.g. the moves listed in the opening database. Each line's moves are converted
     * to SAN by replaying them on our own Board, which also drops anything illegal.
     */
    public List<EngineLine> lines(String fen, int depth, int count, List<String> onlyMoves) {
        Board board = Board.fromFen(fen);
        if (board.legalMoves().isEmpty()) return List.of();   // mate or stalemate: nothing to search
        int effectiveDepth = Math.clamp(depth, 1, MAX_LIVE_DEPTH);
        int lines = Math.clamp(Math.max(count, onlyMoves.size()), 1, MAX_LINES + 5);
        List<String> legal = board.legalMoves().stream().map(Move::toUci).toList();
        List<String> wanted = onlyMoves.stream().filter(legal::contains).toList();
        liveEngines.acquireUninterruptibly();
        try (PooledStockfish engine = engines.openStockfishLines()) {
            return engine.lines(board.toFen(), effectiveDepth, lines, wanted).stream()
                    .map(l -> toSan(board, l))
                    .toList();
        } finally {
            liveEngines.release();   // always, even if Stockfish failed
        }
    }

    /** Plays UCI moves one after another from {@code fen}; every step with its SAN and position. Illegal -> 400. */
    public List<LegalMove> play(String fen, List<String> uciMoves) {
        Board board = Board.fromFen(fen);
        List<LegalMove> played = new ArrayList<>();
        for (String u : uciMoves) {
            Move move = Move.fromUci(u);
            if (!board.legalMoves().contains(move)) throw new IllegalArgumentException("Illegal move " + u);
            String san = San.toSan(board, move);
            board = board.makeMove(move);
            played.add(new LegalMove(u, san, board.toFen()));
        }
        return played;
    }

    private static EngineLine toSan(Board start, StockfishEngine.Line line) {
        Board board = start;
        List<String> san = new ArrayList<>();
        List<String> uci = new ArrayList<>();
        for (String u : line.pv()) {
            if (san.size() >= MAX_PV) break;
            Move move = Move.fromUci(u);
            if (!board.legalMoves().contains(move)) break;
            san.add(San.toSan(board, move));
            uci.add(u);
            board = board.makeMove(move);
        }
        return new EngineLine(line.cp(), line.mate(), san, uci);
    }

    /** cp/mate are from white's view, like everywhere else in the app. */
    public record PositionEval(Integer cp, Integer mate, String bestMoveUci, String bestMoveSan,
                               String engine, int depth) {
    }
}
