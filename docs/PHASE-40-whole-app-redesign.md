# Phase 40: the whole app in the Nordic Light design

## Everyone starts on the new look

The Nordic design was already the default, but browsers and accounts that had **saved** an older
theme kept it, so the app still opened green with a sidebar. Now a redesign moves everyone over once:

- `LOOK_VERSION = 2` (`themeData.ts`). On load, `upgradeSavedLook()` (`theme.tsx`) and the early script
  in `index.html` drop a browser's saved theme, board, pieces, board size and layout if they're from an
  older version (hint arrows are kept), and remember the version.
- Account settings carry `version` too: a save from before the redesign isn't applied; the account is
  re-saved with the new look instead.
- Anyone can still pick another theme or layout afterwards; that choice is saved as usual.

## One ⚙ Settings menu

Log in / out, sounds and the look moved out of the header into **⚙ Settings**, with four tabs:
**General** (account, move sounds, shortcuts to the other tabs) · **Colours** · **Board** · **Layout**.
The header keeps only your name (or *Log in*) and the ⚙ button.

## Text like Chess.com

14 px base text (13 px compact), bold 14 px moves in the move list, semibold 14–15 px menu links,
16 px panel titles, 22 px page titles.

## Every board page lines up the same way

Review, Analysis board, Openings and Play: board on the left with its name strips, one panel on the right,
both exactly one screen tall (only the panel's list scrolls).

- **Openings → Explore** now has the same panel as the review: a *📖 Opening explorer* title, tabs
  **Book moves** / **Games** (the games-database statistics moved here from under the board), compact
  engine lines on top, and the move buttons at the bottom. The opening's name sits above the board like
  a player's name.
- **Analysis board**: no page title any more, so the board and panel fill the screen like the review.
- A page with a title row (Openings) sets `--extra-h` (its height), and the shared CSS subtracts it from
  the panel and board heights.

Checked by starting from an "old" browser (green theme, sidebar, 780 px board): it opened in Nordic with
the top bar and a fitted board, and the review, analysis, openings, play and puzzles pages don't scroll.
