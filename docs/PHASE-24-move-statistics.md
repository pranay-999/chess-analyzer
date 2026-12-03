# Phase 24: move statistics (an opening "database")

Under the board in **Openings → Explore** there's now a table, like the big sites' opening
database: for the position on the board, every move that was played, how many games, how often
(%), how those games ended (White / Draw / Black bar) and the players' average rating. Stockfish's
best move sits on top. Click any row to play that move and see the next position's table.

## Three databases (the switch above the table)

| Source | Games | Filters | Needs |
|---|---|---|---|
| **Lichess** | millions of Lichess games | rating band (<1000 … 2500+), speed (bullet/blitz/rapid/classical) | a personal Lichess token |
| **Masters** | over-the-board master games | none | the same token |
| **App games** | the ~5,700 games stored in this app | rating band | nothing, works offline |

### Turning on Lichess

Since 2025 Lichess's explorer only answers requests carrying a personal token (it's free):

1. Log in on lichess.org, open **lichess.org/account/oauth/token**, create a token with **no permissions ticked**.
2. Start the app with it in the environment (never in a file that goes to Git):
   ```bash
   LICHESS_TOKEN=lip_yourtoken mvn spring-boot:run
   ```
   On Render: the service's **Environment** tab → `LICHESS_TOKEN` (render.yaml declares it with `sync: false`,
   which means "a secret typed into the dashboard").

The token stays on the server; the browser only ever talks to our own `/api/openings/stats`.

## How it works

**Lichess / Masters: `lichess/LichessExplorerClient`.** A `RestClient` call with
`Authorization: Bearer <token>`. Errors become one clear message (HTTP 503): no token, token refused,
"slow down" (429), or not answering.
`MoveStatsService` keeps the last 2,000 answers in a small **LRU cache** (a `LinkedHashMap` in access
order with `removeEldestEntry`) so we don't ask Lichess twice for the same position.

**App games: one SQL query.** A game "reached" a position when one of its moves' `fen_after` has the
same position key the opening book uses (pieces, side to move, castling). The *next* move of that game
is what was played from it:

```sql
WITH reached AS (SELECT game_id, ply FROM moves WHERE <position key of fen_after> = :key)
SELECT n.san, count(*), count(*) FILTER (WHERE g.result = '1-0') ...
FROM reached r JOIN moves n ON n.game_id = r.game_id AND n.ply = r.ply + 1 JOIN games g ...
GROUP BY n.san ORDER BY count(*) DESC
```

Searching ~400,000 moves by a *computed* value would read every row. Migration **V8** adds an
**expression index** on exactly that computed key, so PostgreSQL jumps straight to the matching
moves (`EXPLAIN` shows `Bitmap Index Scan on idx_moves_position`); a warm query takes ~30 ms.

## Try this

1. Add a "My games only" switch (filter `reached` to games where you played this side).
2. Show the top games for a move (the Lichess API can return them with `topGames=4`).
