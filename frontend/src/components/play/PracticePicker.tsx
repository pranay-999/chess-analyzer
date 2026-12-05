// The practice choices on the Play page: start from any position, from one of your mistakes,
// or from an endgame drill. Picking one calls onPick; the Play page starts the game.

import { useEffect, useState } from 'react'
import { api, type Color, type PuzzleView } from '../../api'
import { CLASSIFICATION } from '../../chess'
import { DRILLS, sideToMoveOf, type PracticePick } from '../../practice'
import { savedChessUsername } from '../../prefs'
import ClassIcon from '../ClassIcon'

export type PracticeMode = 'position' | 'mistakes' | 'endgames'

export default function PracticePicker({ mode, initialFen, initialSide, onPick }: {
  mode: PracticeMode
  initialFen: string
  initialSide?: Color   // e.g. your side in the game you came from (the review's 🤖 button)
  onPick: (pick: PracticePick) => void
}) {
  if (mode === 'position') return <FromPosition initialFen={initialFen} initialSide={initialSide} onPick={onPick} />
  if (mode === 'mistakes') return <Mistakes onPick={onPick} />
  return <Drills onPick={onPick} />
}

/** Paste a FEN (or arrive with ?fen=… from the analysis board / review page). */
function FromPosition({ initialFen, initialSide, onPick }: {
  initialFen: string
  initialSide?: Color
  onPick: (pick: PracticePick) => void
}) {
  const [fen, setFen] = useState(initialFen)
  // Which side you take. Continuing a game where your opponent resigned, it's YOUR side, not the one to
  // move: then the bot (playing the side that resigned) moves first.
  const [side, setSide] = useState<Color | 'TO_MOVE'>(initialSide ?? 'TO_MOVE')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function play() {
    setChecking(true)
    setError(null)
    try {
      const text = fen.trim()
      const moves = await api.legalMoves(text)   // the server checks the position (bad FEN → a readable error)
      if (moves.length === 0) throw new Error('The game is already over in this position (checkmate or stalemate).')
      onPick({ fen: text, label: 'Practice from a position', you: side === 'TO_MOVE' ? sideToMoveOf(text) : side })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="practice-pane">
      <span className="muted small">
        Paste a FEN, or use <strong>🤖 Play vs bot from here</strong> on the analysis board or in a game review.
        Pick the side you want; if it isn't that side's turn, the bot moves first.
      </span>
      <textarea className="fen-input" rows={2} value={fen} onChange={(e) => setFen(e.target.value)}
                placeholder="e.g. r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3" spellCheck={false} />
      <div className="setup-row">
        <span className="muted small">You play</span>
        <div className="segmented">
          {([['TO_MOVE', 'Side to move'], ['WHITE', 'White'], ['BLACK', 'Black']] as const).map(([c, label]) => (
            <button key={c} className={`seg ${side === c ? 'active' : ''}`} onClick={() => setSide(c)}>{label}</button>
          ))}
        </div>
      </div>
      {error && <span className="error small">{error}</span>}
      <button className="btn primary" onClick={() => void play()} disabled={!fen.trim() || checking}>
        Play this position{fen.trim() ? ` as ${(side === 'TO_MOVE' ? sideToMoveOf(fen.trim()) : side) === 'WHITE' ? 'White' : 'Black'}` : ''}
      </button>
    </div>
  )
}

/** The positions before your mistakes (from analysed games), to play them out properly this time. */
function Mistakes({ onPick }: { onPick: (pick: PracticePick) => void }) {
  const [mistakes, setMistakes] = useState<PuzzleView[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.recentMistakes(savedChessUsername()).then(setMistakes).catch((e: Error) => setError(e.message))
  }, [])

  if (error) return <p className="error small">{error}</p>
  if (!mistakes) return <p className="muted small">Loading your mistakes…</p>
  if (mistakes.length === 0) {
    return <p className="muted small">No mistakes yet: they come from your games once Stockfish has reviewed them.</p>
  }
  return (
    <div className="practice-pane">
      <span className="muted small">The position just before a mistake. Find the better move and play it out.</span>
      <div className="practice-list">
        {mistakes.map((m) => {
          const [, , , , , full] = m.fen.split(' ')
          const number = `${full}${m.sideToMove === 'WHITE' ? '.' : '...'}`
          const opponent = m.sideToMove === 'WHITE' ? m.black : m.white
          return (
            <button key={m.id} className="practice-item" onClick={() => onPick({
              fen: m.fen, label: `Your ${CLASSIFICATION[m.classification].label.toLowerCase()} vs ${opponent}`,
              note: `In the game you played ${number} ${m.playedSan}. Can you do better?`,
            })}>
              <ClassIcon kind={m.classification} size={18} />
              <span className="practice-main">
                <strong>{number} {m.playedSan}</strong>
                <span className="muted small">vs {opponent} · {new Date(m.playedAt).toLocaleDateString()}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Classic endgames, easiest first. */
function Drills({ onPick }: { onPick: (pick: PracticePick) => void }) {
  return (
    <div className="practice-pane">
      <span className="muted small">Win it (or hold the draw) against the bot you chose. A strong bot defends best.</span>
      <div className="practice-list">
        {DRILLS.map((d) => (
          <button key={d.title} className="practice-item" onClick={() => onPick({ ...d, note: d.hint })}>
            <span className="practice-goal">{d.goal === 'win' ? '🏆' : '🤝'}</span>
            <span className="practice-main">
              <strong>{d.title}</strong>
              <span className="muted small">{d.goal === 'win' ? 'Win' : 'Draw'} · {'★'.repeat(d.difficulty)}{'☆'.repeat(3 - d.difficulty)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
