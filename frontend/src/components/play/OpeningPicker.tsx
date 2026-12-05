// Play → Learn an opening: choose an opening (popular ones, or search for any line), and your side.
// The bot then plays that opening and its variations against you (see openingTrainer.ts).

import { useEffect, useState } from 'react'
import { api, type Color, type OpeningLine } from '../../api'

const POPULAR = [
  'Italian Game', 'Ruy Lopez', 'Sicilian Defense', 'French Defense', 'Caro-Kann Defense', 'Scandinavian Defense',
  "Queen's Gambit Declined", "Queen's Gambit Accepted", "King's Indian Defense", 'London System', 'English Opening',
  'Nimzo-Indian Defense',
]

/** Defences are usually learnt as Black, everything else as White. */
const usualSide = (name: string): Color => (/Defen[cs]e|Gambit Accepted|Counter/i.test(name.split(':')[0]) ? 'BLACK' : 'WHITE')

export default function OpeningPicker({ onStart }: { onStart: (name: string, you: Color) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<OpeningLine[]>([])
  const [side, setSide] = useState<Color | 'AUTO'>('AUTO')

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    let cancelled = false
    const timer = setTimeout(() => {
      api.searchOpenings(q, 20).then((r) => !cancelled && setResults(r)).catch(() => {})
    }, 250)   // wait for a pause in typing
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  const start = (name: string) => onStart(name, side === 'AUTO' ? usualSide(name) : side)

  return (
    <div className="practice-pane">
      <span className="muted small">
        The bot plays the opening you pick, and a different variation each game. Play the book moves on your side:
        you're told when you leave the book, and 💡 shows the book moves.
      </span>
      <div className="setup-row">
        <span className="muted small">You play</span>
        <div className="segmented">
          {([['AUTO', 'Usual side'], ['WHITE', 'White'], ['BLACK', 'Black']] as const).map(([c, label]) => (
            <button key={c} className={`seg ${side === c ? 'active' : ''}`} onClick={() => setSide(c)}>{label}</button>
          ))}
        </div>
      </div>
      <input className="fen-input" type="search" value={query} placeholder="Search any opening or variation, e.g. Najdorf, Catalan, B90"
             onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim().length < 2) setResults([]) }} />
      <div className="practice-list">
        {(query.trim().length >= 2 ? results.map((r) => ({ name: r.name, sub: `${r.eco} · ${r.san.length} moves` }))
          : POPULAR.map((name) => ({ name, sub: 'and all its variations' }))).map((o) => (
          <button key={o.name} className="practice-item" onClick={() => start(o.name)}>
            <span className="practice-goal">📖</span>
            <span className="practice-main"><strong>{o.name}</strong><span className="muted small">{o.sub}</span></span>
          </button>
        ))}
        {query.trim().length >= 2 && results.length === 0 && <span className="muted small">No opening by that name.</span>}
      </div>
    </div>
  )
}
