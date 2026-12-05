import { useEffect, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { Link, useNavigate, useParams } from 'react-router'
import {
  api, type Analysis, type Color, type EngineName, type GameDetail, type LegalMove, type MoveEval, type MoveView, type PositionEval,
} from '../api'
import { CLASSIFICATION, explain, formatEval, moverOf, whiteWinPercent } from '../chess'
import AddToCollection from '../components/analysis/AddToCollection'
import BoardFrame from '../components/BoardFrame'
import ClassIcon from '../components/ClassIcon'
import EvalBar from '../components/EvalBar'
import EvalGraph from '../components/EvalGraph'
import KeyMoments from '../components/KeyMoments'
import MoveList from '../components/MoveList'
import NavButtons from '../components/NavButtons'
import PlayerStrip from '../components/PlayerStrip'
import RetryCard from '../components/RetryCard'
import VariationCard from '../components/VariationCard'
import { judgeRetry, type RetryVerdict } from '../retry'
import { asMoveEval, playInVariation, stepState, type Variation } from '../variation'
import { useTheme } from '../theme'
import { useBoardInput } from '../boardInput'
import { PHASES, phaseAccuracy } from '../report'
import { useMoveSound } from '../sounds'
import { explainMove, findThreat, type Explanation } from '../explainMove'

/** The two engines the backend offers, with sensible depth choices for each. */
// Moves whose arrow shows what they threaten / moves whose arrows show the punishment and the better move.
const GOOD: string[] = ['BRILLIANT', 'GREAT', 'BEST', 'GOOD']
const BAD: string[] = ['INACCURACY', 'MISTAKE', 'MISS', 'BLUNDER']

const ENGINES: Record<EngineName, { label: string; depths: { value: number; label: string }[]; defaultDepth: number }> = {
  stockfish: {
    label: 'Stockfish 17',
    depths: [
      { value: 12, label: 'Fast (depth 12)' },
      { value: 16, label: 'Normal (depth 16)' },
      { value: 20, label: 'Deep (depth 20)' },
    ],
    defaultDepth: 16,
  },
  'my-engine': {
    label: 'My Engine (Java)',
    depths: [
      { value: 3, label: 'Fast (depth 3)' },
      { value: 4, label: 'Normal (depth 4)' },
      { value: 5, label: 'Deep (depth 5)' },
    ],
    defaultDepth: 4,
  },
}

/**
 * "/games/:id" — replay one game and analyse it with Stockfish.
 *
 * React basics used here:
 *  - useState: a value that, when changed with its setter, re-draws the component.
 *  - useEffect: run code AFTER drawing (load data, start timers, add key listeners);
 *    the function it returns cleans up (cancel timer, remove listener).
 *  - Everything else (fen, arrows, highlights) is computed from state on each draw.
 */
export default function GamePage() {
  const { id = '' } = useParams() // from the URL /games/:id
  const navigate = useNavigate()
  const [game, setGame] = useState<GameDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ply, setPly] = useState(0) // 0 = start position, N = after move N
  const [flipped, setFlipped] = useState(false)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [engine, setEngine] = useState<EngineName>('stockfish')
  const [depth, setDepth] = useState(ENGINES.stockfish.defaultDepth)
  const [starting, setStarting] = useState(false)
  const { boardColors, lastMoveColor, plainHighlight, showArrows } = useTheme() // square colours from the 🎨 menu
  // Your own line, if you've dragged a piece (null = following the real game).
  const [variation, setVariation] = useState<Variation | null>(null)
  // Legal moves / live engine eval, each remembered together with the FEN they belong to.
  const [legal, setLegal] = useState<{ fen: string; moves: LegalMove[] } | null>(null)
  const [liveEval, setLiveEval] = useState<{ fen: string; eval: PositionEval } | null>(null)
  // Retrying one of your mistakes: which game move, and how your try went (null = not tried yet).
  const [retry, setRetry] = useState<{ ply: number; verdict: RetryVerdict | null } | null>(null)
  const [tab, setTab] = useState<'moves' | 'report' | 'info'>('moves') // the side panel's tabs
  const [autoplay, setAutoplay] = useState(false)                      // ⏵: step through the game by itself
  // 💡 Explain: once switched on it stays on, explaining every move you step to (see explainMove.ts).
  const [explainOn, setExplainOn] = useState(false)
  const [explanation, setExplanation] = useState<{ ply: number; data: Explanation | null; error?: string } | null>(null)
  // The review's arrows (the threat / the reply / the better move), like Chess.com. 🏹 in the header hides them.
  const [reviewArrows, setReviewArrowsState] = useState(() => {
    try {
      return localStorage.getItem('reviewArrows') !== 'off'
    } catch {
      return true
    }
  })
  function setReviewArrows(on: boolean) {
    setReviewArrowsState(on)
    try {
      localStorage.setItem('reviewArrows', on ? 'on' : 'off')
    } catch {
      // not remembered: fine
    }
  }
  // The threat a good move creates (see findThreat), for the move on the board.
  const [threat, setThreat] = useState<{ ply: number; uci: string; san: string } | null>(null)
  const [showGraph, setShowGraphState] = useState(() => {
    try {
      return localStorage.getItem('graph') !== 'hidden'
    } catch {
      return true
    }
  })
  function setShowGraph(on: boolean) {
    setShowGraphState(on)
    try {
      localStorage.setItem('graph', on ? 'shown' : 'hidden')
    } catch {
      // not remembered: fine
    }
  }

  // The position on the board: inside your variation, or the game's position at `ply`.
  const mainFen = game ? (ply === 0 ? game.startFen : game.moves[ply - 1].fenAfter) : null
  const exploringFen = variation && variation.index > 0 ? variation.moves[variation.index - 1].fenAfter : null
  const boardFen = exploringFen ?? mainFen

  // A sound when stepping forward through the game or your own line.
  const soundPly = variation ? variation.fromPly + variation.index : ply
  const soundSan = variation && variation.index > 0 ? variation.moves[variation.index - 1].san : game?.moves[ply - 1]?.san
  useMoveSound(soundPly, soundSan)

  // Drag or tap to move (hooks must run on every render, so this sits above the early returns).
  const input = useBoardInput({
    fen: boardFen ?? '',
    legal: legal && legal.fen === boardFen ? legal.moves : null,
    enabled: game !== null,
    onMove: (move) => playMove(move),
  })

  // 1. Load the game. (App gives this page key={id}, so a different game id
  //    creates a brand-new GamePage with fresh state.)
  useEffect(() => {
    let cancelled = false
    api.getGame(id)
      .then((g) => {
        if (cancelled) return
        setGame(g)
        setFlipped(g.summary.playerColor === 'BLACK') // your pieces at the bottom
      })
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [id])

  // 2. Load the latest analysis by the chosen engine (again whenever the engine changes).
  const gameId = game?.summary.id
  useEffect(() => {
    if (gameId === undefined) return
    let cancelled = false
    api.getAnalysis(gameId, engine)
      .then((a) => !cancelled && setAnalysis(a))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [gameId, engine])

  // 3. While an analysis runs, ask the server for progress every second.
  const running = analysis?.status === 'PENDING' || analysis?.status === 'RUNNING'
  useEffect(() => {
    if (!running || gameId === undefined) return
    const timer = setTimeout(() => {
      api.getAnalysis(gameId, engine).then(setAnalysis).catch((e: Error) => setError(e.message))
    }, 1000)
    return () => clearTimeout(timer)
  }, [analysis, running, gameId, engine])

  function chooseEngine(name: EngineName) {
    setEngine(name)
    setDepth(ENGINES[name].defaultDepth)
  }

  // 4. Fetch the legal moves of whatever is on the board, so a dragged piece can be checked instantly.
  useEffect(() => {
    if (!boardFen) return
    let cancelled = false
    api.legalMoves(boardFen).then((m) => !cancelled && setLegal({ fen: boardFen, moves: m })).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [boardFen])

  // 5. While exploring, ask Stockfish about each new position.
  useEffect(() => {
    if (!exploringFen) return
    let cancelled = false
    api.evaluatePosition(exploringFen, 'stockfish', 14)
      .then((e) => !cancelled && setLiveEval({ fen: exploringFen, eval: e }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [exploringFen])

  // 6b. Explain the move on the board (game moves only, not your own lines). Stale answers are dropped.
  const explainPly = explainOn && !variation && game && ply > 0 ? ply : null
  const explainEval = explainPly !== null && analysis?.status === 'DONE' ? analysis.moves.find((m) => m.ply === explainPly) : undefined
  useEffect(() => {
    if (explainPly === null || !game) return
    let current = true
    explainMove(game, explainPly, explainEval)
      .then((data) => { if (current) setExplanation({ ply: explainPly, data }) })
      .catch((e: Error) => { if (current) setExplanation({ ply: explainPly, data: null, error: e.message }) })
    return () => { current = false }
  }, [game, explainPly, explainEval])

  // 6c. A good move: does it threaten something? (A bad move shows the opponent's reply instead: no engine call.)
  const threatPly = !variation && game && ply > 0 ? ply : null
  const threatEval = threatPly !== null && analysis?.status === 'DONE' ? analysis.moves.find((m) => m.ply === threatPly) : undefined
  useEffect(() => {
    if (threatPly === null || !game || !threatEval || !GOOD.includes(threatEval.classification)) return
    let current = true
    const move = game.moves[threatPly - 1]
    findThreat(move.fenAfter, moverOf(threatPly, game.startFen), threatEval, move.san)
      .then((t) => { if (current && t) setThreat({ ply: threatPly, ...t }) })
      .catch(() => {})
    return () => { current = false }
  }, [game, threatPly, threatEval])

  // 6. Keyboard: ← → step (inside the variation if one is open), Home/End jump, Esc leaves the variation.
  useEffect(() => {
    if (!game) return
    const total = game.moves.length
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const [v, p] = stepState(variation, ply, event.key === 'ArrowLeft' ? -1 : 1, total)
        setVariation(v)
        setPly(p)
      } else if (event.key === 'Home' || event.key === 'End') {
        setVariation(null)
        setPly(event.key === 'Home' ? 0 : total)
      } else if (event.key === 'Escape' && variation) {
        setVariation(null)
      } else {
        return
      }
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game, variation, ply])

  // 7. Autoplay: one move per second until the end (or until you pause / open a variation).
  const totalMoves = game?.moves.length ?? 0
  useEffect(() => {
    if (!autoplay || variation) return
    const timer = setTimeout(() => {
      if (ply >= totalMoves) setAutoplay(false)
      else setPly(ply + 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [autoplay, variation, ply, totalMoves])

  async function startAnalysis() {
    if (!game) return
    setStarting(true)
    try {
      setAnalysis(await api.startAnalysis(game.summary.id, engine, depth))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  if (error) return <p className="error">{error} <Link to="/">Back to games</Link></p>
  if (!game) return <p className="muted">Loading game…</p>

  // ---------- everything below is derived from state ----------
  const { summary, moves, startFen } = game
  const total = moves.length
  const fen = boardFen ?? startFen

  /** Jump to a game move (closes any variation). */
  const go = (p: number) => {
    setVariation(null)
    setPly(Math.max(0, Math.min(total, p)))
  }
  const step = (delta: number) => {
    const [v, p] = stepState(variation, ply, delta, total)
    setVariation(v)
    setPly(p)
  }

  const evals = analysis?.status === 'DONE' ? analysis.moves : []
  const evalByPly = new Map(evals.map((e) => [e.ply, e]))
  const currentEval = evalByPly.get(ply)
  const hasEvals = evals.length > 0
  const exploring = variation !== null && variation.index > 0
  const variationEval = exploring && liveEval?.fen === exploringFen ? liveEval.eval : null
  const variationPly = variation ? variation.fromPly + variation.index : ply
  // Retry mode lasts while the board sits on the position before that mistake (moving away ends it).
  const retrying = retry !== null && (variation?.fromPly ?? ply) === retry.ply - 1 ? retry : null

  // Highlight the last move: in the colour of its label once analysed (yellow before). Your own moves: blue.
  let lastMove: string | null = ply > 0 ? moves[ply - 1].uci : null
  let tint = currentEval && !plainHighlight   // the Nordic board keeps its calm blue (the badge still shows the label)
    ? `color-mix(in srgb, ${CLASSIFICATION[currentEval.classification].color} 55%, transparent)` // the label's colour
    : lastMoveColor
  if (exploring) {
    lastMove = variation.moves[variation.index - 1].uci
    tint = 'rgba(90, 160, 255, 0.5)'
  }
  const squareStyles: Record<string, CSSProperties> = lastMove
    ? { [lastMove.slice(0, 2)]: { background: tint }, [lastMove.slice(2, 4)]: { background: tint } }
    : {}

  // Badge on the board: the label of the move that led here, on the square it landed on (like Chess.com).
  const badge = !exploring && currentEval && ply > 0
    ? { square: moves[ply - 1].uci.slice(2, 4), info: CLASSIFICATION[currentEval.classification] }
    : null

  // Green arrow = the engine's best move in the CURRENT position
  // (for game positions it's stored with the next move; for your own line it's the live eval).
  const nextBest = evalByPly.get(ply + 1)
  const bestUci = retrying && (!retrying.verdict || retrying.verdict.kind === 'checking') ? null // don't give the answer away
    : exploring ? variationEval?.bestMoveUci : nextBest?.bestMoveUci
  // Shown only with "Arrows" switched on, except a Retry answer you asked to see.
  const arrowWanted = showArrows || retrying?.verdict?.kind === 'revealed'
  const arrow = (uci: string, color: string) => ({ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color })
  const GREEN = 'rgba(129, 182, 76, 0.85)'
  const RED = 'rgba(230, 80, 60, 0.85)'
  // The review's own arrows, like Chess.com:
  //   bad move  → green = what you should have played, red = how the opponent punishes it
  //   good move → red = what it threatens (if anything)
  const kind = !exploring && !retrying ? currentEval?.classification : undefined
  const reviewArrowList = !reviewArrows || !kind ? []
    : BAD.includes(kind)
      ? [...(currentEval?.bestMoveUci && currentEval.bestMoveUci !== moves[ply - 1].uci ? [arrow(currentEval.bestMoveUci, GREEN)] : []),
         ...(nextBest?.bestMoveUci ? [arrow(nextBest.bestMoveUci, RED)] : [])]
      : threat?.ply === ply ? [arrow(threat.uci, RED)] : []
  // With 💡 Explain on, its arrows (same colours) take over.
  const explained = explanation?.ply === ply && !variation && explainOn ? explanation.data : null
  const arrows = explained
    ? [...(explained.better ? [arrow(explained.better.uci, GREEN)] : []),
       ...(explained.threat ? [arrow(explained.threat.uci, RED)] : [])]
    : reviewArrowList.length ? reviewArrowList
    : bestUci && arrowWanted ? [arrow(bestUci, GREEN)] : []

  // Eval bar: live eval inside your variation, otherwise the stored analysis.
  const barEval = exploring ? (variationEval ? asMoveEval(variationEval, variationPly) : undefined) : currentEval
  const showBar = exploring ? variationEval !== null : hasEvals
  const barPly = exploring ? variationPly : ply

  /** A move you dragged or tapped (already checked against the legal moves by useBoardInput). */
  function playMove(move: LegalMove) {
    if (retrying && !variation && !retrying.verdict) {
      void tryRetry(retrying.ply, move)
      return
    }
    // Played the same move as the real game, from a game position? Just follow the game.
    const atGamePosition = !variation || variation.index === 0
    const gamePly = variation?.fromPly ?? ply
    if (atGamePosition && moves[gamePly]?.uci === move.uci) {
      go(gamePly + 1)
      return
    }
    setVariation(playInVariation(variation, ply, move))
  }

  /** "Best move": go back before move p and play Stockfish's choice there instead, as your own line. */
  async function showBest(p: number) {
    const best = evalByPly.get(p)?.bestMoveUci
    const before = p === 1 ? startFen : moves[p - 2].fenAfter
    const move = best ? (await api.legalMoves(before)).find((m) => m.uci === best) : undefined
    if (!move) return
    setPly(p - 1)
    setVariation({ fromPly: p - 1, moves: [move], index: 1 })
  }

  /** Retry: go back to just before the mistake. */
  function startRetry(p: number) {
    go(p - 1)
    setRetry({ ply: p, verdict: null })
  }

  /** Show your try on the board and let Stockfish judge it. */
  async function tryRetry(p: number, move: LegalMove) {
    setVariation(playInVariation(null, p - 1, move))
    setRetry({ ply: p, verdict: { kind: 'checking', text: '' } })
    let verdict: RetryVerdict
    try {
      verdict = await judgeRetry(game!, evalByPly, p, move)
    } catch (e) {
      verdict = { kind: 'wrong', text: (e as Error).message }
    }
    setRetry((r) => (r?.ply === p ? { ply: p, verdict } : r)) // ignore if you already moved on
  }

  const bottom: Color = flipped ? 'BLACK' : 'WHITE'
  const top: Color = flipped ? 'WHITE' : 'BLACK'

  const strip = (color: Color) => {
    const accuracy = analysis?.status === 'DONE' ? (color === 'WHITE' ? analysis.accuracyWhite : analysis.accuracyBlack) : null
    const gameRating = analysis?.status === 'DONE' ? (color === 'WHITE' ? analysis.ratingWhite : analysis.ratingBlack) : null
    return (
      <PlayerStrip color={color} fen={fen} startFen={startFen}
                   name={color === 'WHITE' ? summary.white : summary.black}
                   rating={color === 'WHITE' ? summary.whiteRating : summary.blackRating}
                   tags={color === summary.playerColor && <span className="tag you">you</span>}
                   right={accuracy !== null && (
                     <span className="strip-scores">
                       {gameRating != null && (
                         <span className="game-rating" title="Estimated strength of this player's play in this game">plays like ~{gameRating}</span>
                       )}
                       <span className="accuracy" title="Accuracy">{accuracy.toFixed(1)}%</span>
                     </span>
                   )} />
    )
  }

  const analysisCard = total > 0 && ( // a pasted FEN has no moves to analyse; drag pieces to explore it instead
    <AnalysisCard analysis={analysis} running={running} starting={starting}
                  engine={engine} setEngine={chooseEngine} depth={depth}
                  setDepth={setDepth} onStart={startAnalysis} startFen={startFen} moves={moves} />
  )

  return (
    <div className="game-layout review-layout">
      {/* ----- left: board ----- */}
      <div className="board-column">
        {strip(top)}
        <div className="board-wrap">
          {showBar && (
            <EvalBar whitePercent={barPly === 0 ? 50 : whiteWinPercent(barEval, barPly, startFen)}
                     label={barPly === 0 ? '0.0' : formatEval(barEval, barPly, startFen)} flipped={flipped} />
          )}
          <BoardFrame flipped={flipped}>
            <div className="board">
              <Chessboard options={{
                id: 'game-board',
                showNotation: false, // the coordinates are drawn outside the board (BoardFrame)
                position: fen,
                boardOrientation: flipped ? 'black' : 'white',
                allowDragging: true,
                canDragPiece: input.canDragPiece,
                onPieceDrag: input.onPieceDrag,           // dots on the legal squares while dragging
                onPieceDragCancel: input.onPieceDragCancel,
                onPieceDrop: input.onPieceDrop,
                onSquareClick: input.onSquareClick,   // tap a piece, then tap where it should go
                onSquareMouseDown: input.onSquareMouseDown, // right-click marks a square, right-drag draws an arrow
                onSquareMouseUp: input.onSquareMouseUp,
                arrows,                                     // right-drag draws your own arrows on top
                squareStyles: { ...squareStyles, ...input.inputStyles },
                animationDurationInMs: 150,
                ...boardColors,
              }} />
              {badge && <MoveBadge square={badge.square} flipped={flipped} {...badge.info} />}
            </div>
          </BoardFrame>
        </div>
        {strip(bottom)}
        {!variation && <p className="hint muted small">Tip: drag a piece, or tap it and then tap a square, to try your own move.</p>}
      </div>

      {/* ----- right: one panel with tabs, like a game screen; the move buttons stay at its bottom ----- */}
      <aside className="side-column">
        <div className="game-panel">
          <div className="panel-header">
            <span aria-hidden="true">⭐</span> Game Review
            <button className={`header-icon ${reviewArrows ? 'on' : ''}`} onClick={() => setReviewArrows(!reviewArrows)}
                    aria-pressed={reviewArrows} title={reviewArrows ? 'Hide the review arrows' : 'Show the review arrows'}>➚</button>
          </div>
          <div className="panel-tabs" role="tablist">
            {([['moves', 'Moves'], ['report', 'Report'], ['info', 'Info']] as const).map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key}
                      className={`panel-tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>

          <div className="panel-body">
            {tab === 'moves' && (
              <>
                {retrying
                  ? <RetryCard ply={retrying.ply} game={game} verdict={retrying.verdict}
                               onTryAgain={() => { setVariation(null); setRetry({ ply: retrying.ply, verdict: null }) }}
                               onReveal={() => { setVariation(null); setRetry({ ply: retrying.ply, verdict: { kind: 'revealed', text: `The best move was ${evalByPly.get(retrying.ply)?.bestMoveSan} (green arrow).` } }) }}
                               onBack={() => { go(retrying.ply); setRetry(null) }} />
                  : variation
                  ? <VariationCard variation={variation} startFen={startFen} evaluation={variationEval} showArrows={showArrows}
                                   onSelect={(index) => setVariation({ ...variation, index })}
                                   onExit={() => setVariation(null)} />
                  : <MoveInsight ply={ply} game={game} evaluation={currentEval} nextBest={nextBest} onRetry={() => startRetry(ply)}
                                 onShowBest={() => void showBest(ply)} onNext={() => step(1)}
                                 explainOn={explainOn} onExplain={() => setExplainOn(!explainOn)}
                                 explanation={explanation?.ply === ply ? explanation : null}
                                 threatSan={threat?.ply === ply ? threat.san : null} />}
                {total > 0 && (
                  <MoveList moves={moves} evals={evalByPly} currentPly={ply} onSelect={go}
                            title={game.opening ?? summary.openingEco} startsWithBlack={startFen.split(' ')[1] === 'b'} />
                )}
                {!hasEvals && analysisCard /* until analysed, the Analyse button lives here too */}
              </>
            )}

            {tab === 'report' && (
              <>
                {analysisCard || <p className="muted small">No moves to review: drag pieces to explore this position.</p>}
                {hasEvals && !retrying && <KeyMoments game={game} evals={evals} onSelect={(p) => { go(p); setTab('moves') }} />}
              </>
            )}

            {tab === 'info' && (
              <div className="game-title">
                <span className={`outcome ${summary.outcome}`}>{summary.outcome === 'UNKNOWN' ? '–' : summary.outcome[0]}</span>
                <div>
                  <strong>{summary.white} vs {summary.black}</strong>
                  <div className="muted small">
                    {/* Only show the parts we know (a pasted FEN has no result, time control or opening). */}
                    {[summary.result !== '*' && summary.result, summary.timeClass, game.opening ?? summary.openingEco,
                      new Date(summary.playedAt).toLocaleDateString(), summary.source === 'PASTED' && 'pasted']
                      .filter(Boolean).join(' · ')}
                    {game.chesscomUrl && <>{' · '}<a href={game.chesscomUrl} target="_blank" rel="noopener noreferrer">Chess.com ↗</a></>}
                  </div>
                </div>
              </div>
            )}
            {tab === 'info' && <AddToCollection gameId={summary.id} />}
          </div>

          {/* The graph sits under the moves, above the buttons, like Chess.com; it can be hidden. */}
          {tab === 'moves' && hasEvals && (showGraph ? (
            <div className="graph-box">
              <EvalGraph evals={evals} startFen={startFen} currentPly={ply} onSelect={go} />
              <button className="link-btn small graph-toggle" onClick={() => setShowGraph(false)}>Hide graph</button>
            </div>
          ) : (
            <button className="link-btn small graph-toggle" onClick={() => setShowGraph(true)}>📈 Show graph</button>
          ))}
          <span className="ply-counter muted small">
            {variation ? `Your line: move ${variation.index} of ${variation.moves.length}` : `Move ${ply} of ${total}`}
          </span>
          <NavButtons onFirst={() => go(0)} onPrev={() => step(-1)} onNext={() => step(1)} onLast={() => go(total)}
                      onPlay={total > 0 ? () => { setVariation(null); if (!autoplay && ply >= total) setPly(0); setAutoplay(!autoplay) } : undefined} playing={autoplay}
                      extra={<>
                        <button className="nav-btn" onClick={() => setFlipped((f) => !f)} title="Flip board" aria-label="Flip board">⇅</button>
                        <button className="nav-btn" onClick={() => navigate(`/play?fen=${encodeURIComponent(fen)}&side=${summary.playerColor}`)}
                                title="Play vs bot from this position" aria-label="Play vs bot from this position">🤖</button>
                      </>} />
        </div>
      </aside>
    </div>
  )
}

/** The box that explains the current move: its verdict and what was better. */
function MoveInsight({ ply, game, evaluation, nextBest, onRetry, onShowBest, onNext, explainOn, onExplain, explanation, threatSan }: {
  ply: number
  threatSan: string | null
  explainOn: boolean
  onExplain: () => void
  explanation: { data: Explanation | null; error?: string } | null
  game: GameDetail
  evaluation: MoveEval | undefined
  nextBest: MoveEval | undefined
  onRetry: () => void
  onShowBest: () => void
  onNext: () => void
}) {
  if (ply === 0) {
    const noMoves = game.moves.length === 0   // a pasted FEN
    return (
      <div className="coach">
        <span className="coach-avatar" aria-hidden="true">♞</span>
        <div className="bubble">
          <strong>{noMoves ? 'Position from FEN' : "Let's review this game!"}</strong>
          <span className="muted">
            {noMoves ? 'Drag a piece to start exploring. Stockfish evaluates every move you try.' : 'Press → or Next to go through the moves.'}
          </span>
        </div>
      </div>
    )
  }
  const move = game.moves[ply - 1]
  const kind = evaluation?.classification
  const why = evaluation ? explain(evaluation, move.uci) : null
  const better = evaluation?.bestMoveSan && evaluation.bestMoveUci !== move.uci

  return (
    <>
      <div className="coach">
        <span className="coach-avatar" aria-hidden="true">♞</span>
        <div className="bubble">
          <div className="bubble-head">
            {kind && <ClassIcon kind={kind} size={20} />}
            <span><strong>{move.san}</strong> {kind ? VERDICT[kind] : ''}</span>
            {evaluation && <span className="eval-chip">{formatEval(evaluation, ply, game.startFen)}</span>}
          </div>
          {why && <span>{why}</span>}
          {better && kind && !['BOOK', 'BRILLIANT', 'GREAT', 'BEST'].includes(kind) && (
            <span>Best was <strong>{evaluation.bestMoveSan}</strong>
              {evaluation.cpLoss ? <span className="muted"> (you lost {(evaluation.cpLoss / 100).toFixed(1)} pawns)</span> : null}
            </span>
          )}
          {threatSan && kind && GOOD.includes(kind) && !explainOn && <span>It threatens <strong>{threatSan}</strong>.</span>}
          {nextBest?.bestMoveSan && kind && BAD.includes(kind) && !explainOn && (
            <span>Now {moverOf(ply + 1, game.startFen) === 'WHITE' ? 'White' : 'Black'} can play <strong>{nextBest.bestMoveSan}</strong>.</span>
          )}
          {!evaluation && <span className="muted">Analyse the game to see how good each move was.</span>}
          {explainOn && (
            explanation === null ? <span className="muted">💡 Looking ahead…</span>
              : explanation.error ? <span className="muted">💡 {explanation.error}</span>
              : explanation.data && (
                <div className="explain">
                  {explanation.data.threat && (
                    <div><span className="explain-dot threat" aria-hidden="true" />{explanation.data.threat.text}
                      <div className="explain-line">{explanation.data.threat.line}</div></div>
                  )}
                  {explanation.data.better && (
                    <div><span className="explain-dot better" aria-hidden="true" />{explanation.data.better.text}
                      <div className="explain-line">{explanation.data.better.line}</div></div>
                  )}
                </div>
              )
          )}
        </div>
      </div>
      <div className="coach-actions">
        <button className={`btn ${explainOn ? 'active' : ''}`} onClick={onExplain} aria-pressed={explainOn}
                title="What happens after this move, and why it's good or bad">💡 Explain</button>
        {better && <button className="btn" onClick={onShowBest}>★ Best move</button>}
        {evaluation?.bestMoveUci && kind && ['MISS', 'MISTAKE', 'BLUNDER'].includes(kind) && (
          <button className="btn" onClick={onRetry}>↻ Retry</button>
        )}
        {ply < game.moves.length && <button className="btn primary" onClick={onNext}>Next →</button>}
      </div>
    </>
  )
}

/** "bxa7 is a great move", "Re1 is a blunder"… */
const VERDICT: Record<string, string> = {
  BOOK: 'is a book move', BRILLIANT: 'is brilliant', GREAT: 'is a great move', BEST: 'is best', GOOD: 'is a good move',
  INACCURACY: 'is an inaccuracy', MISTAKE: 'is a mistake', MISS: 'is a miss', BLUNDER: 'is a blunder',
}

/** Start an analysis, show its progress, then a summary of mistakes per player. */
function AnalysisCard({ analysis, running, starting, engine, setEngine, depth, setDepth, onStart, startFen, moves }: {
  analysis: Analysis | null
  running: boolean
  starting: boolean
  engine: EngineName
  setEngine: (e: EngineName) => void
  depth: number
  setDepth: (d: number) => void
  onStart: () => void
  startFen: string
  moves: MoveView[]
}) {
  const engineLabel = ENGINES[engine].label

  // Switching engine shows that engine's own analysis (or none yet).
  const engineTabs = (
    <div className="engine-tabs" role="tablist" aria-label="Engine">
      {(Object.keys(ENGINES) as EngineName[]).map((name) => (
        <button key={name} role="tab" aria-selected={name === engine}
                className={`engine-tab ${name === engine ? 'active' : ''}`}
                onClick={() => setEngine(name)} disabled={running}>
          {ENGINES[name].label}
        </button>
      ))}
    </div>
  )

  if (analysis && running) {
    const percent = analysis.totalPlies ? Math.round((analysis.analyzedPlies / analysis.totalPlies) * 100) : 0
    return (
      <div className="card compact">
        {engineTabs}
        <strong>{engineLabel} is analysing… </strong>
        <span className="muted small">{analysis.analyzedPlies} / {analysis.totalPlies || '?'} moves (depth {analysis.depth})</span>
        <div className="progress"><div style={{ width: `${percent}%` }} /></div>
      </div>
    )
  }

  const controls = (
    <div className="analyse-controls">
      <select value={depth} onChange={(e) => setDepth(Number(e.target.value))} aria-label="Analysis depth">
        {ENGINES[engine].depths.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
      </select>
      <button className="btn primary" onClick={onStart} disabled={starting}>
        {analysis?.status === 'DONE' ? 'Re-analyse' : `Analyse with ${engineLabel}`}
      </button>
    </div>
  )

  if (analysis?.status !== 'DONE') {
    return (
      <div className="card compact">
        {engineTabs}
        <strong>Engine analysis</strong>
        <span className="muted small">
          {engine === 'my-engine'
            ? 'Your own Java engine: alpha-beta search + piece-square tables. Much weaker than Stockfish. Compare them!'
            : 'Find your best moves, mistakes and blunders.'}
        </span>
        {analysis?.status === 'FAILED' && <span className="error small">Last run failed: {analysis.error}</span>}
        {controls}
      </div>
    )
  }

  // Count verdicts per player.
  const kinds = ['BRILLIANT', 'GREAT', 'BEST', 'BOOK', 'INACCURACY', 'MISTAKE', 'MISS', 'BLUNDER'] as const
  const count = (color: Color, kind: string) =>
    analysis.moves.filter((m) => m.classification === kind && moverOf(m.ply, startFen) === color).length

  return (
    <div className="card compact">
      {engineTabs}
      <strong>Analysis <span className="muted small">{engineLabel} · depth {analysis.depth}</span></strong>
      <table className="summary">
        <thead>
          <tr><th /><th>White</th><th>Black</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Accuracy</td>
            <td><strong>{analysis.accuracyWhite?.toFixed(1) ?? '–'}%</strong></td>
            <td><strong>{analysis.accuracyBlack?.toFixed(1) ?? '–'}%</strong></td>
          </tr>
          <tr className="game-rating-row" title="Estimated from each side's average centipawn loss in this game (see How are moves rated?)">
            <td>Game rating</td>
            <td><span className="rating-box">{analysis.ratingWhite ?? '–'}</span></td>
            <td><span className="rating-box">{analysis.ratingBlack ?? '–'}</span></td>
          </tr>
          {/* Accuracy per phase of the game (see report.ts for where each phase starts). */}
          {PHASES.map((phase) => {
            const white = phaseAccuracy(moves, analysis.moves, startFen, 'WHITE', phase)
            const black = phaseAccuracy(moves, analysis.moves, startFen, 'BLACK', phase)
            if (white === null && black === null) return null
            return (
              <tr key={phase} className="phase-row">
                <td>{phase}</td>
                <td>{white === null ? '–' : `${white.toFixed(0)}%`}</td>
                <td>{black === null ? '–' : `${black.toFixed(0)}%`}</td>
              </tr>
            )
          })}
          {kinds.map((k) => (
            <tr key={k}>
              <td><span style={{ color: CLASSIFICATION[k].color }}>{CLASSIFICATION[k].symbol}</span> {CLASSIFICATION[k].label}</td>
              <td>{count('WHITE', k)}</td>
              <td>{count('BLACK', k)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="rating-help">
        <summary>How are moves rated?</summary>
        <ul>
          <li><Mark kind="BOOK" /> <strong>Book</strong>: a known opening move (from a list of about 3,500 named openings),
            as long as it isn't a mistake.</li>
          <li><Mark kind="BRILLIANT" /> <strong>Brilliant</strong>: a good <em>sacrifice</em>. You gave away at least a piece's
            worth for a pawn (or a rook for a minor piece), it was the best move or within 2% of it, you weren't
            already completely winning, and you're not worse off afterwards.</li>
          <li><Mark kind="GREAT" /> <strong>Great</strong>: the <em>only good move</em>. You found Stockfish's best move while the
            next-best move was at least 15% worse. Simple recaptures don't count.</li>
          <li><Mark kind="BEST" /> <strong>Best</strong>: Stockfish's first choice.</li>
          <li><Mark kind="MISS" /> <strong>Miss</strong>: your opponent just made a mistake (lost 20% or more), and your
            move gave at least 10% of that chance back, though you're still no worse off than before their mistake.</li>
          <li><strong>Good / Inaccuracy / Mistake / Blunder</strong>: how much of your winning chance the move cost:
            under 10% / 10–20% / 20–30% / 30% or more.</li>
        </ul>
        <p className="muted small">
          <strong>Game rating</strong>: roughly how strong the play in <em>this</em> game was, from each side's average
          centipawn loss (rating ≈ 3100 × e<sup>−0.01 × ACPL</sup>, one move counts at most 5 pawns). An estimate of one
          game, not a real rating: it doesn't know the opponent or the clock.
        </p>
        <span className="muted small">Brilliant and Great need Stockfish (it also reports its second-best move).
          Games analysed before this feature: click Re-analyse.</span>
      </details>
      {analysis.engine === 'stockfish' && (
        <Link to="/puzzles" className="small">🧩 Your mistakes from this game are now puzzles: practise them</Link>
      )}
      {controls}
    </div>
  )
}

/** The coloured symbol of a classification, e.g. a teal "!!". */
function Mark({ kind }: { kind: keyof typeof CLASSIFICATION }) {
  const meta = CLASSIFICATION[kind]
  return <span className="badge" style={{ background: meta.color }}>{meta.symbol}</span>
}

/**
 * The round label icon in the corner of a square. It is laid over the board (the
 * board library knows nothing about it): each square is 1/8 = 12.5% of the board,
 * so file a..h and rank 1..8 turn straight into a left/top percentage.
 */
function MoveBadge({ square, flipped, symbol, label, color }: { square: string; flipped: boolean; symbol: string; label: string; color: string }) {
  const file = square.charCodeAt(0) - 97 // a = 0
  const rank = Number(square[1]) - 1     // 1 = 0
  const col = flipped ? 7 - file : file
  const row = flipped ? rank : 7 - rank
  return (
    <span className="move-badge" title={label}
          style={{ left: `${(col + 1) * 12.5}%`, top: `${row * 12.5}%`, background: color }}>
      {symbol || '✓'}
    </span>
  )
}
