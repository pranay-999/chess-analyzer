// The "database" table under the Explore board: for the position on the board, how often each
// move was played, Stockfish's evaluation of it, and how those games ended, from Lichess, master
// games or this app's own games, filtered by rating. Click a move to play it.

import { useEffect, useState } from 'react'
import { api, type EngineLine, type LegalMove, type MoveStats, type MoveStatsSource } from '../../api'
import { formatScore, scoreClass } from '../../chess'
import type { PathMove } from './OpeningExplorer'

const BANDS = [0, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500] // Lichess's rating bands (start of each)
const SPEEDS = ['bullet', 'blitz', 'rapid', 'classical']
const SOURCES: [MoveStatsSource, string][] = [['lichess', 'Lichess'], ['masters', 'Masters'], ['games', 'App games']]

/** Remembered per browser (a convenience only, so every read/write is guarded). */
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage blocked: the choice just isn't remembered
  }
}

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)

/** Whether the server can ask Lichess (null = not asked yet); shared by every panel on the page. */
let lichessKnown: boolean | null = null
let lichessCheck: Promise<boolean> | null = null

export default function MoveStatsPanel({ fen, legal, onPlay }: {
  fen: string
  legal: LegalMove[] | null
  onPlay: (move: PathMove) => void
}) {
  const [source, setSource] = useState<MoveStatsSource>(() => load('stats.source', 'lichess'))
  const [bands, setBands] = useState<number[]>(() => load<number[]>('stats.bands', []))
  const [speeds, setSpeeds] = useState<string[]>(() => load('stats.speeds', ['blitz', 'rapid']))
  const [stats, setStats] = useState<{ key: string; data: MoveStats } | null>(null)
  const [error, setError] = useState<{ key: string; message: string } | null>(null)
  const [evals, setEvals] = useState<{ key: string; lines: EngineLine[] } | null>(null)

  // Without a Lichess token on the server, the Lichess databases can't answer: then show the app's own
  // games (with a note) instead of sending a request that fails. Asked once per page load.
  const [lichessOk, setLichessOk] = useState<boolean | null>(lichessKnown)
  useEffect(() => {
    if (lichessOk !== null) return
    lichessCheck ??= api.statsSources().then((s) => (lichessKnown = s.lichess)).catch(() => (lichessKnown = true))
    let cancelled = false
    void lichessCheck.then((ok) => !cancelled && setLichessOk(ok))
    return () => {
      cancelled = true
    }
  }, [lichessOk])
  const needsLichess = source === 'lichess' || source === 'masters'
  const shown: MoveStatsSource = needsLichess && lichessOk === false ? 'games' : source
  const ready = !needsLichess || lichessOk !== null
  const key = [fen, shown, bands.join(','), speeds.join(',')].join('|')

  useEffect(() => {
    if (!ready) return
    let cancelled = false
    api.moveStats(fen, shown, shown === 'masters' ? [] : bands, shown === 'lichess' ? speeds : [])
      .then((data) => !cancelled && setStats({ key, data }))
      .catch((e: Error) => !cancelled && setError({ key, message: e.message }))
    return () => {
      cancelled = true
    }
  }, [key, fen, shown, ready, bands, speeds])

  // Stockfish's opinion of each listed move: ONE search restricted to those moves ("searchmoves").
  // (The moves travel as one string so the effect re-runs only when the LIST changes, not on every draw.)
  const shownCsv = stats?.key === key ? stats.data.moves.slice(0, 8).map((m) => m.uci).join(',') : ''
  const evalKey = fen + '|' + shownCsv
  useEffect(() => {
    if (!shownCsv) return
    const moves = shownCsv.split(',')
    let cancelled = false
    api.engineLines(fen, 12, moves.length, moves)
      .then((lines) => !cancelled && setEvals({ key: fen + '|' + shownCsv, lines }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [fen, shownCsv])

  function choose(next: MoveStatsSource) {
    setSource(next)
    save('stats.source', next)
  }
  function toggleBand(b: number) {
    const next = bands.includes(b) ? bands.filter((x) => x !== b) : [...bands, b].sort((a, c) => a - c)
    setBands(next)
    save('stats.bands', next)
  }
  function toggleSpeed(s: string) {
    const next = speeds.includes(s) ? speeds.filter((x) => x !== s) : [...speeds, s]
    setSpeeds(next)
    save('stats.speeds', next)
  }
  function play(uci: string) {
    const move = legal?.find((m) => m.uci === uci)
    if (move) onPlay({ san: move.san, uci: move.uci, fenAfter: move.fenAfter })
  }

  const data = stats?.key === key ? stats.data : null
  const failed = error?.key === key && !data ? error.message : null
  const total = data ? data.white + data.draws + data.black : 0
  const evalOf = new Map((evals?.key === evalKey ? evals.lines : []).map((l) => [l.uci[0], l]))

  return (
    <section className="card compact move-stats" aria-label="Move statistics">
      <div className="stats-toolbar">
        <div className="segmented">
          {SOURCES.map(([value, label]) => (
            <button key={value} className={`seg ${source === value ? 'active' : ''}`} onClick={() => choose(value)}>{label}</button>
          ))}
        </div>
      </div>
      {shown !== 'masters' && (
        <div className="chips" role="group" aria-label="Average rating of the players">
          <span className="muted small">Rating</span>
          {BANDS.map((b) => (
            <button key={b} className={`chip ${bands.includes(b) ? 'on' : ''}`} aria-pressed={bands.includes(b)} onClick={() => toggleBand(b)}>
              {b === 0 ? '<1000' : b === 2500 ? '2500+' : b}
            </button>
          ))}
          {bands.length === 0 && <span className="muted small">all</span>}
        </div>
      )}
      {shown === 'lichess' && (
        <div className="chips" role="group" aria-label="Game speed">
          <span className="muted small">Speed</span>
          {SPEEDS.map((s) => (
            <button key={s} className={`chip ${speeds.includes(s) ? 'on' : ''}`} aria-pressed={speeds.includes(s)} onClick={() => toggleSpeed(s)}>{s}</button>
          ))}
        </div>
      )}

      {shown !== source && (
        <p className="muted small stats-note">
          Showing <strong>App games</strong>: the {source === 'masters' ? 'Masters' : 'Lichess'} database needs a free Lichess token
          on the server (create one at lichess.org/account/oauth/token and start the app with <code>LICHESS_TOKEN=lip_…</code>).
        </p>
      )}
      {failed ? (
        <div className="stats-message">
          <p className="small">{failed}</p>
          {failed.includes('LICHESS_TOKEN') && (
            <p className="muted small">
              Lichess's database needs a free personal token: log in on lichess.org, open lichess.org/account/oauth/token,
              create a token (no permissions needed), and start the app with <code>LICHESS_TOKEN=lip_…</code> set.
              Meanwhile, <button className="link-btn" onClick={() => choose('games')}>App games</button> works without one.
            </p>
          )}
        </div>
      ) : !data ? (
        <p className="muted small">Loading games…</p>
      ) : data.moves.length === 0 ? (
        <p className="muted small">No games reached this position{shown !== 'masters' && bands.length ? ' in these rating bands' : ''}.</p>
      ) : (
        <div className="stats-table-wrap">
          <table className="stats-table">
            <thead>
              <tr><th>Move</th><th>Eval</th><th className="num">Games</th><th>White / Draw / Black</th><th className="num">Avg</th></tr>
            </thead>
            <tbody>
              {data.moves.map((m) => (
                <tr key={m.uci} onClick={() => play(m.uci)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && play(m.uci)}>
                  <td><strong>{m.san}</strong></td>
                  <td>{evalOf.has(m.uci)
                    ? <span className={scoreClass(evalOf.get(m.uci)!.cp, evalOf.get(m.uci)!.mate)}>{formatScore(evalOf.get(m.uci)!.cp, evalOf.get(m.uci)!.mate)}</span>
                    : <span className="muted small">…</span>}</td>
                  <td className="num">{m.games.toLocaleString()} <span className="muted small">{pct(m.games, total)}%</span></td>
                  <td><WdlBar white={m.white} draws={m.draws} black={m.black} /></td>
                  <td className="num muted small">{m.averageRating ?? '–'}</td>
                </tr>
              ))}
              <tr className="total-row">
                <td>Σ</td>
                <td />
                <td className="num">{total.toLocaleString()}</td>
                <td><WdlBar white={data.white} draws={data.draws} black={data.black} /></td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** The white / grey / black results bar with percentages inside (hidden when a part is too thin). */
function WdlBar({ white, draws, black }: { white: number; draws: number; black: number }) {
  const total = white + draws + black
  const parts: [string, number][] = [['w', white], ['d', draws], ['b', black]]
  return (
    <div className="wdl-bar" title={`White won ${pct(white, total)}% · draws ${pct(draws, total)}% · Black won ${pct(black, total)}%`}>
      {parts.map(([cls, n]) => n > 0 && (
        <span key={cls} className={cls} style={{ flex: n }}>{pct(n, total) >= 12 ? `${pct(n, total)}%` : ''}</span>
      ))}
    </div>
  )
}
