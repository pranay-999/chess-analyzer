# Phase 35: look back at earlier moves while playing a bot (and bot games in the review)

## Looking back during a game

- **⏮ ‹ › ⏭** under the move list, a click on any move, or the **← → Home End** keys show an earlier position.
- The game carries on underneath: the clocks keep running and the bot still answers. You can't move on an
  old position (dragging, tapping and pre-moves are switched off there).
- A **Back to the game ⏭** button appears. When it's your turn it says **⚠ Your move!**, so you don't lose on time.
- One piece of state does it: `viewPly` (`null` = the live position). The board shows `shownFen`, while all
  the game logic (legal moves, the bot, the clock) keeps using the live `fen`.

## Bot games get the same review

"Analyse this game" stores the bot game like a pasted PGN (with its clock times), so since Phase 34 Stockfish
reviews it automatically. It then opens in the same review page as a Chess.com game, with the same arrows
(green = the better move, red = the punishment or the threat). Checked end to end: a bot game with 1. f3 showed
"f3 is an inaccuracy", a green e2–e4 arrow and a red e7–e5 arrow.
