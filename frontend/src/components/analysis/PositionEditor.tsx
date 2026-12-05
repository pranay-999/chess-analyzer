// "Set Up Position": build any position by hand, then analyse it.
// Pick a piece in the palette and click squares to place it (clicking the same piece again removes it),
// or drag pieces around; dragging one off the board removes it. The FEN updates as you go, and you can
// also paste one. The server checks the position (one king each…) before the analysis opens.

import { useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { api } from '../../api'
import { useTheme } from '../../theme'
import BoardFrame from '../BoardFrame'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const PIECES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP']
const GLYPH: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' }
const FILES = 'abcdefgh'

type Placement = Record<string, string>   // "e1" -> "wK"

/** The piece part of a FEN ("rnbqkbnr/pppppppp/8/…") -> { a8: "bR", … }. */
function parsePlacement(fenBoard: string): Placement | null {
  const rows = fenBoard.split('/')
  if (rows.length !== 8) return null
  const placement: Placement = {}
  for (let r = 0; r < 8; r++) {
    let file = 0
    for (const c of rows[r]) {
      if (/\d/.test(c)) file += Number(c)
      else if (/[kqrbnp]/i.test(c) && file < 8) {
        placement[FILES[file] + (8 - r)] = (c === c.toUpperCase() ? 'w' : 'b') + c.toUpperCase()
        file++
      } else return null
    }
    if (file !== 8) return null
  }
  return placement
}

function toFen(placement: Placement, side: 'w' | 'b', castling: string): string {
  const rows: string[] = []
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''
    let empty = 0
    for (const f of FILES) {
      const p = placement[f + rank]
      if (!p) { empty++; continue }
      if (empty) { row += empty; empty = 0 }
      row += p[0] === 'w' ? p[1] : p[1].toLowerCase()
    }
    rows.push(row + (empty || ''))
  }
  return `${rows.join('/')} ${side} ${castling || '-'} - 0 1`
}

