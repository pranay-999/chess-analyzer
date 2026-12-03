# Phase 23: learn openings

A new **Openings** page (`/openings`, 📖 in the menu) with four tabs. It uses the free Lichess
list of ~3,500 named lines that Phase 20 added for the "Book" label, so no new data and no
internet access are needed.

| Tab | What you do | Needs |
|---|---|---|
| **Explore** | Search by name or ECO ("najdorf", "B90"), or click through the tree of book moves. Green arrows show the book moves (darkest = most played). Drag any move to see if it's still theory. | nothing |
| **Practise** | Play a line from memory. The app plays the other side; a wrong move shows the book move with an arrow, then you play it. | nothing |
| **Repertoire** | Lines you saved, coming back on a schedule: perfect → 1, 2, 4, 8 … days; any mistake → 5 minutes. | a login (or guest) |
| **From my games** | Your latest 400 games grouped by opening: results, how long you stay in theory, and **where you leave the book first** with the book move you should learn. One click practises it. | your username |

## Backend

**`chess/OpeningBook` grew a tree.** While reading the list once, every position now remembers
which book moves leave it and where they lead (`Node.children`), how many named lines pass
through it, and the first (most general) line through it. That's enough to answer
"which book moves are there from here, and what are they called?" in microseconds.

**`opening/OpeningService`**
- `search(q)`: lines whose name/ECO contain every word, shortest first.
- `replay(san)`: plays SAN moves from the start (illegal → HTTP 400) and returns every position plus the opening reached.
- `position(fen)`: the opening name here and the book moves out of here.
- `report(player)`: one SQL query (a CTE picking your latest 400 games, joined to their first 40 plies),
  then plain Java walks each game until it leaves the book. If **you** made the first non-book move,
  it's recorded with the book moves you could have played instead. Where the named lines simply end
  there is no "book move", so that's not counted as a mistake.

**Repertoire (`V7__repertoire.sql`, `RepertoireLine`, `RepertoireService`)**
- One row per line and side, unique per user (`UNIQUE (user_id, moves, color)`).
- The moves are replayed on the server before saving, so only legal lines get in, and the name/ECO
  come from the opening list rather than from the browser.
- Every query goes through the owner: `findByIdAndUserId(id, me.id())`. Someone else's id just isn't
  found, so nobody can read or delete another user's lines.
- `/api/repertoire/**` requires a login (`SecurityConfig`), like online play.

| Endpoint | |
|---|---|
| `GET /api/openings?q=` | search |
| `GET /api/openings/replay?moves=e4 c5 Nf3` | positions of a line |
| `GET /api/openings/position?fen=` | name + book moves |
| `GET /api/openings/report?player=` | from my games |
| `GET/POST /api/repertoire`, `DELETE /api/repertoire/{id}`, `POST /api/repertoire/{id}/practised` | your lines |

## Frontend

`pages/OpeningsPage.tsx` holds the tabs and what's shared between them (the line to practise, the
repertoire list). Each tab is its own component in `components/openings/`. Practice reports its
result in the step that **finishes** the line (`advance()`), not in an effect watching for "finished",
the React way to react to an event.

## Also fixed

- `AppIntegrationTest` had a hard-coded "2026/11" Chess.com archive. Once the calendar reached
  December, the re-sync rule ("fetch from the month of the last sync") skipped it and the test
  failed. It now uses the current month.
- The top bar no longer pushes the page wider when there are too many links (they scroll inside the bar).

## Try this

1. Show the full line in Practise after a mistake, not just the next move.
2. In "From my games", also list where your **opponents** leave the book, and how you scored then.
