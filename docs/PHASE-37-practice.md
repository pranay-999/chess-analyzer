# Phase 37: practice with a bot

The Play page's setup now has four tabs: **♟ Game · 📋 From position · ❌ My mistakes · 🏁 Endgames**.

| Tab | What you get |
|---|---|
| ♟ Game | A normal game, with an optional **🎓 Assisted** switch: takebacks, 💡 hints, the evaluation bar, no clock |
| 📋 From position | Paste a FEN and play it out. **🤖 Play vs bot from here** on the analysis board (⋯ menu) and in a game review (button next to ⇅) opens this tab with the position filled in (`/play?fen=…`) |
| ❌ My mistakes | The position just before each mistake in your reviewed games (newest first). "In the game you played Nd3?? Can you do better?" |
| 🏁 Endgames | 7 drills: queen vs king, the two-rook ladder, rook vs king, king and pawn, Lucena, Philidor (hold the draw as Black), bishop and knight. Each has a goal and a tip; reaching the goal shows 🎯 |

Practice games are always assisted: you play the side to move, there's no clock, and **↶ Take back** works
even after the game ended, so you can try a line again. **↻ Try again** restarts the same position.

## Which games are stored?

Normal games (assisted or not) are stored automatically, as before (Phase 36). Practice positions are not,
because takebacks and retries would fill your list with half-games. **Analyse this game** stores and opens one when you want it.

## How it works

- **Bots from any position**: `POST /api/bots/move` takes an optional `fen`. `BotService` replays the moves
  from `Board.fromFen(fen)` instead of the starting position (a bad FEN → 400). The browser sends the FEN
  with every request; the server still keeps no game state.
- **Your mistakes**: `GET /api/puzzles?player=&limit=` lists the puzzles made from your mistakes
  (they already store the position before the move), newest games first.
- **Takeback** removes the bot's last move and yours. A bot reply that was already on its way is ignored:
  the reply is only applied if the number of moves is still what it was when the bot was asked.
- **Hint**: Stockfish's best line (`/api/positions/lines`, depth 14) for your position, drawn as a green arrow.
- **Eval bar**: `/api/positions/eval` (depth 12) after every move of an assisted game.
- **PGN of a practice game**: `[SetUp "1"]` and `[FEN "…"]` headers, and move numbers that continue from
  the position (`numberedFromFen` in `practice.ts`), so the review shows it from the right position.
- The captured-pieces row under the names counts from the starting position of the game (a drill has
  few pieces, which is not the same as having lost them).

## Checking the drills

Each drill FEN was sent to the bot (legal, the bot answers) and evaluated by Stockfish at depth 20:
the "win" drills are clearly winning (+2 to mate in 5) and the Philidor is level (+0.1).
