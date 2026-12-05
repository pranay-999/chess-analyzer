// The engine panel of an analysis board: Stockfish's 3 best lines for the side to move, each with
// its evaluation and the moves it expects. Click a move in a line to play the line up to there.

import { useEffect, useState } from 'react'
import { api, type EngineLine } from '../api'
import { formatScore, scoreClass } from '../chess'
import { useTheme } from '../theme'

const DEPTH = 16

function loadOn(): boolean {
  try {
    return localStorage.getItem('engine.lines') !== 'off'
  } catch {
    return true
  }
}

export default function EngineLines({ fen, onPlay, onBest, compact = false }: {
  fen: string
  compact?: boolean // one row per line, cut off at the edge, with ▾ to see all of it
  onPlay: (uci: string[]) => void // the line's moves up to (and including) the clicked one
  onBest?: (fen: string, best: EngineLine | null) => void // the top line, e.g. for an evaluation bar
}) {
  const [on, setOn] = useState(loadOn)
  const { showArrows, setShowArrows } = useTheme()
  const [result, setResult] = useState<{ fen: string; lines: EngineLine[] } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [open, setOpen] = useState<{ fen: string; rows: number[] }>({ fen: '', rows: [] })   // expanded rows (per position)
  const expanded = (i: number) => open.fen === fen && open.rows.includes(i)
  const toggleRow = (i: number) => setOpen({ fen, rows: expanded(i) ? open.rows.filter((r) => r !== i) : [...(open.fen === fen ? open.rows : []), i] })

  useEffect(() => {
    if (!on) return
    let cancelled = false
    // Wait a moment first: stepping quickly through moves shouldn't start a search for every position.
    const timer = setTimeout(() => {
      api.engineLines(fen, DEPTH, 3)
        .then((lines) => { if (!cancelled) { setResult({ fen, lines }); setFailed(null); onBest?.(fen, lines[0] ?? null) } })
        .catch((e: Error) => !cancelled && setFailed(e.message))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [fen, on]) // eslint-disable-line react-hooks/exhaustive-deps -- onBest is a callback, not a reason to search again

  function toggle() {
    const next = !on
    setOn(next)
    try {
      localStorage.setItem('engine.lines', next ? 'on' : 'off')
    } catch {
      // not remembered, that's fine
    }
  }

  const lines = result?.fen === fen ? result.lines : null
  const [, side, , , , full] = fen.split(' ')
  const startNumber = Number(full) || 1
  const whiteToMove = side === 'w'

  return (
    <section className={`engine-lines ${compact ? 'compact' : ''}`} aria-label="Engine lines">
      <div className="engine-head">
        <label className="switch">
          <input type="checkbox" checked={on} onChange={toggle} />
          <span>Engine</span>
        </label>
        <label className="switch" title="Arrows on the board for the engine's best move and the book moves">
          <input type="checkbox" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} />
          <span>Arrows</span>
        </label>
        <span className="muted small engine-depth">{on ? `Stockfish · depth ${DEPTH}` : 'off'}</span>
      </div>
      {on && (failed ? <p className="muted small">{failed}</p>
        : !lines ? <p className="muted small engine-wait"><span className="spinner inline" /> Thinking…</p>
          : lines.length === 0 ? <p className="muted small">No legal moves: the game is over here.</p>
            : lines.map((line, i) => (
              <div key={i} className={`engine-line-row ${expanded(i) ? 'expanded' : ''}`}>
                <span className={scoreClass(line.cp, line.mate)}>{formatScore(line.cp, line.mate)}</span>
                <span className="pv">
                  {line.san.map((san, j) => {
                    const white = whiteToMove ? j % 2 === 0 : j % 2 === 1
                    const number = startNumber + Math.floor((j + (whiteToMove ? 0 : 1)) / 2)
                    const label = white ? `${number}. ` : j === 0 ? `${number}… ` : ''
                    return (
                      <button key={j} className="pv-move" onClick={() => onPlay(line.uci.slice(0, j + 1))}>
                        {label && <span className="muted">{label}</span>}{san}
                      </button>
                    )
                  })}
                </span>
                {compact && (
                  <button className="pv-toggle" onClick={() => toggleRow(i)} aria-label={expanded(i) ? 'Show less' : 'Show the whole line'}
                          aria-expanded={expanded(i)}>{expanded(i) ? '▴' : '▾'}</button>
                )}
              </div>
            )))}
    </section>
  )
}
