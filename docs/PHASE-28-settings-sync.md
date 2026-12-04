# Phase 28: online play removed, settings saved with your account

## Online play removed

The app is about learning and reviewing your own games, so live games against other people are gone:
the `online` package (entity, service, clock checker), `OnlineGameController`, the WebSocket/STOMP
setup (`WebSocketConfig`, `spring-boot-starter-websocket`), `SchedulingConfig`, their tests, and the
frontend pages. **Accounts stay** (sign up, log in, guest), because your repertoire and settings use them.
The sign-up / login / guest and CSRF tests moved to `AccountIntegrationTest`.

The old `online_games` table is left in the database, unused. Dropping it would delete data, and a
Flyway migration can't be undone. Games you played online earlier are still in "games" (source ONLINE).

## Settings saved with your account

When you're logged in (or a guest), your look settings (theme, board, piece set, board size, arrows)
are stored with your account and come back on any browser you log in from.

- **Database:** `V10` adds `users.settings`, a small JSON text.
- **API:** `GET /api/auth/settings` → `{"theme":"sunset","board":"coral",…}` (`{}` if nothing saved), and
  `PUT /api/auth/settings` with the same JSON. Both need a login. The server only checks it's a JSON
  object under 2,000 characters; it doesn't need to understand it. `@RequestBody String` gives the raw text.
- **Frontend:** `components/SettingsSync.tsx` loads the settings when you log in (a brand-new account gets this
  browser's settings), applies only values this version knows, and saves any change one second after the
  last one, so dragging the size slider sends one request, not fifty.
