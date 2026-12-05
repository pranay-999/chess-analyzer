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

## The default

Nordic Light is the **default** for new visitors: `theme.tsx` falls back to `nordic`, `DEFAULT_LOOK` is the
Nordic layout (top bar, board on the left), and `index.html` applies both before the page first draws.
Anyone who already picked a theme or layout keeps it (it's saved in their browser or account); the old
look is still there as the *Club* theme set and the *Classic* layout.

## The board, exactly like the mock-up

- **Nordic pieces** (🎨 → Board → Pieces → *Nordic*, and part of the Nordic Light set and the default):
  the chess symbols ♚♛♜♝♞♟ drawn in a small SVG per piece (`glyphPieces()` in `theme.tsx`), so they scale
  with the square. White: white with a dark outline; Black: dark navy (#2a3442) with a faint light edge;
  a soft drop shadow. `paint-order="stroke"` puts the outline under the fill, and U+FE0E asks for the plain
  symbol (some systems would otherwise draw ♟ as a coloured emoji).
- **Coordinates inside the squares** (`coordsInside` on the Nordic board): `boardColors` switches the
  library's own notation on (it's spread after each board's `showNotation: false`, so it wins) with small
  bold numbers top-left and letters bottom-right, and `BoardFrame` leaves out its outside coordinates.
- **Blue last move** (`plainHighlight`): the review keeps the board's calm blue for the last move instead
  of the colour of its label; the label badge on the piece still shows Mistake/Blunder/….
