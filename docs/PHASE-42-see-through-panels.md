# Phase 42: see-through panels

Cards and panels (the review panel, the Play setup, the game list, the openings panel…) are no longer
solid blocks: like the sidebar, they let the page show through, softly blurred, in every theme.

- The panel itself is transparent; a `::before` layer behind its content carries the tint
  (`--panel` at 52%) and the blur. A `backdrop-filter` on the panel itself would make its
  `position: fixed` children (the move buttons pinned to the bottom of a phone screen) position
  themselves inside the panel instead of on the screen.
- Buttons, rows and inputs inside panels use a lighter tint of `--panel-2` instead of a solid fill.
- Menus that open on top of things (⚙ Settings, the sidebar's sub-menus, ⋯) stay mostly solid (88%),
  so they're easy to read over a busy board.
