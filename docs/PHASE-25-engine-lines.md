# Phase 25: engine lines and a free analysis board

## What's new

- **Analysis board** (`/analyze`) opens on a free board: play moves for both sides and see the opening
  name, Stockfish's lines, the book moves and the games database. Pasting a PGN/FEN/link is below it.
- **Engine lines**: Stockfish's **3 best lines for the side to move**, each with its evaluation and the
  moves it expects (`3… Bd7 4. c3 c5 5. Nf3 …`). Click any move in a line to play the line up to there.
  An "Engine" switch turns it off (remembered per browser). Also in Openings → Explore and in the
  game review's Moves tab (hidden during Retry, so it doesn't give the answer away).
- **Eval column** in the games database: Stockfish's score for each listed move.

## How it works

**MultiPV + principal variations (`StockfishEngine.lines`).** `setoption name MultiPV value 3` makes
Stockfish search its 3 best moves; every `info … multipv 2 … score cp 36 … pv c7c5 c2c3 …` line carries
the score and the whole expected line (the "principal variation"). We keep the deepest line per
`multipv` number in a `TreeMap` (sorted by key = best first) until `bestmove` arrives.

**One search, many moves (`searchmoves`).** `go depth 12 searchmoves c7c5 b8c6 f7f6` scores *only*
those moves. With MultiPV set to their count, one search gives an evaluation for every move in the
database table instead of one search per move.

**UCI → SAN on the server (`PositionService.lines`).** Stockfish speaks UCI (`c7c5`); people read SAN
(`c5`). Each line is replayed on our own `Board`, which converts the moves and drops anything illegal.

**Protecting the server.** Every live engine call starts a Stockfish process. A `Semaphore(2, true)`
lets at most two run at once; the others wait in order (`acquireUninterruptibly` … `finally release`).
The browser also waits 250 ms before asking, so stepping quickly through moves doesn't start a
search for every position.

| Endpoint | |
|---|---|
| `GET /api/positions/lines?fen=…&depth=16&lines=3` | the best lines |
| `GET /api/positions/lines?fen=…&depth=12&moves=c7c5,b8c6` | scores for just those moves |
| `GET /api/positions/play?fen=…&moves=c7c5,c2c3` | plays a line: SAN + position after each move |
