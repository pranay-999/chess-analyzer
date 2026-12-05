# Phase 31: the analysis panel (tabs, compact lines, New / Save / Review)

The Analysis board's side panel now looks like the big sites' analysis pages:

```
 Black                          ┌ 🔍 Analysis │ 🗂️ Games │ 🧭 Explore ┐
 ┌──┬──────────────┐            │ +0.36  3... c5 4. c3 Bd7 …      ▾ │
 │▮ │    board     │            │ French Defense: Advance · C02  📖 │
 │  │              │            │ White – Black *                   │
 └──┴──────────────┘            │ 1. e4 e6  2. d4 d5  3. e5         │
 White                          │ ⏮  ‹  ›  ⏭                        │
                                │ ＋ New   💾 Save   ⭐ Review   ⋯   │
                                └───────────────────────────────────┘
```

| Part | What it does |
|---|---|
| **Analysis** tab | 3 engine lines on one row each (▾ shows the full line), the opening name (📖 opens the Explore tab), the move list |
| **Games** tab | Game Search, built into the tab (`GameSearchPanel embedded`) |
| **Explore** tab | the moves played from this position and their results (games database) |
| **New** | a fresh board |
| **Save** | save this analysis (needs an account, see Phase 30) |
| **Review** | turns the moves into a game, starts a Stockfish review and opens it |
| **⋯** | Flip board, Analysis menu, Set up position, Saved analyses, Game collections, Copy FEN, Copy PGN |

"Black" and "White" name strips sit above and below the board, and swap when you flip it.

## Files

- `components/analysis/AnalysisPanel.tsx` (new): the tabs and footer. The page passes its own entries for
  the ⋯ menu as `MoreAction { label, onClick(board) }`, so the panel doesn't need to know about the page's views.
  The menu closes on a mousedown anywhere outside it.
- `EngineLines.tsx`: a `compact` mode: one row per line, cut off with a CSS mask fade, ▾/▴ to expand.
- `OpeningExplorer.tsx`: an `analysis` prop switches it to this layout (player strips + `AnalysisPanel`);
  the Openings page keeps the old one.
- `AnalyzePage.tsx`:
  - `toPgn(startFen, path)` writes a PGN. A set-up position goes in `[SetUp "1"]`/`[FEN]` headers, and move
    numbers continue from that position (`12... Nf6` when Black moves first).
  - `review()` = `importGame(pgn)` → `startAnalysis(id, 'stockfish', 16)` → open `/games/{id}`.
  - `copy()` uses the clipboard and falls back to a prompt you can copy from when the clipboard is blocked.

No backend changes: Review reuses the import and analysis endpoints.
