# Phase 38: layouts and style choices, and a tidier 🎨 menu

The 🎨 menu now has three tabs: **🎨 Colours** (theme sets and themes), **♟ Board** (board, pieces, size,
hint arrows) and the new **▦ Layout**.

## Layout tab

Six presets, each with a little drawing of the layout:

| Preset | Navigation | Panel | Spacing | Corners | Font |
|---|---|---|---|---|---|
| Classic | sidebar | right | comfortable | rounded | modern |
| Top bar | top bar | right | compact | rounded | modern |
| Focus | hidden (☰) | right | comfortable | pill | modern |
| Left-handed | sidebar | **left** | comfortable | rounded | modern |
| Tournament | top bar | right | comfortable | sharp | classic (serif) |
| Scoresheet | sidebar | right | compact | sharp | typewriter |

…and every choice can be changed on its own underneath (Navigation, Move panel, Spacing, Corners, Font).
Like the other look settings, they're saved in this browser and, when you're logged in, with your account.

## How it works

- `Look` in `themeData.ts` holds the five choices; `cleanLook()` replaces anything unknown (an old save,
  a hand-edited value) with the default.
- `theme.tsx` writes them onto `<html>` as `data-layout`, `data-panel`, `data-density`, `data-corners`,
  `data-font`, and **all the work is CSS** keyed off those attributes (`index.css`, Phase 38 section).
  `index.html` sets the same attributes before React starts, so the page never flashes the default layout.
- **Top bar** on wide screens undoes the sidebar rules (position, direction, widths), and the review's
  one-screen panel and the board's automatic size both leave room for the bar.
- **Hidden** navigation: a floating ☰ button (`App.tsx`) slides the menu in over a dimmed page; going
  to another page closes it.
- **Corners** use `!important` on purpose: dozens of components set their own radius, and this choice
  should win everywhere.
- The settings JSON stored with your account simply gains a `look` object: no database change.

## Polish

- Keyboard focus is always visible (`:focus-visible` outline).
- Buttons, cards and list rows animate their hover/press states; lists rows lift slightly on hover.
- Cards and panels have a soft shadow; disabled buttons look disabled; thin themed scrollbars.
- Everything respects the system's "reduce motion" setting.

## Checked

Screenshots of the review page in all six presets at 1440×900: none scrolls the page (the review panel
still fits the screen), and on a 390 px phone no layout scrolls sideways.
