import { useEffect, useRef } from 'react'
import type { MoveEval, MoveView } from '../api'
import { CLASSIFICATION } from '../chess'
import ClassIcon from './ClassIcon'

const QUIET = ['GOOD', 'BOOK']

/** 3400 -> "3.4s", 74000 -> "1:14". */
function secs(ms: number): string {
  const s = ms / 1000
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
}

const WHITE_PIECES: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' }
const BLACK_PIECES: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' }

/** "Nf3" → "♘f3", "e8=Q" → "e8=♕": piece letters become little piece icons ("figurine" notation). */
function figurine(san: string, white: boolean): string {
  const icons = white ? WHITE_PIECES : BLACK_PIECES
  return san.replace(/^[KQRBN]|=[QRBN]/g, (m) => (m[0] === '=' ? '=' + icons[m[1]] : icons[m]))
}

/**
 * The move table: "1. e4 e5 / 2. ♘f3 ♞c6 …". Analysed moves that matter get a round label icon
 * and their colour. `title` (e.g. the opening name) sits above it.
 */
export default function MoveList({ moves, evals, currentPly, onSelect, title, startsWithBlack = false }: {
  moves: MoveView[]
  evals: Map<number, MoveEval>
  currentPly: number
  onSelect: (ply: number) => void
  title?: string | null
  startsWithBlack?: boolean // a pasted FEN with black to move: the first row has only a black move
}) {
  const activeRef = useRef<HTMLButtonElement>(null)

  // Keep the current move visible inside the scrolling list.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentPly])

  // Group plies into rows of [white move, black move] (null = an empty cell).
  const cells: (MoveView | null)[] = startsWithBlack ? [null, ...moves] : moves
  const rows: (MoveView | null)[][] = []
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2))

  // Time per move (when the PGN had clock data): bars scaled to the slowest move of the game.
  const longest = Math.max(0, ...moves.map((m) => m.timeMs ?? 0))
  const showTimes = longest > 0

  return (
    <div className="move-table">
      {title && <div className="move-table-title">{title}</div>}
      <div className="move-list">
        {rows.map((pair, i) => (
          <div className={`move-row ${showTimes ? 'timed' : ''}`} key={i}>
            <span className="move-num">{i + 1}.</span>
            {pair.map((m, col) => {
              if (!m) return <span key="empty" className="move empty">…</span>
              const verdict = evals.get(m.ply)?.classification
              const meta = verdict ? CLASSIFICATION[verdict] : null
              const active = m.ply === currentPly
              return (
                <button key={m.ply} ref={active ? activeRef : undefined}
                        className={`move ${active ? 'active' : ''}`} onClick={() => onSelect(m.ply)}>
                  {/* Notable moves get their round icon and a coloured move (plain Good/Book moves stay quiet). */}
                  {verdict && !QUIET.includes(verdict) && <ClassIcon kind={verdict} size={16} />}
                  <span style={verdict && !QUIET.includes(verdict) && !active ? { color: meta!.color } : undefined}>
                    {figurine(m.san, col === 0)}
                  </span>
                </button>
              )
            })}
            {showTimes && (
              <span className="move-times" aria-label="Time spent">
                {pair.map((m, col) => m && m.timeMs != null && (
                  <span key={col} className={`time-bar ${col === 0 ? 'w' : 'b'}`}>
                    <span className="bar" style={{ width: `${Math.max(2, (m.timeMs / longest) * 30)}px` }} />
                    <span className="secs">{secs(m.timeMs)}</span>
                  </span>
                ))}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
