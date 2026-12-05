# Phase 45: the app never scrolls on a computer screen

- **The window never scrolls** (screens wider than 700 px): the app is exactly one screen tall, the menu
  stays put, and only the page area can scroll, and only when a page really is long (Stats).
  My games' list takes the rest of the screen and scrolls inside its own card.
- **The board always fits**: `useFitToScreen` in `BoardFrame` measures the whole board column (names,
  clocks, board, coordinates, hint line) and narrows it until it ends inside the page area. The board is
  square, so 1 px narrower = 1 px shorter. It only shrinks while a page is shown (no resize loop); a
  window resize starts again. It applies to a board size you chose too (slider or corner handle): that
  size is used only as far as it fits. Phones keep the full-width board and normal scrolling.
- Checked at 1920×932, 1440×900 and 1366×768, with the sidebar and the top bar, on My games, the review,
  analysis board, openings, Play (setup, during a game, game over), puzzles and the position editor; and
  with a saved 1000 px board. The automatic test now fails if the window or a board page's area scrolls.
