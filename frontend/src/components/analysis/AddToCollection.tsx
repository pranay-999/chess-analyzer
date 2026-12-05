// "Add to collection" for one game (in the review's Info tab). Only for real accounts.

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type GameCollection } from '../../api'
import { useAuth } from '../../auth'

export default function AddToCollection({ gameId }: { gameId: number }) {
  const { user } = useAuth()
  const [collections, setCollections] = useState<GameCollection[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const account = !!user && !user.guest

  useEffect(() => {
    if (account) api.collections().then(setCollections).catch(() => {})
  }, [account])

  if (!account) return <span className="muted small"><Link to="/login?next=/analyze">Create an account</Link> to keep games in collections.</span>
  if (!collections) return null
  if (collections.length === 0) return <span className="muted small">Make a collection first: Analysis board → Game Collections.</span>

  async function add(id: number) {
    const c = await api.addToCollection(id, gameId)
    setNote(`Added to "${c.name}" (${c.games} ${c.games === 1 ? 'game' : 'games'}).`)
  }

  return (
    <div className="row-buttons">
      <select className="add-to" aria-label="Add this game to a collection" value="" onChange={(e) => { if (e.target.value) void add(Number(e.target.value)) }}>
        <option value="">+ Add to collection</option>
        {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {note && <span className="small">{note}</span>}
    </div>
  )
}
