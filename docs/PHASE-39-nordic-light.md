# Phase 39: the "Nordic Light" design

`design-mockups/` (open `index.html` in a browser) shows the game-review screen in 8 designs, as plain
HTML + CSS, to choose from without changing the app. Design **#4 Nordic Light** was picked, with the
board kept on the **left** (the mock-up had the moves on the left).

## Turning it on

🎨 Theme →
- **Colours** → theme set **Nordic Light** (Nordic colours + the Nordic board), and
- **Layout** → preset **Nordic** (top bar, board on the left, comfortable spacing, rounded corners).

## What it adds

- `themeData.ts`: a `nordic` theme, a `nordic` board (#e9edf3 / #9fb0c8 with a soft blue last-move
  highlight), the *Nordic Light* theme set and the *Nordic* layout preset.
- `index.css` (`[data-theme="nordic"]`): the colour variables (soft greys, one blue accent #3b6ef5), plus
  the touches that make the design: white cards floating on soft shadows instead of borders, 16 px corners,
  a white top bar, a pale blue coach bubble (white on white would vanish), a dark evaluation graph and
  bar, and the current move highlighted in blue.

Like every theme, it's only CSS variables and a few `[data-theme="nordic"]` rules; nothing else in the app changed.
