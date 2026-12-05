# Phase 36: every bot game is saved, and 10 bots

## 10 bots

| # | Bot | Engine | Depth | ~Rating |
|---|---|---|---|---|
| 1 | Pawnie | my engine | 1 | 400 |
| 2 | Rookie | my engine | 2 | 700 |
| 3 | Scholar | my engine | 3 | 1000 |
| 4 | Casual | Stockfish skill 0 | 5 | 1200 |
| 5 | Club player | Stockfish skill 3 | 6 | 1400 |
| 6 | Tactician | Stockfish skill 6 | 8 | 1600 |
| 7 | Strong | Stockfish skill 10 | 10 | 1900 |
| 8 | Expert | Stockfish skill 14 | 12 | 2200 |
| 9 | Master | Stockfish skill 18 | 15 | 2500 |
| 10 | Grandmaster | Stockfish skill 20 (full strength) | 18 | 2900 |

The ratings are rough guesses. Stockfish's *Skill Level* makes it choose weaker moves on purpose, and
the depth limits how far it looks. Locally a Grandmaster move takes about 1–2 s; on the small server, longer.

## Bot games are stored automatically

- When a game ends (mate, resignation, time, draw), the Play page sends it to `POST /api/bot-games`.
  It's stored with `source = BOT`, a time class from its clock ("10 | 0" → rapid), and the end time.
  Like every new game, it's announced with `GamesImportedEvent`, so Stockfish reviews it straight away (Phase 34).
- **Analyse this game** opens that stored game (no second copy any more).
- **Whose game?** `games.owner_id` (V12) = the account you're logged into, so it follows you to other devices.
  Logged out, it's stored without an owner and this browser remembers its id (`localStorage 'botGames'`).
- `GET /api/bot-games?ids=…` lists your account's bot games plus the remembered ownerless ones.
  An ownerless game is only listed when you know its id, so other people's games stay out of your list.
- **My games** shows them in a 🤖 *Bot games* card (5 at first, "Show all" for the rest).

### Small Spring/JPA notes

- `@AuthenticationPrincipal UserPrincipal me` is simply `null` when nobody is logged in, so one endpoint
  serves both cases.
- The listing is one JPQL `@Query` with a list parameter (`g.id IN :ids`). `-1` stands in for "no account"
  and `[-1]` for "no ids" (no row has id -1), which avoids SQL that changes shape with nulls or empty lists.
- `ON DELETE SET NULL` on the new foreign key: deleting an account keeps the games, just without an owner.
