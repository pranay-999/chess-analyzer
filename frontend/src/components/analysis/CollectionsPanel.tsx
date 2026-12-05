// "Game Collections": your named lists of games. Open one to see its games; add games from
// Game Search here, or from a game's review (Info tab).

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type GameCollection, type GameSummary } from '../../api'
import { useAuth } from '../../auth'
import AccountNeeded from './AccountNeeded'

export default function CollectionsPanel({ onBack }: { onBack: () => void }) {
  const { user } = useAuth()
  const account = !!user && !user.guest
  const [list, setList] = useState<GameCollection[] | null>(null)
  const [open, setOpen] = useState<{ collection: GameCollection; games: GameSummary[] } | null>(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!account) return
    api.collections().then(setList).catch((e: Error) => setMessage(e.message))
  }, [account])

  async function create() {
    try {
      const c = await api.createCollection(name)
      setList((l) => [...(l ?? []), c].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setMessage(null)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  async function show(c: GameCollection) {
    setOpen({ collection: c, games: await api.collectionGames(c.id) })
  }

  async function removeGame(gameId: number) {
    if (!open) return
    const c = await api.removeFromCollection(open.collection.id, gameId)
    setOpen({ collection: c, games: open.games.filter((g) => g.id !== gameId) })
    setList((l) => (l ?? []).map((x) => (x.id === c.id ? c : x)))
  }

  async function removeCollection(c: GameCollection) {
    await api.deleteCollection(c.id)
    setList((l) => (l ?? []).filter((x) => x.id !== c.id))
    setOpen(null)
  }

  return (
    <div className="game-panel">
      <div className="panel-header">
        <button className="back-btn" onClick={open ? () => setOpen(null) : onBack} aria-label="Back">←</button>
        🗂️ {open ? open.collection.name : 'Game collections'}
      </div>
      <div className="panel-body">
        {!account ? <AccountNeeded what="keep game collections" /> : open ? (
          open.games.length === 0
            ? <p className="muted small">No games yet. Add some from Game Search, or from a game's review (Info tab).</p>
            : (
              <ul className="library-list">
                {open.games.map((g) => (
                  <li key={g.id}>
                    <Link className="library-item" to={`/games/${g.id}`}>
                      <strong>{g.white} vs {g.black}</strong>
                      <span className="muted small">{g.result} · {g.openingEco ?? ''} · {new Date(g.playedAt).toLocaleDateString()}</span>
                    </Link>
                    <button className="btn small-btn" onClick={() => void removeGame(g.id)}>Remove</button>
                  </li>
                ))}
              </ul>
            )
        ) : (
          <>
            <form className="row-buttons" onSubmit={(e) => { e.preventDefault(); void create() }}>
              <input id="collection-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection, e.g. Endgames to study" maxLength={80} />
              <button className="btn primary" type="submit" disabled={!name.trim()}>Create</button>
            </form>
            {message && <p className="error small">{message}</p>}
            {list === null ? <p className="muted small">Loading…</p>
              : list.length === 0 ? <p className="muted small">No collections yet. Create one above.</p>
                : (
                  <ul className="library-list">
                    {list.map((c) => (
                      <li key={c.id}>
                        <button className="library-item" onClick={() => void show(c)}>
                          <strong>{c.name}</strong>
                          <span className="muted small">{c.games} {c.games === 1 ? 'game' : 'games'}</span>
                        </button>
                        <button className="btn small-btn" onClick={() => void removeCollection(c)} aria-label={`Delete ${c.name}`}>Delete</button>
                      </li>
                    ))}
                  </ul>
                )}
          </>
        )}
      </div>
    </div>
  )
}
