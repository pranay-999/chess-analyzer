# Phase 22: Game Review look (felt background, coach bubble, label icons)

Frontend only. The look follows the big chess sites' review screens, with our **own** name, logo
and coach (a ♞ tile): another site's logo, name and mascot are its trademarks, and this app is public.

| Piece | File | What it does |
|---|---|---|
| **Green felt page** | `index.css` (`[data-theme="club"]`, `--page-bg`) | Two CSS gradients make the felt: a radial green glow plus a faint diagonal weave (`repeating-linear-gradient`). Panels are dark charcoal; text and label colours are brighter. |
| **Sidebar** | `App.tsx`, `index.css` | On screens ≥ 1200px the header turns into a left sidebar with icons, **only with CSS** (`position: fixed`, `flex-direction: column`). Smaller screens keep the top bar. |
| **Round label icons** | `components/ClassIcon.tsx` | One component for !!, !, ★, ✓, ?!, ?, ✗, ??, 📖, used in the move list, the bubble and on the board. Notable moves are also **coloured** in the move list. |
| **Coach bubble** | `pages/GamePage.tsx` → `MoveInsight` | "**Nb4** is a blunder", the reason and the better move, in a white speech bubble. Buttons: **★ Best move** (plays the engine's move on the board as your own line), **↻ Retry**, **Next →**. |
| **Label-coloured squares** | `GamePage.tsx` | The last move's squares take its label's colour (teal for brilliant, red for a blunder…). |
| **Coordinates outside the board** | `components/BoardFrame.tsx` | `showNotation: false` on the board, and a CSS grid with the ranks on the left and the files below. |
| **"Game Review" header** | `GamePage.tsx` | Above the Moves / Report / Info tabs. |

**CSS lesson: `:where()`.** The default label colours sit in `:where(:root) { … }`. `:where()` gives a
selector **zero specificity**, so any theme block (`[data-theme="club"]`) can override them,
wherever it is in the file.
