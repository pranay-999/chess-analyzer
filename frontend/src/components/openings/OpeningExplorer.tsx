// Explore openings: search by name, or click your way through the tree of book moves.
// The board follows a "path" of moves from the start; you can also drag any legal move
// to see whether it's still theory.

import { useEffect, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { Link } from 'react-router'
import { api, type Color, type LegalMove, type OpeningLine, type OpeningPosition } from '../../api'
import { useAuth } from '../../auth'
import { useBoardInput } from '../../boardInput'
import { numberedMoves } from '../../chess'
import { useTheme } from '../../theme'
import BoardFrame from '../BoardFrame'
import EngineLines from '../EngineLines'
import NavButtons from '../NavButtons'
import MoveStatsPanel from './MoveStatsPanel'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** One step of the path on the board. */
export interface PathMove {
  san: string
  uci: string
  fenAfter: string
}

/** Arrow colours for the book moves: the main one strongest. */
const ARROWS = ['rgba(46, 157, 79, 0.9)', 'rgba(46, 157, 79, 0.55)', 'rgba(46, 157, 79, 0.35)']

export default function OpeningExplorer({ initialPath, onPractise, onSaved }: {
  initialPath: PathMove[]
  onPractise?: (san: string[], color: Color, name: string | null) => void // absent = no practice buttons
  onSaved?: () => void // a line was added to the repertoire (so the page reloads its list)
}) {
  const { boardColors, lastMoveColor, showArrows } = useTheme()
  const { user } = useAuth()
  const [path, setPath] = useState<PathMove[]>(initialPath)
  const [index, setIndex] = useState(initialPath.length) // how many moves of the path are on the board
  const [flipped, setFlipped] = useState(false)
  const [info, setInfo] = useState<OpeningPosition | null>(null)
  const [legal, setLegal] = useState<{ fen: string; moves: LegalMove[] } | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<OpeningLine[]>([])
  const [message, setMessage] = useState<string | null>(null)

  const fen = index === 0 ? START_FEN : path[index - 1].fenAfter
  const san = path.slice(0, index).map((m) => m.san)

  // The opening name and the book moves for the position on the board.
  useEffect(() => {
    let cancelled = false
    api.openingPosition(fen).then((p) => !cancelled && setInfo(p)).catch(() => {})
    api.legalMoves(fen).then((m) => !cancelled && setLegal({ fen, moves: m })).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [fen])

  // Search as you type (after a short pause, so we don't ask the server on every key).
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    let cancelled = false
    const timer = setTimeout(() => {
      api.searchOpenings(q, 25).then((r) => !cancelled && setResults(r)).catch(() => {})
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  /** Adds a move after the current one (dropping any moves that came after it). */
  function play(move: PathMove) {
    playAll([move])
  }

  function playAll(moves: PathMove[]) {
    setPath([...path.slice(0, index), ...moves])
    setIndex(index + moves.length)
    setMessage(null)
  }

  /** A clicked engine line: the server plays it from here and sends back every position. */
  async function playLine(uci: string[]) {
    const steps = await api.playMoves(fen, uci)
    playAll(steps.map((m) => ({ san: m.san, uci: m.uci, fenAfter: m.fenAfter })))
  }

  async function openLine(line: OpeningLine) {
    const replay = await api.replayOpening(line.san)
    setPath(replay.moves.map((m) => ({ san: m.san, uci: m.uci, fenAfter: m.fenAfter })))
    setIndex(replay.moves.length)
    setQuery('')
    setResults([])
    setMessage(null)
  }

  async function save(color: Color) {
    try {
      const line = await api.addToRepertoire(san, color)
      setMessage(`Saved to your repertoire as ${color === 'WHITE' ? 'White' : 'Black'}: ${line.name ?? san.join(' ')}`)
      onSaved?.()
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  const input = useBoardInput({
    fen,
    legal: legal && legal.fen === fen ? legal.moves : null,
    enabled: true,
    onMove: (m) => play({ san: m.san, uci: m.uci, fenAfter: m.fenAfter }),
  })

  const continuations = info && info.fen.split(' ')[0] === fen.split(' ')[0] ? info.continuations : []
  const arrows = showArrows
    ? continuations.slice(0, 3).map((c, i) => ({ startSquare: c.uci.slice(0, 2), endSquare: c.uci.slice(2, 4), color: ARROWS[i] }))
    : []
  const last = index > 0 ? path[index - 1].uci : null
  const squareStyles: Record<string, CSSProperties> = last
    ? { [last.slice(0, 2)]: { background: lastMoveColor }, [last.slice(2, 4)]: { background: lastMoveColor } }
    : {}

  return (
    <div className="game-layout">
      <div className="board-column">
        <div className="opening-name">
          <strong>{info?.name ?? 'Starting position'}</strong>
          {info?.eco && <span className="tag plain">{info.eco}</span>}
          {info && !info.inBook && <span className="tag out-of-book">Out of book</span>}
        </div>
        <BoardFrame flipped={flipped}>
          <div className="board">
            <Chessboard options={{
              id: 'opening-board',
              showNotation: false,
              position: fen,
              boardOrientation: flipped ? 'black' : 'white',
              canDragPiece: input.canDragPiece,
              onPieceDrag: input.onPieceDrag,           // dots on the legal squares while dragging
              onPieceDragCancel: input.onPieceDragCancel,
              onPieceDrop: input.onPieceDrop,
              onSquareClick: input.onSquareClick,
              onSquareMouseDown: input.onSquareMouseDown,
              onSquareMouseUp: input.onSquareMouseUp,
              arrows,
              squareStyles: { ...squareStyles, ...input.inputStyles },
              animationDurationInMs: 150,
              ...boardColors,
            }} />
          </div>
        </BoardFrame>
        <p className="hint muted small">
          {showArrows ? 'Green arrows = the book moves here (darkest = most played). ' : ''}Drag any move to try your own.
        </p>
        <MoveStatsPanel fen={fen} legal={legal && legal.fen === fen ? legal.moves : null} onPlay={play} />
      </div>

      <aside className="side-column">
        <div className="game-panel">
          <div className="panel-body">
            <EngineLines fen={fen} onPlay={(uci) => void playLine(uci)} />

            <label className="opening-search">
              <span className="muted small">Find an opening by name or ECO code</span>
              <input id="opening-search" type="search" value={query} placeholder="e.g. Sicilian Najdorf, Italian, B90"
                     onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim().length < 2) setResults([]) }} />
            </label>
            {results.length > 0 && (
              <ul className="opening-results">
                {results.map((l) => (
                  <li key={l.id}>
                    <button className="link-btn" onClick={() => void openLine(l)}>
                      <strong>{l.name}</strong> <span className="muted small">{l.eco}</span>
                      <span className="muted small moves-preview">{numberedMoves(l.san)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="opening-moves">
              <span className="muted small">Moves</span>
              <div>{path.length === 0 ? <span className="muted small">Pick a book move below or search above.</span>
                : path.map((m, i) => (
                  <button key={i} className={`move-chip ${i < index ? '' : 'faded'} ${i === index - 1 ? 'active' : ''}`}
                          onClick={() => setIndex(i + 1)}>
                    {i % 2 === 0 && <span className="muted">{i / 2 + 1}.</span>}{m.san}
                  </button>
                ))}</div>
            </div>

            <div>
              <span className="muted small">Book moves from here</span>
              {continuations.length === 0 ? (
                <p className="muted small">{info?.inBook === false ? 'This position is not in the opening list.' : 'The named lines end here.'}</p>
              ) : (
                <ul className="continuations">
                  {continuations.slice(0, 12).map((c) => (
                    <li key={c.uci}>
                      <button className="continuation" onClick={() => play({ san: c.san, uci: c.uci, fenAfter: c.fenAfter })}>
                        <strong className="cont-move">{c.san}</strong>
                        <span className="cont-name">{c.name}</span>
                        <span className="muted small">{c.lines} {c.lines === 1 ? 'line' : 'lines'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {index > 0 && (
              <div className="opening-actions">
                <span className="muted small">Learn this line ({index} {index === 1 ? 'move' : 'moves'})</span>
                {onPractise && (
                  <div className="row-buttons">
                    <button className="btn primary" onClick={() => onPractise(san, 'WHITE', info?.name ?? null)}>Practise as White</button>
                    <button className="btn primary" onClick={() => onPractise(san, 'BLACK', info?.name ?? null)}>Practise as Black</button>
                  </div>
                )}
                {user ? (
                  <div className="row-buttons">
                    <button className="btn" onClick={() => void save('WHITE')}>+ Repertoire (White)</button>
                    <button className="btn" onClick={() => void save('BLACK')}>+ Repertoire (Black)</button>
                  </div>
                ) : (
                  <span className="muted small"><Link to="/login?next=/openings">Log in</Link> to save lines to your repertoire.</span>
                )}
                {message && <span className="small">{message}</span>}
              </div>
            )}
          </div>
          <NavButtons onFirst={() => setIndex(0)} onPrev={() => setIndex(Math.max(0, index - 1))}
                      onNext={() => setIndex(Math.min(path.length, index + 1))} onLast={() => setIndex(path.length)}
                      extra={<button className="nav-btn" onClick={() => setFlipped((f) => !f)} title="Flip board" aria-label="Flip board">⇅</button>} />
        </div>
      </aside>
    </div>
  )
}
