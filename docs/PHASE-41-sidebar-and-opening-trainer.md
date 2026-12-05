# Phase 41: a Chess.com-style sidebar, and learning an opening against a bot

## The sidebar

The sidebar is the default layout again, now styled like Chess.com's:

- **See-through**: the page shows through, softly blurred. The blur is on a `::before` layer, because a
  `backdrop-filter` on the sidebar itself would trap the fixed-position menus inside it.
- **Sections with sub-menus** (`SideNav.tsx`): point at a section and its menu opens beside it
  (pure CSS: `:hover` / `:focus-within`, so the keyboard works too; a small invisible "bridge" lets the
  pointer cross the gap). Clicking the section opens its main page.

| Section | Sub-menu |
|---|---|
| 📂 My games | My games · Import a game · Game search · Game collections |
| ♟️ Play | Play bots · Assisted game · Learn an opening · From a position |
| 🧩 Puzzles | Your puzzles · Replay your mistakes |
| 🎓 Learn | Opening explorer · Learn an opening vs bot · Practise a line · Repertoire · Openings from my games · Endgames |
| 🔍 Analysis | Analysis board · Set up a position · Saved analyses |
| 📊 Stats | |

- **Bottom row of icons**: your name (or Log in), then 🔎 game search · 📥 import · ⚙ settings · « collapse.
- Menu links can open a page on a given tab (`/play?mode=opening`, `/openings?tab=repertoire`,
  `/analyze?view=search`); those pages read the query, and are re-created when only the query changes.
- `LOOK_VERSION` 3 moves saved layouts back to the sidebar once (colours and board are kept).

## Learn an opening (Play → 📖 Learn an opening)

Pick an opening (a popular one, or search any line or variation) and a side ("usual side" = Black for
defences). The bot then **plays that opening and its variations**:

- `GET /api/openings/family?name=Sicilian Defense` returns the line and every variation
  (`OpeningBook.family`: the exact name, or names starting with "name:" or "name,"); the Sicilian has 400.
- `openingTrainer.ts` works on those SAN lists: the lines still matching the moves so far give the book
  moves here. The bot picks one **at random, weighted by how many lines use it**, so popular moves come
  up most but every game can go a different way. When the lines run out, the normal bot takes over.
- The panel shows the line you're in ("📖 Sicilian Defense: Najdorf Variation · in book"), or where
  **you** left the book and what the book moves were ("You left the book at 3... a6. The Sicilian goes
  d6, Nc6, e6"). 💡 Hint draws the book moves as arrows (the most played darkest); ↶ Take back lets
  you try again, and **Another variation** starts a new game in the same opening.

Checked: as Black in the Sicilian, the bot opened 1. e4, answered 1... c5 with 2. Nf3, the hint showed
d6, Nc6, e6, and after 2... a6 the panel named the O'Kelly Variation.

## Fixes after this phase

- **"Failed: 404"**: the app on port 8080 had been started before Phases 30–41, so it was still running
  the old server code (database at migration V10) while serving the new pages, which call endpoints that
  didn't exist yet (`/api/bot-games`, `/api/openings/family`, …). Restarting the server fixes it, and runs
  migrations V11 and V12.
- **Playing on from a finished Chess.com game** (e.g. the opponent resigned): the review's 🤖 button now
  passes your side (`/play?fen=…&side=BLACK`), and *From position* lets you choose the side you play
  (Side to move / White / Black). If it's not your turn, the bot (the side that resigned) moves first.
  A position with no legal moves (mate or stalemate) gets a clear message instead of an error.
- **⚙ Settings → General → ↺ Reset**: back to the default look (Nordic colours, board and pieces, sidebar,
  board fits the screen, hint arrows off).
