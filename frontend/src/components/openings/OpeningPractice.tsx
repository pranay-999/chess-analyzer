// Practise one opening line: the app plays the other side's book moves, you have to find
// yours. A wrong move is shown, then you play the right one. At the end you see how
// many mistakes you made; for a repertoire line that decides when it comes back.

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { api, type Color, type LegalMove, type MoveView } from '../../api'
import { useBoardInput } from '../../boardInput'
import { numberedMoves } from '../../chess'
import { play as playSound, soundFor } from '../../sounds'
import { useTheme } from '../../theme'
import BoardFrame from '../BoardFrame'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export interface PracticeTarget {
  san: string[]
  color: Color          // the side YOU play
  name: string | null
  repertoireId?: number // set when practising a saved line: the result updates its schedule
}

export default function OpeningPractice({ target, onDone }: {
  target: PracticeTarget
  onDone: (perfect: boolean) => void // called once at the end (e.g. to refresh the repertoire)
}) {
  const { boardColors, lastMoveColor } = useTheme()
  const [line, setLine] = useState<MoveView[] | null>(null)
  const [done, setDone] = useState(0)            // how many moves of the line are on the board
  const [mistakes, setMistakes] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null) // your last wrong move (SAN), cleared by the right one
  const [legal, setLegal] = useState<{ fen: string; moves: LegalMove[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const myColor = target.color === 'WHITE' ? 'w' : 'b'
  const fen = !line || done === 0 ? START_FEN : line[done - 1].fenAfter
  const finished = line !== null && done >= line.length
  const expected = line && !finished ? line[done] : null
  const myTurn = expected !== null && fen.split(' ')[1] === myColor

  // Load the line's positions once.
  useEffect(() => {
    let cancelled = false
    api.replayOpening(target.san).then((r) => !cancelled && setLine(r.moves)).catch((e: Error) => setError(e.message))
    return () => {
      cancelled = true
    }
  }, [target])

  /**
   * Puts the next move of the line on the board. When that was the last one, report the
   * result (for a repertoire line this sets when it comes back), right here in the event
   * that finished the line rather than in an effect watching for "finished".
   */
  const advance = useCallback((next: number, total: number, mistakeCount: number) => {
    setDone(next)
    if (next < total) return
    const perfect = mistakeCount === 0
    if (target.repertoireId !== undefined) {
      api.practisedRepertoire(target.repertoireId, perfect).catch(() => {}).finally(() => onDone(perfect))
    } else {
      onDone(perfect)
    }
  }, [target, onDone])

  // The opponent's move: played automatically after a short pause.
  useEffect(() => {
    if (!expected || myTurn || !line) return
    const timer = setTimeout(() => {
      playSound(soundFor(expected.san))
      advance(done + 1, line.length, mistakes)
    }, 550)
    return () => clearTimeout(timer)
  }, [expected, myTurn, line, done, mistakes, advance])

  // Your turn: fetch the legal moves so a dragged piece can be checked at once.
  useEffect(() => {
    if (!myTurn) return
    let cancelled = false
    api.legalMoves(fen).then((m) => !cancelled && setLegal({ fen, moves: m })).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [myTurn, fen])

  const input = useBoardInput({
    fen,
    legal: legal && legal.fen === fen ? legal.moves : null,
    enabled: myTurn,
    onMove: (move) => {
      if (!expected || !line) return
      if (move.uci === expected.uci) {
        playSound(soundFor(expected.san))
        setWrong(null)
        advance(done + 1, line.length, mistakes)
      } else {
        if (!wrong) setMistakes(mistakes + 1) // count each position's mistake once
        setWrong(move.san)
      }
    },
  })

  function restart() {
    setDone(0)
    setMistakes(0)
    setWrong(null)
  }

  if (error) return <p className="error">{error}</p>
  if (!line) return <p className="muted">Loading the line…</p>

  // After a wrong move, an arrow shows the book move.
  const arrows = wrong && expected
    ? [{ startSquare: expected.uci.slice(0, 2), endSquare: expected.uci.slice(2, 4), color: 'rgba(46, 157, 79, 0.9)' }]
    : []
  const last = done > 0 ? line[done - 1].uci : null
  const squareStyles: Record<string, CSSProperties> = last
    ? { [last.slice(0, 2)]: { background: lastMoveColor }, [last.slice(2, 4)]: { background: lastMoveColor } }
    : {}
  const yourMoves = line.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === myColor).length

  return (
    <div className="game-layout">
      <div className="board-column">
        <div className="opening-name">
          <strong>{target.name ?? 'Your line'}</strong>
          <span className="tag plain">You play {target.color === 'WHITE' ? 'White' : 'Black'}</span>
        </div>
        <BoardFrame flipped={target.color === 'BLACK'}>
          <div className="board">
            <Chessboard options={{
              id: 'practice-board',
              showNotation: false,
              position: fen,
              boardOrientation: target.color === 'WHITE' ? 'white' : 'black',
              allowDragging: myTurn,
              canDragPiece: input.canDragPiece,
              onPieceDrag: input.onPieceDrag,           // dots on the legal squares while dragging
              onPieceDragCancel: input.onPieceDragCancel,
              onPieceDrop: input.onPieceDrop,
              onSquareClick: input.onSquareClick,
              onSquareMouseDown: input.onSquareMouseDown,
              onSquareMouseUp: input.onSquareMouseUp,
              arrows,
              squareStyles: { ...squareStyles, ...input.inputStyles },
              animationDurationInMs: 200,
              ...boardColors,
            }} />
          </div>
        </BoardFrame>
      </div>

      <aside className="side-column">
        <div className="game-panel">
          <div className="panel-body">
            <div className="coach">
              <span className="coach-avatar" aria-hidden="true">♞</span>
              <div className="bubble">
                {finished ? (
                  <>
                    <strong>{mistakes === 0 ? 'Perfect! You know this line.' : `Line complete with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.`}</strong>
                    <span className="muted">
                      {target.repertoireId === undefined ? 'Play it again until it is automatic.'
                        : mistakes === 0 ? 'It comes back later, each time after a longer break (1, 2, 4, 8… days).'
                        : 'It comes back in a few minutes, so you can fix it while it is fresh.'}
                    </span>
                  </>
                ) : wrong ? (
                  <>
                    <strong>{wrong} is not the book move.</strong>
                    <span>The line continues with <strong>{expected?.san}</strong> (green arrow). Play it to go on.</span>
                  </>
                ) : myTurn ? (
                  <>
                    <strong>Your move</strong>
                    <span className="muted">Find the book move for {target.color === 'WHITE' ? 'White' : 'Black'}.</span>
                  </>
                ) : (
                  <span className="muted">Opponent is playing…</span>
                )}
              </div>
            </div>

            <div className="practice-progress" aria-label="Progress">
              <div style={{ width: `${(done / line.length) * 100}%` }} />
            </div>
            <span className="muted small">
              Move {Math.min(done + 1, line.length)} of {line.length} · your moves: {yourMoves} · mistakes: {mistakes}
            </span>

            <div className="opening-moves">
              <span className="muted small">Line so far</span>
              <div className="small">{numberedMoves(line.slice(0, done).map((m) => m.san)) || '–'}</div>
            </div>

            {finished && (
              <div className="row-buttons">
                <button className="btn primary" onClick={restart}>Practise again</button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
