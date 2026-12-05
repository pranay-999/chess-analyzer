// "Game Search": every game stored in the app, filtered by player, side, opening, result, speed
// and date. Open a game to review it, or add it to one of your collections.

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type GameCollection, type GameSearchFilters, type GameSummary, type Page } from '../../api'
import { useAuth } from '../../auth'
import { savedChessUsername } from '../../prefs'

export default function GameSearchPanel({ onBack, embedded = false }: { onBack?: () => void; embedded?: boolean }) {
  const { user } = useAuth()
  const [filters, setFilters] = useState<GameSearchFilters>({ player: savedChessUsername() ?? '', color: '', result: '' })
  const [page, setPage] = useState<Page<GameSummary> | null>(null)
  const [collections, setCollections] = useState<GameCollection[]>([])
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (user && !user.guest) api.collections().then(setCollections).catch(() => {})
  }, [user])

  async function search(p = 0) {
    setError(null)
    try {
      setPage(await api.searchGames(filters, p))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function addTo(collectionId: number, game: GameSummary) {
    const c = await api.addToCollection(collectionId, game.id)
    setNote(`Added ${game.white} vs ${game.black} to "${c.name}".`)
  }

  const set = (k: keyof GameSearchFilters) => (e: { target: { value: string } }) => setFilters({ ...filters, [k]: e.target.value })

  const body = (
      <div className={embedded ? 'tab-body' : 'panel-body'}>
        <form className="search-form" onSubmit={(e) => { e.preventDefault(); void search(0) }}>
          <label>Player<input id="search-player" value={filters.player ?? ''} onChange={set('player')} placeholder="username" /></label>
          <label>Played as
            <select id="search-color" value={filters.color ?? ''} onChange={set('color')}>
              <option value="">Either side</option><option value="WHITE">White</option><option value="BLACK">Black</option>
            </select>
          </label>
          <label>Opening<input id="search-opening" value={filters.opening ?? ''} onChange={set('opening')} placeholder="e.g. Sicilian, B01" /></label>
          <label>Result
            <select id="search-result" value={filters.result ?? ''} onChange={set('result')}>
              <option value="">Any</option><option value="1-0">White won</option><option value="0-1">Black won</option><option value="1/2-1/2">Draw</option>
            </select>
          </label>
          <label>Time control
            <select id="search-time" value={filters.timeClass ?? ''} onChange={set('timeClass')}>
              <option value="">Any</option><option value="bullet">Bullet</option><option value="blitz">Blitz</option>
              <option value="rapid">Rapid</option><option value="daily">Daily</option>
            </select>
          </label>
          <label>From<input id="search-from" type="date" value={filters.from ?? ''} onChange={set('from')} /></label>
          <label>To<input id="search-to" type="date" value={filters.to ?? ''} onChange={set('to')} /></label>
          <button className="btn primary" type="submit">Search</button>
        </form>
        {error && <p className="error small">{error}</p>}
        {note && <p className="small">{note}</p>}
        {page && (
          <>
            <span className="muted small">{page.totalElements.toLocaleString()} games{page.totalPages > 1 ? ` · page ${page.page + 1} of ${page.totalPages}` : ''}</span>
            <ul className="library-list">
              {page.content.map((g) => (
                <li key={g.id}>
                  <Link className="library-item" to={`/games/${g.id}`}>
                    <strong>{g.white} ({g.whiteRating ?? '?'}) vs {g.black} ({g.blackRating ?? '?'})</strong>
                    <span className="muted small">{g.result} · {g.timeClass ?? ''} · {g.openingEco ?? ''} · {new Date(g.playedAt).toLocaleDateString()}</span>
                  </Link>
                  {collections.length > 0 && (
                    <select className="add-to" aria-label="Add to a collection" value=""
                            onChange={(e) => { if (e.target.value) void addTo(Number(e.target.value), g) }}>
                      <option value="">+ Collection</option>
                      {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ul>
            {page.totalPages > 1 && (
              <div className="row-buttons">
                <button className="btn" disabled={page.page === 0} onClick={() => void search(page.page - 1)}>‹ Newer</button>
                <button className="btn" disabled={page.page + 1 >= page.totalPages} onClick={() => void search(page.page + 1)}>Older ›</button>
              </div>
            )}
          </>
        )}
      </div>
  )
  if (embedded) return body
  return (
    <div className="game-panel">
      <div className="panel-header"><button className="back-btn" onClick={onBack} aria-label="Back">←</button> 🔎 Game search</div>
      {body}
    </div>
  )
}
