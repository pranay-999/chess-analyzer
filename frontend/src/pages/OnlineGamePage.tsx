import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type Color, type LegalMove, type OnlineGame } from '../api'
import { useAuth } from '../auth'
import { timeLabel } from '../clock'
import BoardFrame from '../components/BoardFrame'
import MoveList from '../components/MoveList'
import PlayerStrip from '../components/PlayerStrip'
import { useTopic } from '../live'
import { useTheme } from '../theme'
import { useBoardInput } from '../boardInput'
import { useGameEndSound, useLowTimeWarning, useMoveSound } from '../sounds'

/**
 * "/online/:id" — a live game. The SERVER owns the game: we send a move with a POST,
 * and everyone (us, the opponent, spectators) receives the new state over the
 * WebSocket on /topic/games/{id}. The page just draws the latest state.
 */
export default function OnlineGamePage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  // The game plus WHEN we received it: the clocks count down from that moment.
  const [state, setState] = useState<{ game: OnlineGame; receivedAt: number } | null>(null)
  const [legal, setLegal] = useState<{ fen: string; moves: LegalMove[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [boardKey, setBoardKey] = useState(0) // bump to reset the board after a rejected move
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const { boardColors, lastMoveColor } = useTheme()

  const receive = useCallback((game: OnlineGame) => setState({ game, receivedAt: Date.now() }), [])
  const reload = useCallback(() => {
    api.onlineGame(id).then(receive).catch((e: Error) => setError(e.message))
  }, [id, receive])

  useEffect(reload, [reload])
  useTopic<OnlineGame>(`/topic/games/${id}`, receive, reload) // live updates (and re-fetch after reconnecting)

  const game = state?.game
  const you: Color | null = !game || !user ? null
    : game.white?.username === user.username ? 'WHITE'
      : game.black?.username === user.username ? 'BLACK' : null
  const yourTurn = game?.status === 'ACTIVE' && you === game.sideToMove
  useMoveSound(game?.moves.length ?? 0, game?.moves.at(-1)?.san) // also plays your opponent's moves
  useGameEndSound(game?.status === 'FINISHED')

  // Legal moves for a dropped piece, fetched when it's our turn.
  const fen = game?.fen
  useEffect(() => {
    if (!yourTurn || !fen) return
    let cancelled = false
    api.legalMoves(fen).then((m) => !cancelled && setLegal({ fen, moves: m })).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [yourTurn, fen])

  // Redraw the clocks 5x per second while one is running.
  const ticking = game?.clockRunning ?? false
  useEffect(() => {
    if (!ticking) return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [ticking])

  // Drag or tap to move: only on your turn (hooks must run before the early returns below).
  const input = useBoardInput({
    fen: game?.fen ?? '',
    legal: legal && legal.fen === game?.fen ? legal.moves : null,
    enabled: yourTurn,
    onMove: (move) => sendMove(move),
    premoveColor: game?.status === 'ACTIVE' && you ? (you === 'WHITE' ? 'w' : 'b') : null, // move ahead while they think
  })

  if (error && !game) return <p className="error">{error} <Link to="/online">Back to the lobby</Link></p>
  if (!game || !state) return <p className="muted">Loading game…</p>

  /** Sends your move to the server; the new state comes back (and to your opponent via the WebSocket). */
  function sendMove(move: LegalMove) {
    api.moveOnline(game!.id, move.uci).then(receive).catch((e: Error) => {
      setError(e.message) // e.g. "It's not your turn" or you just ran out of time
      setBoardKey((k) => k + 1) // put the piece back
      reload()
    })
  }

  async function act(action: () => Promise<OnlineGame>) {
    try {
      setError(null)
      receive(await action())
    } catch (e) {
      setError((e as Error).message)
    }
  }

  /** Remaining time for a side right now: the server's value minus what passed since we received it. */
  const clockOf = (color: Color): number | null => {
    const ms = color === 'WHITE' ? game.whiteMs : game.blackMs
    if (ms === null || game.status === 'WAITING') return ms
    return game.clockRunning && game.sideToMove === color ? ms - (now - state.receivedAt) : ms
  }

  const bottom: Color = you ?? 'WHITE'
  const top: Color = bottom === 'WHITE' ? 'BLACK' : 'WHITE'
  const lastMove = game.moves.at(-1)?.uci
  const squareStyles: Record<string, CSSProperties> = lastMove
    ? { [lastMove.slice(0, 2)]: { background: lastMoveColor }, [lastMove.slice(2, 4)]: { background: lastMoveColor } }
    : {}
  const inviteLink = `${location.origin}/online/${game.id}`
  const isCreator = user?.username === game.creator

  return (
    <div className="game-layout">
      <div className="board-column">
        <PlayerRow color={top} game={game} ms={clockOf(top)} mine={top === you} />
        <BoardFrame flipped={bottom !== 'WHITE'}>
          <div className="board">
            <Chessboard key={boardKey} options={{
              id: 'online-board',
              showNotation: false, // coordinates are drawn outside (BoardFrame)
              position: game.fen,
              boardOrientation: bottom === 'WHITE' ? 'white' : 'black',
              allowDragging: game.status === 'ACTIVE' && you !== null,
              canDragPiece: input.canDragPiece,
              onPieceDrag: input.onPieceDrag,           // dots on the legal squares while dragging
              onPieceDragCancel: input.onPieceDragCancel,
              onPieceDrop: input.onPieceDrop,
              onSquareClick: input.onSquareClick,   // tap a piece, then tap where it should go
              onSquareMouseDown: input.onSquareMouseDown, // right-click marks a square, right-drag draws an arrow
              onSquareMouseUp: input.onSquareMouseUp,
              squareStyles: { ...squareStyles, ...input.inputStyles },
              animationDurationInMs: 150,
              ...boardColors,
            }} />
          </div>
        </BoardFrame>
        <PlayerRow color={bottom} game={game} ms={clockOf(bottom)} mine={bottom === you} />
      </div>

      <aside className="side-column">
        <div className="game-panel">
          <div className="panel-tabs"><span className="panel-tab active">Online game · {timeLabel(game.initialMs, game.incrementMs)}</span></div>
          <div className="panel-body">
            {game.status === 'WAITING' && isCreator && (
              <>
                <span className="muted small"><span className="spinner inline" /> Waiting for an opponent. Send them this link:</span>
                <div className="invite">
                  <input readOnly value={inviteLink} onFocus={(e) => e.target.select()} aria-label="Invite link" />
                  <button className="btn" onClick={() => { void navigator.clipboard?.writeText(inviteLink); setCopied(true) }}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <button className="btn" onClick={() => act(() => api.cancelOnline(game.id))}>Cancel game</button>
              </>
            )}
            {game.status === 'WAITING' && !isCreator && (
              <>
                <span className="muted small">{game.creator} is waiting for an opponent.</span>
                <button className="btn primary" onClick={() => act(() => api.joinOnline(game.id))}>
                  Join as {game.white ? 'Black' : 'White'}
                </button>
              </>
            )}
            {game.status === 'ACTIVE' && (
              <>
                <span className="muted small">
                  {you === null ? 'You are watching.' : yourTurn ? 'Your move: drag or tap a piece.' : 'Waiting for your opponent…'}
                </span>
              </>
            )}
            {game.status === 'FINISHED' && (
              <>
                <OnlineResult game={game} you={you} />
                {game.analysisGameId && (
                  <button className="btn primary" onClick={() => navigate(`/games/${game.analysisGameId}`)}>Analyse this game</button>
                )}
                <Link to="/online" className="btn">Back to the lobby</Link>
              </>
            )}
            {game.status === 'ABORTED' && (
              <>
                <span>This game was cancelled.</span>
                <Link to="/online" className="btn">Back to the lobby</Link>
              </>
            )}
            {error && <span className="error small">{error}</span>}
            {game.moves.length > 0 && (
              <MoveList moves={game.moves.map((m, i) => ({ ...m, ply: i + 1 }))} evals={new Map()}
                        currentPly={game.moves.length} onSelect={() => {}} />
            )}
          </div>
          {game.status === 'ACTIVE' && you && (
            <div className="panel-actions">
              <button className="btn" onClick={() => act(() => api.resignOnline(game.id))}>⚑ Resign</button>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}

function PlayerRow({ color, game, ms, mine }: { color: Color; game: OnlineGame; ms: number | null; mine: boolean }) {
  const player = color === 'WHITE' ? game.white : game.black
  const running = game.clockRunning && game.sideToMove === color
  useLowTimeWarning(mine ? ms : null, running) // beeps under 10 s, your clock only
  return (
    <PlayerStrip name={player?.username ?? 'Waiting…'} color={color} fen={game.fen} clockMs={ms} running={running}
                 tags={<>{player?.guest && <span className="tag plain">guest</span>}{mine && <span className="tag you">you</span>}</>} />
  )
}

function OnlineResult({ game, you }: { game: OnlineGame; you: Color | null }) {
  const draw = game.result === '1/2-1/2'
  const whiteWon = game.result === '1-0'
  const text = draw ? `Draw by ${game.reason}`
    : you === null ? `${whiteWon ? 'White' : 'Black'} won by ${game.reason}`
      : (whiteWon === (you === 'WHITE')) ? `You won by ${game.reason}` : `You lost by ${game.reason}`
  const tone = draw || you === null ? 'draw' : whiteWon === (you === 'WHITE') ? 'win' : 'loss'
  return <div className={`result-banner ${tone}`}>{text} <span>{game.result}</span></div>
}
