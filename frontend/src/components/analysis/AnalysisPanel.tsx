// The Analysis board's side panel, laid out like a classic analysis screen:
//   tabs   Analysis (engine lines, opening, the moves) · Games (search) · Explore (book moves + database)
//   then   ⏮ ‹ › ⏭   and   New · Save · Review · ⋯
// The board and its state live in OpeningExplorer; this component only shows them.

import { useEffect, useRef, useState } from 'react'
import type { EngineLine, LegalMove, OpeningContinuation, OpeningPosition } from '../../api'
import EngineLines from '../EngineLines'
import MoveList from '../MoveList'
import NavButtons from '../NavButtons'
import MoveStatsPanel from '../openings/MoveStatsPanel'
import type { PathMove } from '../openings/OpeningExplorer'
import GameSearchPanel from './GameSearchPanel'

type Tab = 'analysis' | 'games' | 'explore'

/** An entry in the ⋯ menu; it gets the board as it is now (position, start, moves played). */
export interface MoreAction {
  label: string
  onClick: (board: { fen: string; startFen: string; path: PathMove[] }) => void
}

export default function AnalysisPanel(props: {
  fen: string
  startFen: string
  path: PathMove[]
  index: number
  info: OpeningPosition | null
  continuations: OpeningContinuation[]
  legal: LegalMove[] | null
  onSelect: (index: number) => void
  onPlay: (move: PathMove) => void
  onPlayLine: (uci: string[]) => void
  onBest: (fen: string, line: EngineLine | null) => void
  onFlip: () => void
  onNew: () => void
  onSave: () => void
  onReview: () => void
  more: MoreAction[]
}) {
  const { fen, startFen, path, index, info, continuations } = props
  const [tab, setTab] = useState<Tab>('analysis')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close the ⋯ menu when clicking anywhere else.
  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const moves = path.map((m, i) => ({ ply: i + 1, san: m.san, uci: m.uci, fenAfter: m.fenAfter }))
  const opening = index === 0 ? (startFen.split(' ')[0] === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' ? 'Starting position' : 'Set-up position')
    : info?.name ?? 'Out of the opening list'

  const tabs: [Tab, string, string][] = [['analysis', '🔍', 'Analysis'], ['games', '🗂️', 'Games'], ['explore', '🧭', 'Explore']]

  return (
    <div className="game-panel analysis-panel">
      <div className="panel-header"><span aria-hidden="true">🔍</span> Analysis</div>
      <div className="panel-tabs icon-tabs" role="tablist">
        {tabs.map(([key, icon, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={`panel-tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            <span className="tab-icon" aria-hidden="true">{icon}</span>{label}
          </button>
        ))}
      </div>

      {tab === 'analysis' && (
        <div className="tab-body">
          <EngineLines fen={fen} compact onPlay={props.onPlayLine} onBest={props.onBest} />
          <div className="opening-row">
            <span>{opening}{index > 0 && info?.eco ? <span className="muted"> · {info.eco}</span> : null}</span>
            <button className="link-btn" onClick={() => setTab('explore')} title="Book moves and the games database">📖</button>
          </div>
          <div className="players-row"><strong>White</strong> – <strong>Black</strong> <span className="muted">*</span></div>
          {moves.length === 0
            ? <p className="muted small">Make a move on the board, or click a move in an engine line.</p>
            : <MoveList moves={moves} evals={new Map()} currentPly={index} onSelect={props.onSelect}
                        startsWithBlack={startFen.split(' ')[1] === 'b'} />}
        </div>
      )}

      {tab === 'games' && <GameSearchPanel embedded />}

      {tab === 'explore' && (
        <div className="tab-body">
          <span className="muted small">Book moves from here</span>
          {continuations.length === 0 ? <p className="muted small">No named opening lines continue from this position.</p> : (
            <ul className="continuations">
              {continuations.slice(0, 8).map((c) => (
                <li key={c.uci}>
                  <button className="continuation" onClick={() => props.onPlay({ san: c.san, uci: c.uci, fenAfter: c.fenAfter })}>
                    <strong className="cont-move">{c.san}</strong>
                    <span className="cont-name">{c.name}</span>
                    <span className="muted small">{c.lines} {c.lines === 1 ? 'line' : 'lines'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <MoveStatsPanel fen={fen} legal={props.legal} onPlay={props.onPlay} />
        </div>
      )}

      <NavButtons onFirst={() => props.onSelect(0)} onPrev={() => props.onSelect(Math.max(0, index - 1))}
                  onNext={() => props.onSelect(Math.min(path.length, index + 1))} onLast={() => props.onSelect(path.length)} />
      <div className="panel-footer">
        <button className="footer-btn" onClick={props.onNew}><span aria-hidden="true">＋</span> New</button>
        <button className="footer-btn" onClick={props.onSave}><span aria-hidden="true">💾</span> Save</button>
        <button className="footer-btn" onClick={props.onReview} disabled={path.length === 0}
                title="Save these moves as a game and run a full Stockfish review"><span aria-hidden="true">⭐</span> Review</button>
        <div className="more" ref={menuRef}>
          <button className="footer-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="More">⋯</button>
          {menuOpen && (
            <div className="more-menu" role="menu">
              <button role="menuitem" onClick={() => { setMenuOpen(false); props.onFlip() }}>⇅ Flip board</button>
              {props.more.map((a) => (
                <button key={a.label} role="menuitem"
                        onClick={() => { setMenuOpen(false); a.onClick({ fen, startFen, path: path.slice(0, index) }) }}>{a.label}</button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
