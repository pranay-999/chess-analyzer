// The round label icon (!!, !, ★, ✓, ?!, ?, ✗, ??, book) used in the move list,
// on the board and in the explanation bubble, so a label looks the same everywhere.

import type { Classification } from '../api'
import { CLASSIFICATION } from '../chess'

export default function ClassIcon({ kind, size = 18 }: { kind: Classification; size?: number }) {
  const meta = CLASSIFICATION[kind]
  return (
    <span className={`class-icon ${kind === 'BOOK' ? 'book' : ''}`} title={meta.label}
          style={{ background: meta.color, width: size, height: size, fontSize: size * 0.56 }}>
      {meta.symbol || '✓'}
    </span>
  )
}
