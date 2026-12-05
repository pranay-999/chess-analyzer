// "/analyze": a free analysis board, with a start menu like the big sites'.
//   board + evaluation bar + engine lines + games database   (OpeningExplorer)
//   menu: paste & load · Set Up Position · New Analysis · Game Collections · Game Search ·
//         Explore · Saved Analysis · Load previous
// Saving analyses and keeping collections need a real account (see AccountNeeded).

import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, type SavedAnalysis } from '../api'
import AnalysisMenu, { type MenuChoice } from '../components/analysis/AnalysisMenu'
import CollectionsPanel from '../components/analysis/CollectionsPanel'
import GameSearchPanel from '../components/analysis/GameSearchPanel'
import PositionEditor from '../components/analysis/PositionEditor'
import SavedAnalysesPanel from '../components/analysis/SavedAnalysesPanel'
import OpeningExplorer, { type PathMove } from '../components/openings/OpeningExplorer'
import { savedChessUsername } from '../prefs'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const LAST_KEY = 'analysis.last'   // "Load previous": the last board, in this browser

type View = 'menu' | 'board' | 'setup' | 'save' | 'saved' | 'collections' | 'search'
type BoardState = { startFen: string; moves: string[] }

function loadLast(): BoardState | null {
  try {
    const raw = localStorage.getItem(LAST_KEY)
    return raw ? (JSON.parse(raw) as BoardState) : null
  } catch {
    return null
  }
}

/** A FEN has 8 ranks separated by slashes in its first field (PGNs and links don't). */
function looksLikeFen(text: string): boolean {
  const t = text.trim()
  return !t.includes('[') && (t.split(/\s+/)[0].match(/\//g) ?? []).length === 7
}

export default function AnalyzePage() {
  const navigate = useNavigate()
  const [board, setBoard] = useState<{ key: number; startFen: string; path: PathMove[] }>({ key: 0, startFen: START_FEN, path: [] })
  const [view, setView] = useState<View>('menu')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previous] = useState(loadLast)          // what "Load previous" restores (read once, at page load)
  const [toSave, setToSave] = useState<BoardState | null>(null)   // the board you pressed Save on

  /** Opens a position (and moves from it) on the board. The server replays the moves to get every position. */
  async function openBoard(startFen: string, moves: string[]) {
    const path = moves.length ? (await api.playMoves(startFen, moves)).map((m) => ({ san: m.san, uci: m.uci, fenAfter: m.fenAfter })) : []
    setBoard({ key: Date.now(), startFen, path })   // a new key = a fresh board
    setView('board')
  }

  /** Every change on the board: remember it for "Load previous"; playing a move closes the menu. */
  function onPathChange(startFen: string, moves: string[]) {
    if (moves.length > 0 || startFen !== START_FEN) {
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ startFen, moves }))
      } catch {
        // not remembered: fine
      }
    }
    if (moves.length > 0) setView((v) => (v === 'menu' ? 'board' : v))
  }

  /** "Load": a FEN opens here; a PGN or game link is imported and opens in the game review. */
  async function load(text: string) {
    setBusy(true)
    setError(null)
    try {
      if (looksLikeFen(text)) {
        await api.legalMoves(text.trim())   // the server checks the position
        await openBoard(text.trim(), [])
      } else {
        const game = await api.importGame(text, 'WHITE', savedChessUsername())
        navigate(`/games/${game.id}`)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function choose(choice: MenuChoice) {
    setError(null)
    if (choice === 'new') void openBoard(START_FEN, [])
    else if (choice === 'explore') navigate('/openings')
    else setView(choice)
  }

  if (view === 'setup') {
    return (
      <div className="analyze-page">
        <h1>Analysis board</h1>
        <PositionEditor onAnalyse={(fen) => void openBoard(fen, [])} onCancel={() => setView('menu')} />
      </div>
    )
  }

  const back = () => setView('menu')
  const side =
    view === 'menu' ? (
      <AnalysisMenu busy={busy} error={error} onLoad={(t) => void load(t)} onChoose={choose}
                    onLoadPrevious={previous ? () => void openBoard(previous.startFen, previous.moves) : undefined} />
    ) : view === 'save' || view === 'saved' ? (
      <SavedAnalysesPanel toSave={view === 'save' ? toSave : null} onBack={back}
                          onOpen={(a: SavedAnalysis) => void openBoard(a.startFen, a.moves)} />
    ) : view === 'collections' ? <CollectionsPanel onBack={back} />
      : view === 'search' ? <GameSearchPanel onBack={back} />
        : undefined   // 'board': the normal engine / moves panel

  return (
    <div className="analyze-page">
      <h1>Analysis board</h1>
      <OpeningExplorer key={board.key} initialPath={board.path} startFen={board.startFen} side={side}
                       onMenu={() => setView('menu')} onPathChange={onPathChange}
                       onSave={(startFen, moves) => { setToSave({ startFen, moves }); setView('save') }} />
    </div>
  )
}