export default function PositionEditor({ onAnalyse, onCancel }: {
  onAnalyse: (fen: string) => void
  onCancel: () => void
}) {
  const { boardColors } = useTheme()
  const [placement, setPlacement] = useState<Placement>(() => parsePlacement(START.split(' ')[0])!)
  const [side, setSide] = useState<'w' | 'b'>('w')
  const [castling, setCastling] = useState({ K: true, Q: true, k: true, q: true })
  const [tool, setTool] = useState<string>('wQ')           // a piece code, or "erase"
  const [flipped, setFlipped] = useState(false)
  const [fenText, setFenText] = useState<string | null>(null) // while you type in the FEN box
  const [error, setError] = useState<string | null>(null)

  // A castling right only counts while the king and that rook are still on their starting squares.
  const possible = {
    K: placement.e1 === 'wK' && placement.h1 === 'wR',
    Q: placement.e1 === 'wK' && placement.a1 === 'wR',
    k: placement.e8 === 'bK' && placement.h8 === 'bR',
    q: placement.e8 === 'bK' && placement.a8 === 'bR',
  }
  const castlingText = (['K', 'Q', 'k', 'q'] as const).filter((c) => castling[c] && possible[c]).join('')
  const fen = toFen(placement, side, castlingText)
  const position = Object.fromEntries(Object.entries(placement).map(([sq, p]) => [sq, { pieceType: p }]))

  function change(next: Placement) {
    setPlacement(next)
    setError(null)
  }

  function clickSquare(square: string) {
    const next = { ...placement }
    if (tool === 'erase' || next[square] === tool) delete next[square]
    else next[square] = tool
    change(next)
  }

  function drop(from: string, to: string | null): boolean {
    const next = { ...placement }
    const piece = next[from]
    delete next[from]
    if (to && piece) next[to] = piece   // dropped off the board = removed
    change(next)
    return true
  }

  /** Applies a FEN. {@code quiet}: while you're still typing, a half-written FEN is no error yet. */
  function loadFen(text: string, quiet = false) {
    const parts = text.trim().split(/\s+/)
    const parsed = parsePlacement(parts[0] ?? '')
    if (!parsed) { if (!quiet) setError('That FEN has a broken piece section.'); return }
    change(parsed)
    setSide(parts[1] === 'b' ? 'b' : 'w')
    const c = parts[2] ?? '-'
    setCastling({ K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') })
  }

  async function analyse() {
    setError(null)
    try {
      await api.legalMoves(fen)   // the server checks the position; a broken one comes back as an error
      onAnalyse(fen)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="game-layout">
      <div className="board-column">
        <div className="opening-name"><strong>Set up a position</strong></div>
        <BoardFrame flipped={flipped}>
          <div className="board">
            <Chessboard options={{
              id: 'editor-board',
              showNotation: false,
              position,
              boardOrientation: flipped ? 'black' : 'white',
              allowDragOffBoard: true,
              onPieceDrop: ({ sourceSquare, targetSquare }) => drop(sourceSquare, targetSquare),
              onSquareClick: ({ square }) => clickSquare(square),
              animationDurationInMs: 0,
              ...boardColors,
            }} />
          </div>
        </BoardFrame>
      </div>

      <aside className="side-column">
        <div className="game-panel">
          <div className="panel-body">
            <span className="muted small">Pick a piece, then click squares (click again to remove). Drag pieces to move them, off the board to delete.</span>
            <div className="palette" role="group" aria-label="Pieces">
              {PIECES.map((p) => (
                <button key={p} className={`palette-piece ${p[0] === 'w' ? 'white' : 'black'} ${tool === p ? 'active' : ''}`}
                        onClick={() => setTool(p)} aria-label={`${p[0] === 'w' ? 'White' : 'Black'} ${p[1]}`} aria-pressed={tool === p}>
                  {GLYPH[p[1]]}
                </button>
              ))}
              <button className={`palette-piece erase ${tool === 'erase' ? 'active' : ''}`} onClick={() => setTool('erase')}
                      aria-label="Eraser" aria-pressed={tool === 'erase'}>🗑</button>
            </div>

            <div className="row-buttons">
              <button className="btn" onClick={() => { loadFen(START) }}>Starting position</button>
              <button className="btn" onClick={() => change({})}>Clear board</button>
              <button className="btn" onClick={() => setFlipped((f) => !f)}>⇅ Flip</button>
            </div>

            <div className="segmented" role="group" aria-label="Side to move">
              <button className={`seg ${side === 'w' ? 'active' : ''}`} onClick={() => setSide('w')}>White to move</button>
              <button className={`seg ${side === 'b' ? 'active' : ''}`} onClick={() => setSide('b')}>Black to move</button>
            </div>

            <div className="castling" role="group" aria-label="Castling rights">
              <span className="muted small">Castling</span>
              {([['K', 'White O-O'], ['Q', 'White O-O-O'], ['k', 'Black O-O'], ['q', 'Black O-O-O']] as const).map(([c, label]) => (
                <label key={c} className="small fit-toggle" title={possible[c] ? '' : 'The king or rook is not on its starting square'}>
                  <input type="checkbox" checked={castling[c] && possible[c]} disabled={!possible[c]}
                         onChange={(e) => setCastling({ ...castling, [c]: e.target.checked })} />
                  {label}
                </label>
              ))}
            </div>

            <label className="opening-search">
              <span className="muted small">FEN (edit or paste one)</span>
              <input id="editor-fen" value={fenText ?? fen} spellCheck={false}
                     onChange={(e) => { setFenText(e.target.value); loadFen(e.target.value, true) }}   // applies as soon as it's valid
                     onBlur={() => { if (fenText !== null) { loadFen(fenText); setFenText(null) } }}
                     onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
            </label>

            {error && <p className="error small">{error}</p>}
            <div className="row-buttons">
              <button className="btn primary" onClick={() => void analyse()}>Analyse this position</button>
              <button className="btn" onClick={onCancel}>Back</button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
