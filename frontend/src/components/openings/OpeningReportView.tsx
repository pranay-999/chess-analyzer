// "From my games": the openings you actually play, how they go for you, and the moves
// where YOU leave the book, with the book move to learn instead.

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type OpeningDeviation, type OpeningReport } from '../../api'
import { savedChessUsername } from '../../prefs'

export default function OpeningReportView({ onExplore, onPractise }: {
  onExplore: (san: string[]) => void
  onPractise: (d: OpeningDeviation) => void
}) {
  const [player, setPlayer] = useState(savedChessUsername() ?? '')
  const [asked, setAsked] = useState(savedChessUsername() ?? '')
  const [report, setReport] = useState<OpeningReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!asked) return
    let cancelled = false
    api.openingReport(asked)
      .then((r) => { if (!cancelled) { setReport(r); setError(null) } })
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [asked])

  return (
    <div className="opening-report">
      <form className="card compact report-form" onSubmit={(e) => {
        e.preventDefault()
        const name = player.trim()
        if (name === asked) return   // same player: the report on screen is already theirs
        setReport(null)
        setAsked(name)
      }}>
        <label htmlFor="report-player" className="muted small">Chess.com / Lichess username whose games to look at</label>
        <div className="row-buttons">
          <input id="report-player" value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="your username" />
          <button className="btn primary" type="submit" disabled={!player.trim()}>Show my openings</button>
        </div>
      </form>

      {error && <p className="error">{error}</p>}
      {asked && !report && !error && <p className="muted">Reading your games…</p>}
      {report && report.openings.length === 0 && (
        <div className="card"><p className="muted">No games found for {report.player}. <Link to="/">Import your games</Link> first.</p></div>
      )}
      {report && report.openings.length > 0 && (
        <>
          <p className="muted small">Your latest {report.gamesLookedAt} games, grouped by opening. "Book moves" = how long the game stayed in known theory.</p>
          <div className="report-grid">
            {report.openings.map((o) => {
              const score = o.games ? Math.round(((o.wins + o.draws / 2) / o.games) * 100) : 0
              return (
                <article key={o.family} className="card compact report-card">
                  <div className="repertoire-title">
                    <strong>{o.family}</strong>
                    {o.eco && <span className="tag plain">{o.eco}</span>}
                  </div>
                  <div className="wdl" aria-label={`${o.wins} wins, ${o.draws} draws, ${o.losses} losses`}>
                    <span className="w" style={{ flex: o.wins }} /><span className="d" style={{ flex: o.draws }} /><span className="l" style={{ flex: o.losses }} />
                  </div>
                  <span className="small">{o.games} games · {o.wins}W {o.draws}D {o.losses}L · score {score}% · {o.averageBookMoves} book moves on average</span>
                  {o.yourDeviations.length === 0 ? (
                    <span className="muted small">You never left the book first here. Nice!</span>
                  ) : (
                    <ul className="deviations">
                      {o.yourDeviations.map((d) => (
                        <li key={d.fen + d.played}>
                          <span className="small">
                            Move {Math.ceil(d.ply / 2)}: you played <strong className="dev-played">{d.played}</strong>
                            {d.times > 1 && <span className="muted"> ({d.times}×)</span>}
                            {d.bookMoves.length > 0 && <> · book: <strong className="best-text">{d.bookMoves.join(', ')}</strong></>}
                          </span>
                          <div className="row-buttons">
                            <button className="btn small-btn" onClick={() => onExplore(d.san)}>Explore</button>
                            {d.bookMoves.length > 0 && <button className="btn small-btn" onClick={() => onPractise(d)}>Practise the book move</button>}
                            <Link className="btn small-btn" to={`/games/${d.exampleGameId}`}>Game</Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
