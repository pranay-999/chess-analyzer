# Phase 32: 💡 Explain in the game review, and the graph in the panel

Like Chess.com's review, a move now comes with **why** it's good or bad and **what would happen**:

```
 ?? Re1 is a blunder                                   -2.8
 This move cost 31% of your winning chance.
 ─────────────────────────────────────────────
 ● Black's best reply is Qxf2+ (Stockfish: -2.33).       ← red arrow on the board
   11... Qxf2+ 12. Kh1 f5 13. Nxe4 fxe4 14. Rxe4+ Be7
 ● h3 was better (+0.67 instead of -2.33).               ← green arrow on the board
   11. h3 Nf6 12. d5 Ne5 13. Nc3 O-O-O
```

- Press **💡 Explain** once; it stays on and explains every move you step to, until you press it again.
- **Red arrow**: the opponent's best reply now (the threat). **Green arrow**: the better move (only after an
  inaccuracy, mistake, miss or blunder).
- The **evaluation graph** moved from under the board into the panel, under the moves and above the
  buttons. **Hide graph** / **📈 Show graph** switches it, remembered in this browser (`localStorage 'graph'`).

## How the words are made (`frontend/src/explainMove.ts`)

Stockfish does the chess; this file only describes its line:

1. `api.engineLines(fen, 14, 1)` → the opponent's best line from the position after your move.
   For the better move, the same call with `moves=[best]` (UCI `searchmoves`) from the position before it.
2. `api.playMoves` replays up to 8 plies of that line to get each position.
3. **Material** (P=1, N=B=3, R=5, Q=9) is counted at the last **quiet** moment: the next move in the line is
   not a capture. Counting in the middle of an exchange (after Qxf2+ but before the queen is taken back)
   would be wrong, which is exactly the bug the first version had.
4. "**wins a piece**" is only said when Stockfish's score agrees (that side is better by at least
   ~0.6 pawns per pawn won). Otherwise it says the plain score. Mate lines say "has checkmate in N".

Answers for a move you've already left are dropped (the `current` flag in the effect), so stepping
quickly through the game never shows an old explanation.

No backend changes.
