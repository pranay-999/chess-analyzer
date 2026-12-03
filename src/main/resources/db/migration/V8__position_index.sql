-- Migration #8: find every game that reached a position, fast (Phase 24, move statistics).
-- The opening book compares positions by the FEN's first three fields (pieces, side to move,
-- castling), ignoring move counters and the en-passant square. This index is on exactly that
-- expression, so "WHERE <same expression> = ?" is an index lookup instead of reading every move.

CREATE INDEX idx_moves_position
    ON moves ((split_part(fen_after, ' ', 1) || ' ' || split_part(fen_after, ' ', 2) || ' ' || split_part(fen_after, ' ', 3)));
