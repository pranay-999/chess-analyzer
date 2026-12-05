// "Saved Analysis": the analyses you saved (open one to continue), plus the form to save the current one.

import { useEffect, useState } from 'react'
import { api, type SavedAnalysis } from '../../api'
import { useAuth } from '../../auth'
import AccountNeeded from './AccountNeeded'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export default function SavedAnalysesPanel({ toSave, onOpen, onBack }: {
  toSave: { startFen: string; moves: string[] } | null   // the board to save, or null to just list
  onOpen: (a: SavedAnalysis) => void
  onBack: () => void
}) {
  const { user } = useAuth()
  const [list, setList] = useState<SavedAnalysis[] | null>(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const account = !!user && !user.guest

  useEffect(() => {
    if (!account) return
    api.savedAnalyses().then(setList).catch((e: Error) => setMessage(e.message))
  }, [account])

  async function save() {
    if (!toSave) return
    setSaving(true)
    try {
      const saved = await api.saveAnalysis(name, toSave.startFen, toSave.moves)
      setList((l) => [saved, ...(l ?? [])])
      setMessage(`Saved as "${saved.name}".`)
      setName('')
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(a: SavedAnalysis) {
    await api.deleteAnalysis(a.id)
    setList((l) => (l ?? []).filter((x) => x.id !== a.id))
  }

  return (
    <div className="game-panel">
      <div className="panel-header"><button className="back-btn" onClick={onBack} aria-label="Back">←</button> 💾 Saved analysis</div>
      <div className="panel-body">
        {!account ? <AccountNeeded what="save your analyses" /> : (
          <>
            {toSave && (
              <form className="save-form" onSubmit={(e) => { e.preventDefault(); void save() }}>
                <label htmlFor="analysis-name" className="muted small">
                  Save this board ({toSave.moves.length} {toSave.moves.length === 1 ? 'move' : 'moves'}{toSave.startFen !== START ? ', from a set-up position' : ''})
                </label>
                <div className="row-buttons">
                  <input id="analysis-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. My French idea" maxLength={100} />
                  <button className="btn primary" type="submit" disabled={saving}>Save</button>
                </div>
              </form>
            )}
            {message && <p className="small">{message}</p>}
            {list === null ? <p className="muted small">Loading…</p>
              : list.length === 0 ? <p className="muted small">Nothing saved yet. Play some moves on the board and press 💾 Save analysis.</p>
                : (
                  <ul className="library-list">
                    {list.map((a) => (
                      <li key={a.id}>
                        <button className="library-item" onClick={() => onOpen(a)}>
                          <strong>{a.name}</strong>
                          <span className="muted small">{a.moves.length} moves · {new Date(a.createdAt).toLocaleDateString()}</span>
                        </button>
                        <button className="btn small-btn" onClick={() => void remove(a)} aria-label={`Delete ${a.name}`}>Delete</button>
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
