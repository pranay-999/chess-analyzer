import { useEffect, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { useNavigate, useSearchParams } from 'react-router'
import { api, type BotLevel, type Color, type GameStatus, type LegalMove, type PositionEval } from '../api'
import { formatEval, whiteWinPercent } from '../chess'
import EvalBar from '../components/EvalBar'
import OpeningPicker from '../components/play/OpeningPicker'
import PracticePicker, { type PracticeMode } from '../components/play/PracticePicker'
import { bareSan, bookMoves, leftBookAt, pickBookMove, reachedName, type Trainer } from '../openingTrainer'
import { numberedFromFen, sideToMoveOf, type PracticePick } from '../practice'
import { asMoveEval } from '../variation'
import { newClock, pressClock, remaining, TIME_CONTROLS, type Clock, type TimeControl } from '../clock'
import BoardFrame from '../components/BoardFrame'
import MoveList from '../components/MoveList'
import NavButtons from '../components/NavButtons'
import { rememberBotGame } from '../botGames'
import PlayerStrip from '../components/PlayerStrip'
import { useTheme } from '../theme'
import { useBoardInput } from '../boardInput'
import { useGameEndSound, useLowTimeWarning, useMoveSound } from '../sounds'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const REASONS: Record<Exclude<GameStatus, 'ONGOING'>, string> = {
  CHECKMATE: 'checkmate',
  STALEMATE: 'stalemate',
  THREEFOLD_REPETITION: 'threefold repetition',
  FIFTY_MOVE_RULE: 'the 50-move rule',
  INSUFFICIENT_MATERIAL: 'insufficient material',
}

interface GameEnd {
  result: '1-0' | '0-1' | '1/2-1/2'
  reason: string // "checkmate", "timeout", "resignation", ...
}

/** Everything about the game in progress. Replaced (never mutated) on every change. */
interface BotGame {
  id: number // a new number per game, so a slow bot reply from an OLD game is ignored
  you: Color
  bot: BotLevel
  startFen: string // START_FEN, or a practice position
  assisted: boolean // 🎓 takebacks, hints and the eval bar (no clock)
  practice: PracticePick | null // a practice position (not stored automatically)
  trainer: Trainer | null // "Learn an opening": the opening's lines, which the bot plays from
  moves: LegalMove[]
  clocks: number[] // time left (ms) for the mover after each move: becomes %clk comments in the PGN
  baseSeconds: number | null // starting time per side (for the PGN's TimeControl header); null = no clock
  clock: Clock | null
  end: GameEnd | null
}

const other = (c: Color): Color => (c === 'WHITE' ? 'BLACK' : 'WHITE')
const lossFor = (c: Color): GameEnd['result'] => (c === 'WHITE' ? '0-1' : '1-0')

/** Adds a move (yours or the bot's) and presses the mover's clock. */
function addMove(game: BotGame, move: LegalMove, now: number): BotGame {
  const fen = game.moves.at(-1)?.fenAfter ?? game.startFen
  const mover = sideToMoveOf(fen)
  const clock = game.clock && pressClock(game.clock, mover, now)
  const left = clock ? (mover === 'WHITE' ? clock.white : clock.black) : null
  return { ...game, moves: [...game.moves, move], clocks: left === null ? game.clocks : [...game.clocks, left], clock }
}

/**
 * "/play" — play against a bot.
 * The browser keeps the game and the clocks; for each bot move it sends all the
 * moves to POST /api/bots/move, where the server checks them and replies.
 */
export default function PlayPage() {
  const navigate = useNavigate()
  const [bots, setBots] = useState<BotLevel[]>([])
  const [level, setLevel] = useState(3)
  const [colorChoice, setColorChoice] = useState<Color | 'RANDOM'>('WHITE')
  const [timeControl, setTimeControl] = useState<TimeControl>(TIME_CONTROLS[3])
  const [game, setGame] = useState<BotGame | null>(null)
  const [legal, setLegal] = useState<{ fen: string; moves: LegalMove[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Every finished game is stored by itself: the stored game's id (for "Analyse"), per game.
  const [stored, setStored] = useState<{ gameId: number; id: number } | null>(null)
  // Looking back at an earlier move (‹ ⏮ or a click in the move list): which ply. null = the live position.
  const [viewPly, setViewPly] = useState<number | null>(null)
  // Practice: which setup tab, assisted on/off, the last practice pick (for "Try again"), a hint, the live eval.
  const [params] = useSearchParams()
  const linkedFen = params.get('fen') ?? ''   // "🤖 Play vs bot from here" links here with ?fen=…
  // The menu links straight to a tab (/play?mode=opening) or to an assisted game (/play?assisted=1).
  const [mode, setMode] = useState<'game' | 'opening' | PracticeMode>(() => {
    const wanted = params.get('mode')
    if (wanted === 'opening' || wanted === 'position' || wanted === 'mistakes' || wanted === 'endgames') return wanted
    return linkedFen ? 'position' : 'game'
  })
  const [assisted, setAssisted] = useState(params.get('assisted') === '1')
  const [lastPick, setLastPick] = useState<{ pick: PracticePick | null; trainer: Trainer | null }>({ pick: null, trainer: null })
  // 💡: the engine's best move, or (learning an opening) the book moves; each drawn as an arrow
  const [hint, setHint] = useState<{ fen: string; moves: { uci: string; san: string }[] } | null>(null)
  const [liveEval, setLiveEval] = useState<{ fen: string; eval: PositionEval } | null>(null)
  const { boardColors, lastMoveColor } = useTheme()

  const startFen = game?.startFen ?? START_FEN
  const fen = game?.moves.at(-1)?.fenAfter ?? startFen   // the live position (the game goes on here)
  const total = game?.moves.length ?? 0
  const viewing = viewPly !== null && viewPly < total
  const shownFen = viewing ? (viewPly === 0 ? startFen : game!.moves[viewPly - 1].fenAfter) : fen
  const sideToMove = sideToMoveOf(fen)
  const playing = game !== null && game.end === null
  const yourTurn = playing && sideToMove === game.you
  const botTurn = playing && sideToMove !== game.you
  useMoveSound(game?.moves.length ?? 0, game?.moves.at(-1)?.san) // tock / capture / check…
  useGameEndSound(game?.end != null)

  // Drag or tap to move; only on your turn, and only moves from the server's legal list.
  const input = useBoardInput({
    fen,
    legal: legal && legal.fen === fen ? legal.moves : null,
    enabled: yourTurn && !viewing,   // moves are made on the live position only
    onMove: (move) => setGame((g) => (g ? addMove(g, move, Date.now()) : g)),
    premoveColor: playing && !viewing ? (game.you === 'WHITE' ? 'w' : 'b') : null, // move ahead while the bot thinks
  })

  // ← → Home End step through the moves, during the game or after it (not while typing).
  useEffect(() => {
    if (!game) return
    const last = game.moves.length
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return
      const at = viewPly ?? last
      const to = event.key === 'ArrowLeft' ? at - 1 : event.key === 'ArrowRight' ? at + 1
        : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
      if (to === null) return
      event.preventDefault()
      setViewPly(to >= last ? null : Math.max(0, to))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game, viewPly])

  // The game just ended: store it (Stockfish then reviews it on the server, see AutoAnalysis.java).
  const ended = game?.end != null
  useEffect(() => {
    if (!game || !ended || game.moves.length === 0 || game.practice) return   // practice games: only when you press Analyse
    let cancelled = false
    const forGame = game.id
    setSaving(true)
    api.saveBotGame(toPgn(game), game.you)
      .then((saved) => {
        rememberBotGame(saved.id)
        if (!cancelled) setStored({ gameId: forGame, id: saved.id })
      })
      .catch((e: Error) => !cancelled && setError(`Couldn't save this game: ${e.message}`))
      .finally(() => !cancelled && setSaving(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per finished game
  }, [ended, game?.id])

  // Load the bot list once.
  useEffect(() => {
    api.listBots().then(setBots).catch((e: Error) => setError(e.message))
  }, [])

  // Your turn: fetch the legal moves, so a dropped piece can be checked instantly.
  useEffect(() => {
    if (!yourTurn) return
    let cancelled = false
    api.legalMoves(fen).then((m) => !cancelled && setLegal({ fen, moves: m })).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [yourTurn, fen])

  // Bot's turn: ask the server. (Also detects when YOUR move just ended the game.)
  const gameId = game?.id
  const movesKey = game?.moves.map((m) => m.uci).join(' ') ?? ''
  useEffect(() => {
    if (!botTurn || !game) return
    let cancelled = false
    const forGame = game.id
    const asked = game.moves.length

    // Learning an opening: while its lines go on, the bot plays one of their moves (random, weighted
    // by how many lines use it, so you meet the variations), after a short pause like a real reply.
    const bookSan = game.trainer ? pickBookMove(game.trainer, game.moves.map((m) => m.san)) : null
    if (bookSan) {
      const timer = setTimeout(() => {
        api.legalMoves(fen).then((moves) => {
          const move = moves.find((m) => bareSan(m.san) === bookSan)
          if (cancelled || !move) return
          setGame((g) => (!g || g.id !== forGame || g.end || g.moves.length !== asked ? g : addMove(g, move, Date.now())))
        }).catch((e: Error) => !cancelled && setError(e.message))
      }, 450)
      return () => {
        cancelled = true
        clearTimeout(timer)
      }
    }

    api.botMove(game.bot.level, game.moves.map((m) => m.uci), game.startFen === START_FEN ? undefined : game.startFen)
      .then((reply) => {
        if (cancelled) return
        setGame((g) => {
          // A newer game, already over (e.g. on time), or the moves changed meanwhile (a takeback): ignore.
          if (!g || g.id !== forGame || g.end || g.moves.length !== asked) return g
          let next = reply.move ? addMove(g, reply.move, Date.now()) : g
          if (reply.status !== 'ONGOING') {
            next = { ...next, end: { result: reply.result as GameEnd['result'], reason: REASONS[reply.status] } }
          }
          return next
        })
      })
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the position changes
  }, [botTurn, gameId, movesKey])

  // Clock: redraw 5x per second, and end the game when the side to move runs out of time.
  useEffect(() => {
    if (!playing || !game?.clock) return
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      setGame((g) => {
        if (!g || !g.clock || g.end) return g
        const toMove = sideToMoveOf(g.moves.at(-1)?.fenAfter ?? g.startFen)
        if (remaining(g.clock, toMove, toMove, t) > 0) return g   // same object = React skips the update
        const flagged = toMove === 'WHITE' ? { ...g.clock, white: 0 } : { ...g.clock, black: 0 }
        return { ...g, clock: flagged, end: { result: lossFor(toMove), reason: 'timeout' } }
      })
    }, 200)
    return () => clearInterval(timer)
  }, [playing, game?.clock, gameId])

  // Assisted games: Stockfish's evaluation of the live position, for the eval bar.
  const evalWanted = game?.assisted ? fen : null
  useEffect(() => {
    if (!evalWanted) return
    let cancelled = false
    api.evaluatePosition(evalWanted, 'stockfish', 12)
      .then((e) => !cancelled && setLiveEval({ fen: evalWanted, eval: e }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [evalWanted])

  /** Learn an opening: load its lines, then a game from the start where the bot plays them. */
  async function startOpening(name: string, you: Color) {
    try {
      const lines = await api.openingFamily(name)
      if (lines.length === 0) throw new Error(`No lines found for ${name}`)
      start({ fen: START_FEN, label: `Learn: ${name}`, you,
        note: `The bot plays the ${name} and its variations (${lines.length} lines). Play the book moves on your side; 💡 shows them.` },
      { name, lines: lines.map((l) => ({ name: l.name, san: l.san })) })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  /** A new game: a normal one, or (pick) a practice position, where you play the side to move with no clock. */
  function start(pick: PracticePick | null = null, trainer: Trainer | null = null) {
    const bot = bots.find((b) => b.level === level)
    if (!bot) return
    const you: Color = pick ? (pick.you ?? sideToMoveOf(pick.fen))
      : colorChoice === 'RANDOM' ? (Math.random() < 0.5 ? 'WHITE' : 'BLACK') : colorChoice
    const timed = !pick && !assisted   // practice and assisted games have no clock
    const t = Date.now()
    setError(null)
    setNow(t)
    setViewPly(null)
    setHint(null)
    setLastPick({ pick, trainer })
    setGame({ id: t, you, bot, startFen: pick?.fen ?? START_FEN, assisted: assisted || pick !== null, practice: pick, trainer,
      moves: [], clocks: [], baseSeconds: timed && timeControl.minutes !== null ? timeControl.minutes * 60 : null,
      clock: timed ? newClock(timeControl, t) : null, end: null })
  }

  /** Assisted: take back your last move (and the bot's answer). In practice, also after the game ended. */
  function takeback() {
    setGame((g) => {
      if (!g) return g
      const moverOf = (i: number) => sideToMoveOf(i === 0 ? g.startFen : g.moves[i - 1].fenAfter)   // who played move i+1
      let k = g.moves.length
      if (k > 0 && moverOf(k - 1) !== g.you) k--   // the bot's last move
      if (k > 0 && moverOf(k - 1) === g.you) k--   // your move before it
      return { ...g, moves: g.moves.slice(0, k), clocks: g.clocks.slice(0, k), end: null }
    })
    setHint(null)
    setViewPly(null)
  }

  /** Assisted: Stockfish's best move for you here, as an arrow. Learning an opening: its book moves instead. */
  async function showHint() {
    const book = game?.trainer ? bookMoves(game.trainer, game.moves.map((m) => m.san)).slice(0, 3) : []
    if (book.length > 0) {
      const moves = await api.legalMoves(fen)
      const found = book.map(([san]) => moves.find((m) => bareSan(m.san) === san)).filter((m) => m !== undefined)
      setHint({ fen, moves: found.map((m) => ({ uci: m.uci, san: m.san })) })
      return
    }
    const [line] = await api.engineLines(fen, 14, 1)
    if (line?.uci[0]) setHint({ fen, moves: [{ uci: line.uci[0], san: line.san[0] }] })
  }

  function resign() {
    setGame((g) => (g && !g.end ? { ...g, end: { result: lossFor(g.you), reason: 'resignation' } } : g))
  }

  const storedId = stored && game && stored.gameId === game.id ? stored.id : null
  /** Opens the stored game in the review (a practice game is stored now, when you ask). */
  async function analyse() {
    if (storedId !== null) {
      navigate(`/games/${storedId}`)
      return
    }
    if (!game?.end) return
    setSaving(true)
    try {
      const saved = await api.saveBotGame(toPgn(game), game.you)
      rememberBotGame(saved.id)
      navigate(`/games/${saved.id}`)
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }
  const goal = game?.end && game.practice?.goal ? goalReached(game.end, game.you, game.practice.goal) : null

  // ---------- drawing ----------
  const you = game?.you ?? (colorChoice === 'BLACK' ? 'BLACK' : 'WHITE')
  const shownPly = viewing ? viewPly : total
  const lastMove = shownPly > 0 ? game?.moves[shownPly - 1].uci : undefined
  const goTo = (p: number) => setViewPly(p >= total ? null : Math.max(0, p))
  const squareStyles: Record<string, CSSProperties> = lastMove
    ? { [lastMove.slice(0, 2)]: { background: lastMoveColor }, [lastMove.slice(2, 4)]: { background: lastMoveColor } }
    : {}
  const hintArrow = hint && hint.fen === fen && !viewing
    ? hint.moves.map((m, i) => ({ startSquare: m.uci.slice(0, 2), endSquare: m.uci.slice(2, 4), color: `rgba(129, 182, 76, ${i === 0 ? 0.9 : 0.5})` }))
    : []
  // Learning an opening: which line we're in, or where (and how) the game left the book.
  const sans = game?.moves.map((m) => m.san) ?? []
  const trainerStatus = game?.trainer ? (() => {
    const left = leftBookAt(game.trainer, sans)
    const reached = reachedName(game.trainer, sans)
    if (left) {
      const yours = sideToMoveOf(left.ply === 1 ? game.startFen : game.moves[left.ply - 2].fenAfter) === game.you
      const number = `${Math.ceil(left.ply / 2)}${left.ply % 2 === 1 ? '.' : '...'}`
      return { ok: false, text: yours
        ? `You left the book at ${number} ${sans[left.ply - 1]}. The ${game.trainer.name} goes ${left.book.slice(0, 3).join(', ')}. Take back and try again, or play on.`
        : `Out of the book lines now: play on against the bot.` }
    }
    const more = bookMoves(game.trainer, sans).length
    return { ok: true, text: `${reached ? `📖 ${reached}` : `📖 ${game.trainer.name}`}${more ? ' · in book' : ' · the lines end here: play on!'}` }
  })() : null
  const barEval = game?.assisted && liveEval?.fen === fen ? asMoveEval(liveEval.eval, 1) : null

  return (
    <div className="game-layout">
      <div className="board-column">
        <PlayerRow name={game ? `${game.bot.name} (bot)` : 'Bot'} rating={game ? `~${game.bot.approxElo}` : undefined}
                   color={other(you)} game={game} fen={shownFen} sideToMove={sideToMove} now={now} thinking={botTurn} />
        <div className="board-wrap">
        {barEval && (
          <EvalBar whitePercent={whiteWinPercent(barEval, 1, START_FEN)} label={formatEval(barEval, 1, START_FEN)} flipped={you !== 'WHITE'} />
        )}
        <BoardFrame flipped={you !== 'WHITE'}>
          <div className="board">
            <Chessboard options={{
              id: 'play-board',
              showNotation: false, // coordinates are drawn outside (BoardFrame)
              position: shownFen,
              boardOrientation: you === 'WHITE' ? 'white' : 'black',
              allowDragging: playing && !viewing,
              canDragPiece: input.canDragPiece,
              onPieceDrag: input.onPieceDrag,           // dots on the legal squares while dragging
              onPieceDragCancel: input.onPieceDragCancel,
              onPieceDrop: input.onPieceDrop,
              onSquareClick: input.onSquareClick,   // tap a piece, then tap where it should go
              onSquareMouseDown: input.onSquareMouseDown, // right-click marks a square, right-drag draws an arrow
              onSquareMouseUp: input.onSquareMouseUp,
              squareStyles: { ...squareStyles, ...input.inputStyles },
              arrows: hintArrow,
              animationDurationInMs: 150,
              ...boardColors,
            }} />
          </div>
        </BoardFrame>
        </div>
        <PlayerRow name="You" color={you} game={game} fen={shownFen} sideToMove={sideToMove} now={now} thinking={false} />
      </div>

      <aside className="side-column">
        {error && <p className="error">{error}</p>}

        {!playing && (
          <div className="card compact">
            {game?.end && <ResultBanner end={game.end} you={game.you} />}
            {goal !== null && (
              <div className={`goal-banner ${goal ? 'win' : 'loss'}`}>
                {goal ? '🎯 Goal reached! Well done.' : `Goal: ${game!.practice!.goal === 'win' ? 'win' : 'hold the draw'}. Take back or try again.`}
              </div>
            )}
            {game?.end && storedId !== null && (
              <span className="muted small">✓ Saved to your bot games (My games). Stockfish is reviewing it.</span>
            )}
            {game?.end && (
              <div className="analyse-controls">
                <button className="btn primary" onClick={() => void analyse()} disabled={saving || (!game.practice && storedId === null)}
                        title={saving ? 'Saving the game…' : undefined}>Analyse this game</button>
                {game.practice
                  ? <button className="btn" onClick={() => start(lastPick.pick, lastPick.trainer)}>↻ {game.trainer ? 'Another variation' : 'Try again'}</button>
                  : <button className="btn" onClick={() => start()}>Rematch</button>}
                {game.practice && <button className="btn" onClick={takeback}>↶ Take back</button>}
              </div>
            )}

            <strong className="setup-title">{game ? 'New game' : 'Play against a bot'}</strong>
            <div className="segmented wrap practice-tabs">
              {([['game', '♟ Game'], ['opening', '📖 Learn an opening'], ['position', '📋 From position'], ['mistakes', '❌ My mistakes'], ['endgames', '🏁 Endgames']] as const).map(([key, label]) => (
                <button key={key} className={`seg ${mode === key ? 'active' : ''}`} onClick={() => setMode(key)}>{label}</button>
              ))}
            </div>
            <div className="bot-grid">
              {bots.map((b) => (
                <button key={b.level} className={`bot-card ${b.level === level ? 'active' : ''}`} onClick={() => setLevel(b.level)}>
                  <span className="bot-name">{b.name}</span>
                  <span className="muted small">~{b.approxElo}</span>
                </button>
              ))}
            </div>
            <span className="muted small">{bots.find((b) => b.level === level)?.description}</span>

            {mode === 'opening' && <OpeningPicker onStart={(name, you) => void startOpening(name, you)} />}
            {mode !== 'game' && mode !== 'opening' && (
              <PracticePicker mode={mode} initialFen={linkedFen} onPick={(pick) => start(pick)}
                              initialSide={params.get('side') === 'BLACK' ? 'BLACK' : params.get('side') === 'WHITE' ? 'WHITE' : undefined} />
            )}
            {mode === 'game' && (<>
            <label className="switch assisted-switch" title="Take back moves, ask for a hint, see the evaluation bar. No clock.">
              <input type="checkbox" checked={assisted} onChange={(e) => setAssisted(e.target.checked)} />
              <span>🎓 Assisted (takebacks, hints, eval bar, no clock)</span>
            </label>
            <div className="setup-row">
              <span className="muted small">Play as</span>
              <div className="segmented">
                {(['WHITE', 'RANDOM', 'BLACK'] as const).map((c) => (
                  <button key={c} className={`seg ${colorChoice === c ? 'active' : ''}`} onClick={() => setColorChoice(c)}>
                    {c === 'WHITE' ? 'White' : c === 'BLACK' ? 'Black' : 'Random'}
                  </button>
                ))}
              </div>
            </div>
            {!assisted && <div className="setup-row">
              <span className="muted small">Time</span>
              <div className="segmented wrap">
                {TIME_CONTROLS.map((tc) => (
                  <button key={tc.label} className={`seg ${timeControl === tc ? 'active' : ''}`} onClick={() => setTimeControl(tc)}>
                    {tc.label}
                  </button>
                ))}
              </div>
            </div>}
            <button className="btn primary" onClick={() => start()} disabled={bots.length === 0}>Start game</button>
            </>)}
          </div>
        )}

        {/* The game panel: who you're playing, the moves, and Resign at the bottom. */}
        {game && (
          <div className="game-panel">
            <div className="panel-tabs"><span className="panel-tab active">
              {game.practice ? `${game.practice.label} · vs ${game.bot.name}` : `vs ${game.bot.name}`}{game.assisted && !game.practice ? ' · 🎓 assisted' : ''}
            </span></div>
            <div className="panel-body">
              {game.practice?.note && <span className="practice-note small">{game.practice.note}</span>}
              {trainerStatus && <span className={`trainer-status small ${trainerStatus.ok ? 'ok' : 'off'}`}>{trainerStatus.text}</span>}
              {playing && (
                <span className="muted small">{yourTurn ? 'Your move: drag or tap a piece. You can pre-move while the bot thinks.' : `${game.bot.name} is thinking…`}</span>
              )}
              {game.moves.length > 0
                ? <MoveList moves={game.moves.map((m, i) => ({ ...m, ply: i + 1 }))} evals={new Map()}
                            currentPly={shownPly} onSelect={goTo} startsWithBlack={sideToMoveOf(game.startFen) === 'BLACK'} />
                : <span className="muted small">No moves yet.</span>}
              {viewing && (
                <button className="btn back-to-game" onClick={() => setViewPly(null)}>
                  {yourTurn ? '⚠ Your move! Back to the game ⏭' : 'Back to the game ⏭'}
                </button>
              )}
            </div>
            {game.moves.length > 0 && (
              <NavButtons onFirst={() => goTo(0)} onPrev={() => goTo(shownPly - 1)} onNext={() => goTo(shownPly + 1)}
                          onLast={() => setViewPly(null)} />
            )}
            {playing && (
              <div className="panel-actions">
                {game.assisted && (
                  <>
                    <button className="btn" onClick={() => void showHint()} disabled={!yourTurn || viewing}
                            title={game.trainer ? 'The book moves here' : "Stockfish's best move for you here"}>
                      💡 Hint{hint && hint.fen === fen ? `: ${hint.moves.map((m) => m.san).join(', ')}` : ''}</button>
                    <button className="btn" onClick={takeback} disabled={total === 0}>↶ Take back</button>
                  </>
                )}
                <button className="btn" onClick={resign}>⚑ Resign</button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  )
}

/** Name + clock above/below the board (a component, so it can use the low-time hook). */
function PlayerRow({ name, rating, color, game, fen, sideToMove, now, thinking }: {
  name: string
  rating?: string
  color: Color
  game: BotGame | null
  fen: string
  sideToMove: Color
  now: number
  thinking: boolean
}) {
  const running = game !== null && game.end === null && sideToMove === color
  const ms = game?.clock ? remaining(game.clock, color, game.end ? other(color) : sideToMove, game.end ? game.clock.runningSince : now) : null
  useLowTimeWarning(game?.you === color ? ms : null, running) // beeps under 10 s, your clock only
  return (
    <PlayerStrip name={name} rating={rating} color={color} fen={fen} startFen={game?.startFen} clockMs={ms} running={running}
                 tags={thinking && <span className="spinner" />} />
  )
}

/** Did a drill reach its goal? A win always counts; for a "hold the draw" drill a draw is enough. */
function goalReached(end: GameEnd, you: Color, want: 'win' | 'draw'): boolean {
  const won = end.result !== '1/2-1/2' && (end.result === '1-0') === (you === 'WHITE')
  return won || (want === 'draw' && end.result === '1/2-1/2')
}

function ResultBanner({ end, you }: { end: GameEnd; you: Color }) {
  const draw = end.result === '1/2-1/2'
  const won = !draw && (end.result === '1-0') === (you === 'WHITE')
  const text = draw ? `Draw by ${end.reason}` : won ? `You won by ${end.reason}` : `You lost by ${end.reason}`
  return <div className={`result-banner ${draw ? 'draw' : won ? 'win' : 'loss'}`}>{text} <span>{end.result}</span></div>
}

/** Turns the finished game into PGN text, so it can be stored and analysed like any other game. */
/** 298_200 ms -> "0:04:58.2", the format of PGN %clk comments. */
function formatClk(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100)
  const s = Math.floor(tenths / 10)
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${tenths % 10}`
}

function toPgn(game: BotGame): string {
  const botName = `${game.bot.name} (bot)`
  const white = game.you === 'WHITE' ? 'You' : botName
  const black = game.you === 'BLACK' ? 'You' : botName
  const d = new Date()
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
  const botElo = String(game.bot.approxElo)
  const headers = [
    ['Event', game.practice ? `Practice vs bot: ${game.practice.label}` : game.assisted ? 'Assisted game vs bot' : 'Game vs bot'],
    ['Date', date], ['White', white], ['Black', black],
    ...(game.startFen !== START_FEN ? [['SetUp', '1'], ['FEN', game.startFen]] : []),
    ['Result', game.end!.result], ['Termination', game.end!.reason],
    [game.you === 'WHITE' ? 'BlackElo' : 'WhiteElo', botElo],
    ...(game.clock && game.baseSeconds !== null ? [['TimeControl', `${game.baseSeconds}+${game.clock.increment / 1000}`]] : []),
  ].map(([k, v]) => `[${k} "${v}"]`).join('\n')
  // "1. e4 {[%clk 0:04:58.2]} e5 {[%clk 0:04:59.0]} …": the review reads these to show time per move.
  const clk = (i: number) => (game.clocks[i] === undefined ? '' : ` {[%clk ${formatClk(game.clocks[i])}]}`)
  const moves = numberedFromFen(game.startFen, game.moves.map((m) => m.san), clk)
  return `${headers}\n\n${moves} ${game.end!.result}\n`
}
