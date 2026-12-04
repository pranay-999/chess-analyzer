# Phase 26: textured boards, piece sets, move dots and time per move

## Textured boards (`boardTextures.ts`, `themeData.ts`)

**Ice** (blue-white marble), **Marble** and **Wood**, in the 🎨 menu next to the flat boards.

There are no image files: an **SVG noise filter** draws each texture.
- `feTurbulence` makes random "noise". Stretching it in one direction (`baseFrequency="0.003 0.09"`) turns it into wood grain.
- `feColorMatrix` colours it and makes only the strongest parts visible, which turns into marble veins.

The SVG goes into a `data:` URL and becomes the CSS background of the **whole board**, so a vein runs
across several squares like real stone. The squares themselves are semi-transparent colours on top.
Each board also has its own last-move colour (light blue on Ice).

## Piece sets (`public/pieces/`, `theme.tsx`)

**Chessnut**, **Maestro** and **Merida**, from the Lichess project, each under its own licence
(see `public/pieces/CREDITS.md`; Maestro is CC BY-NC-SA 4.0, non-commercial only).
react-chessboard draws every piece through a function per piece type (`wK`, `bN`…); for an image
set the theme returns functions that render `<img src="/pieces/maestro/wN.svg">`. They're built
once per set and cached, so the board doesn't redraw every piece on each render.

## Dots while dragging (`boardInput.ts`)

Picking a piece up (`onPieceDrag`) now shows the same hints as tapping it: a dot on each empty
square it can reach and a ring around each piece it can capture (moves whose SAN contains `x`).
The hints use `backgroundImage`, not the `background` shorthand, so the square keeps its colour
and texture.

## Time per move (`chess/PgnClocks.java`)

Chess.com and Lichess PGNs carry the clock after each move: `1. e4 {[%clk 0:09:58.1]}`.
`PgnClocks` reads those (main line only, not variations), and with `[TimeControl "600+5"]` works out:

```
time spent = mover's clock before − clock after + increment
```

It's computed when a game is opened (`GameDetail`), so every game imported before this phase gets
times too, with no re-import. Daily games ("1/86400") are skipped.
- **Bot games** remember the clock after each move and write `%clk` comments into their PGN.
- **Online games** store the clock after each move (migration **V9**, `online_games.clocks`); the copy
  saved for analysis gets `%clk` comments and a `TimeControl` header.

The move table shows a small bar and the seconds for each move (White on top, Black below),
scaled to the slowest move of the game.
