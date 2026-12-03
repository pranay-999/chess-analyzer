// Your saved opening lines: which ones are due for practice, and when the others come back.

import { Link } from 'react-router'
import type { RepertoireLine } from '../../api'
import { numberedMoves } from '../../chess'

/** "in 5 minutes", "in 2 days"… */
function fromNow(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  if (Math.abs(seconds) < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (Math.abs(seconds) < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  return rtf.format(Math.round(seconds / 86400), 'day')
}

export default function RepertoireList({ lines, loggedIn, onPractise, onRemove, onExplore }: {
  lines: RepertoireLine[] | null
  loggedIn: boolean
  onPractise: (line: RepertoireLine) => void
  onRemove: (line: RepertoireLine) => void
  onExplore: () => void
}) {
  if (!loggedIn) {
    return (
      <div className="card">
        <h2>Your repertoire</h2>
        <p className="muted">Save the openings you want to play, then practise them on a schedule: a line you know comes back
          in 1, 2, 4, 8… days; a line you get wrong comes back in a few minutes.</p>
        <Link to="/login?next=/openings" className="btn primary">Log in or play as guest</Link>
      </div>
    )
  }
  if (!lines) return <p className="muted">Loading your repertoire…</p>
  if (lines.length === 0) {
    return (
      <div className="card">
        <h2>Your repertoire is empty</h2>
        <p className="muted">Find an opening in Explore, step to the end of the line you want, and press
          <strong> + Repertoire</strong> for the side you play.</p>
        <button className="btn primary" onClick={onExplore}>Explore openings</button>
      </div>
    )
  }
  const due = lines.filter((l) => l.due)
  return (
    <div className="repertoire">
      <div className="card compact repertoire-head">
        <div>
          <strong>{due.length === 0 ? 'Nothing due right now 🎉' : `${due.length} ${due.length === 1 ? 'line' : 'lines'} to practise`}</strong>
          <span className="muted small"> · {lines.length} saved</span>
        </div>
        {due.length > 0 && <button className="btn primary" onClick={() => onPractise(due[0])}>Practise the next one</button>}
      </div>
      <ul className="repertoire-list">
        {lines.map((l) => (
          <li key={l.id} className={`card compact repertoire-line ${l.due ? 'due' : ''}`}>
            <div className="repertoire-title">
              <span className={`piece-dot ${l.color === 'WHITE' ? 'white' : 'black'}`} title={`You play ${l.color === 'WHITE' ? 'White' : 'Black'}`} />
              <strong>{l.name ?? 'Unnamed line'}</strong>
              {l.eco && <span className="tag plain">{l.eco}</span>}
              <span className={`tag ${l.due ? 'due-tag' : 'plain'}`}>{l.due ? 'Due now' : `Next ${fromNow(l.dueAt)}`}</span>
            </div>
            <span className="muted small moves-preview">{numberedMoves(l.san)}</span>
            <div className="row-buttons">
              <button className="btn" onClick={() => onPractise(l)}>Practise</button>
              <button className="btn" onClick={() => onRemove(l)}>Remove</button>
              <span className="muted small">{l.successes}/{l.attempts} perfect</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
