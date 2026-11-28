// Puts the coordinates OUTSIDE the board: ranks down the left side, files along the
// bottom (the board itself is drawn with showNotation: false).

import type { ReactNode } from 'react'

export default function BoardFrame({ flipped, children }: { flipped: boolean; children: ReactNode }) {
  const ranks = flipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1']
  const files = flipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  return (
    <div className="board-frame">
      <div className="coords-ranks" aria-hidden="true">{ranks.map((r) => <span key={r}>{r}</span>)}</div>
      {children}
      <span />
      <div className="coords-files" aria-hidden="true">{files.map((f) => <span key={f}>{f}</span>)}</div>
    </div>
  )
}
