# Phase 27: bright gradient themes, glossy boards, theme sets

Inspired by the range of looks big chess sites offer, but with our own colours and code: no
images or art from other sites (those are their copyright).

## Page themes (`index.css`, `themeData.ts`)

| Theme | Look |
|---|---|
| **Club** (default) | green felt, now brighter |
| **Ocean** | deep blue to teal, with a turquoise glow |
| **Sunset** | orange, coral, magenta, violet |
| **Royal** | purple and indigo with a soft glow |
| **Candy** | pink, violet, turquoise |
| **Sky** | a bright *light* theme: pale blue sky, white panels |

Each theme is one CSS block of colour variables (`[data-theme="ocean"] { --page-bg: …; --accent: … }`).
The background is layered CSS gradients (`radial-gradient` glows on top of a `linear-gradient`).
On gradient themes the cards are slightly see-through with `backdrop-filter: blur(…)`, a
frosted-glass effect. It's deliberately **not** on the sidebar: a `backdrop-filter` makes
`position: fixed` children (the 🎨 menu) position themselves inside that element instead of on the screen.

The coach tile, buttons and highlights all use `var(--accent)`, so they follow the theme.

## Boards (`themeData.ts`)

New glossy boards: **Sky, Coral, Emerald, Violet, Sand** and **Glass** (see-through squares, so the
page's gradient shows through the board). "Glossy" is one CSS gradient on every square, light from the
top-left and a little shade bottom-right, drawn over the square's own colour (`sheen: true`).

## Theme sets

The 🎨 menu now starts with one-click sets (page + board + pieces that go together): Club, Icy Sea,
Sunset, Royal, Candy Glass, Daylight, Library, Marble Hall. You can still change any part afterwards.

## Board size

Two ways to resize every board, remembered per browser:
- 🎨 menu → **Board size** slider (320–1100 px), or tick **Fit to screen** for the automatic size;
- drag the small handle at the **board's bottom-right corner**.

The size is one CSS variable on `<html>` (`--board-size`, set by `theme.tsx`); `.board-column` uses it
for its width, falling back to the old fit-the-screen rule when it isn't set. The handle uses
**pointer events** (mouse, touch and pen in one API) with `setPointerCapture`, so a fast drag keeps
working even when the pointer leaves the handle.

## Hint arrows, full width, collapsible sidebar, no online play in the UI

- **Hint arrows off by default.** The engine's best-move arrow (review) and the book-move arrows (Openings,
  Analysis board) only show with **Arrows** switched on, next to the Engine switch or in the 🎨 menu.
  Arrows you asked for stay: a revealed Retry answer, a practice hint after a wrong move, puzzle answers.
- **Full width.** The page now uses the whole screen beside the sidebar, and the automatic board size
  grows to the window's height (up to 920 px).
- **Collapsible sidebar.** « / » at the top of the sidebar shrinks it to icons (remembered). The width is
  one CSS variable, `--nav-w`, switched by `<html data-nav="collapsed">`.
- **Online games removed from the app's screens** (menu link, lobby and game pages, the WebSocket client
  `@stomp/stompjs`). Accounts stay: they're used for your opening repertoire.
