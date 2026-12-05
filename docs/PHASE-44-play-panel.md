# Phase 44: the Play panel like Chess.com's

- **Full height**: during a game the panel is one screen tall like the review; the move list fills it.
- **Buttons**: big move buttons with bold chevrons (SVG icons in `NavButtons`, so every page gets them)
  and a pressed-in look; underneath, small text buttons like Chess.com's "½ Draw  ⚑ Resign":
  💡 Hint and ↶ Take back (assisted games) and ⚑ Resign.
- **Game over** (separate from the new-game setup now): the result, **⭐ Game Review** as a big button,
  and **＋ New game** and **↻ Rematch** side by side (practice: *Try again* / *Another variation*).
  *New game* opens the setup in place of the panel, with **← Back to the game**.
- The automatic test (`frontend/e2e/smoke.mjs`) checks the game-over box, New game and Back to the game.
