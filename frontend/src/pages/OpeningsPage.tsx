// "/openings" — learn openings. Four tabs:
//   Explore     search the opening list and walk its tree of book moves
//   Practise    play a line from memory; the app plays the other side
//   Repertoire  your saved lines, coming back on a spaced-repetition schedule (login)
//   My games    the openings you actually play and where you leave the book

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, type Color, type OpeningDeviation, type RepertoireLine } from '../api'
import { useAuth } from '../auth'
import OpeningExplorer, { type PathMove } from '../components/openings/OpeningExplorer'
import OpeningPractice, { type PracticeTarget } from '../components/openings/OpeningPractice'
import OpeningReportView from '../components/openings/OpeningReportView'
import RepertoireList from '../components/openings/RepertoireList'

type Tab = 'explore' | 'practise' | 'repertoire' | 'games'

/** How far past your missed book move the practice line goes (half-moves). */
const EXTRA_MAIN_LINE_MOVES = 4

export default function OpeningsPage() {
  const { user } = useAuth()
  const [params] = useSearchParams()   // the menu links straight to a tab: /openings?tab=repertoire
  const [tab, setTab] = useState<Tab>(() => {
    const wanted = params.get('tab')
    return wanted === 'practise' || wanted === 'repertoire' || wanted === 'games' ? wanted : 'explore'
  })
  const [explorePath, setExplorePath] = useState<{ key: number; path: PathMove[] }>({ key: 0, path: [] })
  const [practice, setPractice] = useState<{ key: number; target: PracticeTarget } | null>(null)
  const [lines, setLines] = useState<RepertoireLine[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadRepertoire = useCallback(() => {
    if (!user) return
    api.repertoire().then(setLines).catch((e: Error) => setError(e.message))
  }, [user])
  useEffect(loadRepertoire, [loadRepertoire])

  const due = lines?.filter((l) => l.due).length ?? 0

  function practise(target: PracticeTarget) {
    setPractice({ key: Date.now(), target })   // a new key = a fresh practice board
    setTab('practise')
  }

  /** Opens Explore at the end of these moves (replayed by the server to get every position). */
  async function explore(san: string[]) {
    const replay = await api.replayOpening(san)
    setExplorePath({ key: Date.now(), path: replay.moves.map((m) => ({ san: m.san, uci: m.uci, fenAfter: m.fenAfter })) })
    setTab('explore')
  }

  /**
   * Practise the book move you missed, then a few more moves of the main line after it
   * (the most-played book move each time), so there's a real line to remember.
   */
  async function practiseDeviation(d: OpeningDeviation) {
    const me: Color = d.ply % 2 === 1 ? 'WHITE' : 'BLACK'   // the deviation was your move
    const san = [...d.san, d.bookMoves[0]]
    const replay = await api.replayOpening(san)
    let fen = replay.moves[replay.moves.length - 1].fenAfter
    for (let i = 0; i < EXTRA_MAIN_LINE_MOVES; i++) {
      const next = (await api.openingPosition(fen)).continuations[0]
      if (!next) break
      san.push(next.san)
      fen = next.fenAfter
    }
    practise({ san, color: me, name: `${d.opening}: ${d.bookMoves[0]} instead of ${d.played}` })
  }

  async function remove(line: RepertoireLine) {
    await api.removeFromRepertoire(line.id)
    loadRepertoire()
  }

  const onPracticeDone = useCallback(() => loadRepertoire(), [loadRepertoire])

  const tabs: [Tab, string][] = [
    ['explore', 'Explore'],
    ['practise', 'Practise'],
    ['repertoire', due > 0 ? `Repertoire (${due})` : 'Repertoire'],
    ['games', 'From my games'],
  ]

  return (
    <div className="openings-page">
      <div className="openings-head">
        <h1>Openings</h1>
        <div className="segmented wrap" role="tablist">
          {tabs.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={`seg ${tab === key ? 'active' : ''}`}
                    onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      {tab === 'explore' && (
        <OpeningExplorer key={explorePath.key} initialPath={explorePath.path}
                         onPractise={(san, color, name) => practise({ san, color, name })} onSaved={loadRepertoire} />
      )}
      {tab === 'practise' && (practice
        ? <OpeningPractice key={practice.key} target={practice.target} onDone={onPracticeDone} />
        : (
          <div className="card">
            <h2>Practise a line</h2>
            <p className="muted">Pick a line in <strong>Explore</strong> and press <em>Practise as White/Black</em>, or practise a saved
              line from your <strong>Repertoire</strong>. The app plays the other side; you play yours from memory.</p>
            <button className="btn primary" onClick={() => setTab('explore')}>Explore openings</button>
          </div>
        ))}
      {tab === 'repertoire' && (
        <RepertoireList lines={lines} loggedIn={!!user} onExplore={() => setTab('explore')} onRemove={(l) => void remove(l)}
                        onPractise={(l) => practise({ san: l.san, color: l.color, name: l.name, repertoireId: l.id })} />
      )}
      {tab === 'games' && <OpeningReportView onExplore={(san) => void explore(san)} onPractise={(d) => void practiseDeviation(d)} />}
    </div>
  )
}
