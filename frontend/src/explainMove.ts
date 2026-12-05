// "Explain" in the game review: what happens after a move, in words, with the engine's line.
//   threat: the opponent's best reply now (red arrow), and what it wins (material, mate)
//   better: the move you should have played instead (green arrow), and its line
// The words come from simple facts about the engine's line: does it mate, and how much material
// changes hands by the end of it. Stockfish does the chess; this only describes the result.

import { api, type Color, type GameDetail, type MoveEval } from './api'
import { formatScore, moverOf } from './chess'

export interface Explanation {
  threat: { uci: string; text: string; line: string } | null
  better: { uci: string; text: string; line: string } | null
}

const DEPTH = 14
const LINE_PLIES = 6   // how far ahead we look (and show)
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/** Material of one side in a FEN, in pawns. */
function material(fen: string, color: Color): number {
  let sum = 0
  for (const ch of fen.split(' ')[0]) {
    const lower = ch.toLowerCase()
    if (!(lower in VALUE)) continue
    const white = ch !== lower
    if (white === (color === 'WHITE')) sum += VALUE[lower]
  }
  return sum
}

/** My material minus theirs. */
const balance = (fen: string, me: Color) => material(fen, me) - material(fen, me === 'WHITE' ? 'BLACK' : 'WHITE')

/** 3 → "a piece", 9 → "the queen", 2 → "2 pawns"… */
function amount(pawns: number): string {
  if (pawns >= 9) return 'the queen'
  if (pawns >= 5) return pawns === 5 ? 'a rook' : `${pawns} pawns' worth of material`
  if (pawns >= 3) return pawns === 3 ? 'a piece' : `a piece and a pawn`
  return pawns === 1 ? 'a pawn' : `${pawns} pawns`
}

/** SAN moves numbered from a position: "4... Nc6 5. Qd1 cxd4". */
export function numberedFrom(fen: string, san: string[]): string {
  const [, side, , , , full] = fen.split(' ')
  let number = Number(full) || 1
  let white = side !== 'b'
  return san.map((m, i) => {
    const text = white ? `${number}. ${m}` : i === 0 ? `${number}... ${m}` : m
    if (!white) number++
    white = !white
    return text
  }).join(' ')
}

const name = (c: Color) => (c === 'WHITE' ? 'White' : 'Black')

/**
 * Looks up to LINE_PLIES moves ahead from `fen` (optionally starting with `first`) and describes it for `me`.
 * Material is counted at a quiet moment (the next move in the line isn't a capture), so an exchange
 * isn't stopped halfway, and it only counts when Stockfish's score agrees (see `wins`).
 */
async function lookAhead(fen: string, me: Color, first?: string) {
  const [line] = await api.engineLines(fen, DEPTH, 1, first ? [first] : [])
  if (!line || line.uci.length === 0) return null
  const steps = await api.playMoves(fen, line.uci.slice(0, LINE_PLIES + 2))
  let quiet = 0   // plies played at the last quiet moment
  for (let k = 1; k <= steps.length; k++) {
    // Quiet: the line goes on with a non-capture (or really ends here). Past what we played, we can't tell.
    const next = k < steps.length ? steps[k].san : k === line.san.length ? null : line.san[k]
    if (next === undefined) continue
    if (next === null || !next.includes('x')) quiet = k
  }
  const end = quiet ? steps[quiet - 1].fenAfter : fen
  const myScore = line.mate !== null ? (line.mate > 0 ? 1 : -1) * 100000 : (line.cp ?? 0)
  return {
    uci: line.uci[0],
    san: line.san[0],
    line: numberedFrom(fen, line.san.slice(0, Math.min(line.san.length, Math.max(quiet, LINE_PLIES)))),
    gain: balance(end, me) - balance(fen, me),            // material I win (+) or lose (−) by then
    mine: me === 'WHITE' ? myScore : -myScore,            // Stockfish's score from my side, in centipawns
    mate: line.mate,                                      // white's view, like the score
    score: formatScore(line.cp, line.mate),
  }
}

/** "wins a piece" only when Stockfish agrees that side is better by at least about that much. */
const wins = (look: { gain: number; mine: number }) => look.gain >= 1 && look.mine >= look.gain * 60

/** Explains move `ply` of the game (1 = first move). */
export async function explainMove(game: GameDetail, ply: number, evaluation: MoveEval | undefined): Promise<Explanation> {
  const me = moverOf(ply, game.startFen)
  const them: Color = me === 'WHITE' ? 'BLACK' : 'WHITE'
  const move = game.moves[ply - 1]
  const before = ply === 1 ? game.startFen : game.moves[ply - 2].fenAfter

  // 1. The opponent's best reply now.
  let threat: Explanation['threat'] = null
  const reply = await lookAhead(move.fenAfter, them)
  if (reply) {
    const theyMate = reply.mate !== null && (reply.mate > 0) === (them === 'WHITE')
    const text = theyMate
      ? `${name(them)} has checkmate in ${Math.abs(reply.mate!)}, starting with ${reply.san}.`
      : wins(reply)
        ? `${name(them)} plays ${reply.san} and wins ${amount(reply.gain)}.`
        : `${name(them)}'s best reply is ${reply.san} (Stockfish: ${reply.score}).`
    threat = { uci: reply.uci, text, line: reply.line }
  }

  // 2. What you should have played instead (only when your move wasn't the best).
  let better: Explanation['better'] = null
  const best = evaluation?.bestMoveUci
  const bad = evaluation && ['INACCURACY', 'MISTAKE', 'MISS', 'BLUNDER'].includes(evaluation.classification)
  if (best && best !== move.uci && bad) {
    const alt = await lookAhead(before, me, best)
    if (alt) {
      const weMate = alt.mate !== null && (alt.mate > 0) === (me === 'WHITE')
      const text = weMate
        ? `${alt.san} was mate in ${Math.abs(alt.mate!)}.`
        : wins(alt)
          ? `${alt.san} was better: it wins ${amount(alt.gain)}.`
          : `${alt.san} was better (${alt.score} instead of ${reply?.score ?? '?'}).`
      better = { uci: alt.uci, text, line: alt.line }
    }
  }
  return { threat, better }
}

/** Centipawns from one side's view (a mate counts as a huge score), capped so +12 and +25 compare alike. */
function sideScore(cp: number | null, mate: number | null, side: Color): number {
  const white = mate !== null ? (mate > 0 ? 100000 : -100000) : Math.max(-1500, Math.min(1500, cp ?? 0))
  return side === 'WHITE' ? white : -white
}

/**
 * The threat a move creates: what its player would play next if the opponent did nothing
 * (we "pass" by flipping the side to move in the FEN). It's only a threat if that next move is
 * forcing (a capture, check or mate) and would gain at least 1.5 pawns. Not after a check (the king could be taken).
 */
export async function findThreat(fenAfter: string, mover: Color, evalAfter: MoveEval, san: string)
  : Promise<{ uci: string; san: string } | null> {
  if (san.includes('+') || san.includes('#')) return null
  const parts = fenAfter.split(' ')
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  const [line] = await api.engineLines(parts.join(' '), 12, 1)
  if (!line || line.uci.length === 0) return null
  const now = sideScore(evalAfter.evalCp, evalAfter.mateIn, mover)
  const ifPass = sideScore(line.cp, line.mate, mover)
  // A threat is something forcing: a capture, a check or a mate (not a quiet improving move like castling).
  const forcing = /[x+#]/.test(line.san[0]) || line.mate !== null
  return forcing && ifPass - now >= 150 ? { uci: line.uci[0], san: line.san[0] } : null
}
