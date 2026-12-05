# Phase 34: new games are analysed automatically

Play on Chess.com, open the app, and your new games are already being reviewed by Stockfish.

1. **My games syncs by itself** when you open it (at most every 5 minutes per player, remembered in
   `localStorage`). The ⟳ Sync button still works any time.
2. **Every newly imported game gets a Stockfish review** (depth 16, the review page's "Normal"),
   newest first, **at most 10 per import**: a first sync can bring in thousands of games, and each review
   keeps Stockfish busy (2 at a time locally, 1 on the server). Older games can be analysed from their page.
3. A pasted PGN or game link is reviewed automatically too (a FEN has no moves, so nothing to review).

## How: a Spring application event

```
GameImportService / PastedGameService ──publishEvent(GamesImportedEvent[ids])──▶ AutoAnalysis
                                                                                  └─ AnalysisService.start(id, "stockfish", 16)
```

- `GamesImportedEvent` is a plain record. The game services publish it with `ApplicationEventPublisher`
  and don't know who listens, so the `game` package still doesn't depend on `analysis`.
- `AutoAnalysis` has an `@EventListener` method. Spring calls it on the publishing thread, but `start()`
  only saves a PENDING row and hands the work to the `@Async` pool, so the sync isn't slowed down.
- One game failing to start is logged and skipped; it never fails the import.
- `auto-analysis.enabled` (default `true`) switches it off. The integration tests set it to `false` so they
  only run the analyses they start themselves; `AutoAnalysisTest` checks the limit, the order and the switch,
  and `GameImportServiceTest` checks the event is published only when something new was saved.
