# Phase 30: analysis menu, evaluation bar, saved analyses, collections, game search

The Analysis board now opens with a menu, like the big sites' analysis pages (all but "Classroom"):

| Menu item | What it does | Account? |
|---|---|---|
| Paste + **Load** | A FEN opens on the board; a PGN or Chess.com/Lichess link is imported and opens in the review | no |
| **Set Up Position** | Board editor: place pieces from a palette, drag them, side to move, castling, or paste a FEN | no |
| **New Analysis** | A fresh board | no |
| **Game Collections** | Your named lists of games ("Games to study"); add games from Game Search or a game's Info tab | yes |
| **Game Search** | Every game in the app: player, side, opening, result, time control, dates; 25 per page | no |
| **Explore** | The openings explorer | no |
| **Saved Analysis** | Boards you saved (💾 Save analysis), to reopen later | yes |
| **Load previous** | The last board you had open, in this browser | no |

The board also has the white/black **evaluation bar** on the left: Stockfish's top line drives it, and
it keeps its last value while the engine thinks, so it moves smoothly.

## Accounts

Saving needs a **real account**: a guest can't log back in, so anything saved would be lost. The server
enforces it (`LibraryService.account()` → `AccountRequiredException` → **403** "Create a free account…"),
and the page shows a sign-up prompt instead of the panel.

## Backend

- **V11**: `saved_analyses` (start FEN + UCI moves), `collections`, `collection_games` (the link table).
- **`GameCollection`** uses `@ManyToMany` with `@JoinTable`: adding a `Game` to its `Set` inserts a link row,
  removing deletes it, and a `Set` means the same game can't be in a collection twice.
- Every lookup is "by id **and** user id", so another user's id is simply "not found".
- Saved moves are replayed on the server first: only legal lines from valid positions are stored.
- **`GameSearchService`**: one SQL query where each filter switches itself off when empty
  (`CAST(:player AS text) IS NULL OR …`), plus a `count(*)` with the same `WHERE` for the page count.

| Endpoint | |
|---|---|
| `GET/POST /api/saved-analyses`, `DELETE /api/saved-analyses/{id}` | saved analyses |
| `GET/POST /api/collections`, `DELETE /api/collections/{id}` | collections |
| `GET /api/collections/{id}/games`, `POST/DELETE /api/collections/{id}/games/{gameId}` | games in a collection |
| `GET /api/games/search?player=&color=&opening=&result=&timeClass=&from=&to=&page=` | game search |
