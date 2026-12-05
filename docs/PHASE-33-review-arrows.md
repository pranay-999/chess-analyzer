# Phase 33: Chess.com-style review arrows, and a review that fits the screen

## The arrows explain the move by themselves

| The move was… | Arrows | Bubble |
|---|---|---|
| inaccuracy / mistake / miss / blunder | **green** = what you should have played, **red** = how the opponent punishes it | "Now Black can play Qxf2+." |
| best / great / brilliant / good | **red** = what the move threatens (only if it threatens something) | "It threatens Rxe1#." |

- The green and the punishing reply come from the stored analysis (`bestMoveUci` of this move and of the next one): no engine call.
- The **threat** (`findThreat` in `explainMove.ts`) is "what would this player play next if the opponent passed?":
  flip the side to move in the FEN, ask Stockfish (depth 12) for its best move, and keep it only if it's
  **forcing** (capture, check or mate) and gains **at least 1.5 pawns**. Without the "forcing" rule it
  called quiet moves like O-O-O "threats". After a check there's no threat (the flipped position would be illegal).
- **➚** in the panel header hides/shows these arrows (remembered in this browser). The 🎨 menu's
  "Arrows" setting still controls the separate engine-hint arrow.
- 💡 Explain still adds the words and lines; its arrows use the same colours.

## Looks like the Chess.com review

- No engine lines in the review (they gave away the next moves).
- The review panel is exactly one screen tall and stays in place (`position: sticky`); only the move list
  scrolls inside it, so the page itself never scrolls on a laptop screen. CSS flexbox does it: the panel
  is `height: 100%` of a `calc(100vh - 24px)` column, and the move list is `flex: 1; min-height: 0`.
- Move list without stripes or separator lines; labelled moves in bold colour.
