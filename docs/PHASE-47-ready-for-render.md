# Phase 47: ready for Render (memory)

Tested the production image the way Render runs it: `SPRING_PROFILES_ACTIVE=prod`, a 512 MB container
with no swap, and a brand-new database (all 12 migrations run from scratch).

## The problem it found

Every Stockfish process needs ~150 MB (its neural network), and the app started one per use: a background
review, a bot move, the analysis board's lines and Explain could run 2–3 at once. Together with Java that
went past 512 MB and the container was killed (out of memory) during the first import.

## The fix

- **`StockfishPool`**: a few Stockfish processes shared by everything, lent out for ONE search at a time
  (well under a second), then given back. `stockfish.max-processes`: 2 locally, **1 on Render**.
  A long game review and your bot game now take turns search by search, instead of the bot waiting for the
  whole review. A process that fails is thrown away and a fresh one starts next time.
  Callers didn't change: `EngineFactory` hands out `PooledStockfish`, whose `close()` has nothing to stop.
- **Java's memory** (`render.yaml` → `JAVA_TOOL_OPTIONS`): 35% heap, capped metaspace (160 MB) and code
  cache (48 MB), C1 compiler only, 512 KB thread stacks.
- Stockfish's hash table is set to 16 MB explicitly.

Result in 512 MB, no swap: importing all 5,469 games (with the 10 automatic reviews) **and** the full
20-step browser test at the same time passed, peaking at ~390 MB (Java) + ~150 MB (Stockfish).
`StockfishPoolTest` checks that analysis-, bot- and lines-style searches from 4 threads all get answers
with a pool of ONE process.
