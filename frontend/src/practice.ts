// Practice with a bot: starting positions other than the normal start.
//   - any position (a FEN, or "play from here" on the analysis board / review page)
//   - your mistakes: the position before a mistake in one of your analysed games
//   - endgame drills: classic positions to win (or hold) against the bot

import type { Color } from './api'

/** What a practice game starts from, and (for drills) what counts as success. */
export interface PracticePick {
  fen: string
  label: string             // shown above the moves, e.g. "Endgame: King and queen vs king"
  goal?: 'win' | 'draw'     // drills: win it / hold the draw
  note?: string             // e.g. "In the game you played Nd3??"
  you?: Color               // default: the side to move
}

export interface Drill extends PracticePick {
  title: string
  difficulty: 1 | 2 | 3
  hint: string
}

/** Classic endgames. Each FEN was checked to be legal (see docs/PHASE-37-practice.md). */
export const DRILLS: Drill[] = [
  { title: 'Queen vs king', difficulty: 1, goal: 'win', label: 'Endgame: King and queen vs king',
    fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1',
    hint: 'Use the queen to box the king in (a knight\'s move away), then bring your king up. Watch out for stalemate!' },
  { title: 'Two rooks (the ladder)', difficulty: 1, goal: 'win', label: 'Endgame: Two rooks vs king',
    fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
    hint: 'The rooks take turns checking the king up the board, one rank at a time.' },
  { title: 'Rook vs king', difficulty: 2, goal: 'win', label: 'Endgame: King and rook vs king',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    hint: 'Cut the king off with the rook, bring your king opposite theirs, then check from the side.' },
  { title: 'King and pawn', difficulty: 2, goal: 'win', label: 'Endgame: King and pawn vs king',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    hint: 'Your king in front of the pawn on the 6th rank always wins. Use the opposition; don\'t stalemate.' },
  { title: 'Lucena position', difficulty: 3, goal: 'win', label: 'Endgame: Lucena (rook and pawn vs rook)',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
    hint: '"Build a bridge": bring your rook to the 4th rank, then walk your king out and block the checks.' },
  { title: 'Philidor defence', difficulty: 3, goal: 'draw', label: 'Endgame: Philidor (hold the draw as Black)',
    fen: '4k3/7R/r7/4PK2/8/8/8/8 b - - 0 1',
    hint: 'Keep your rook on the 6th rank until the pawn steps up, then check from behind.' },
  { title: 'Bishop and knight', difficulty: 3, goal: 'win', label: 'Endgame: Bishop and knight vs king',
    fen: '8/8/8/4k3/8/8/8/2B1KN2 w - - 0 1',
    hint: 'Hard! Drive the king to a corner of your bishop\'s colour. You have 50 moves.' },
]

export const sideToMoveOf = (fen: string): Color => (fen.split(' ')[1] === 'b' ? 'BLACK' : 'WHITE')

/** "1. e4 e5 2. Nf3" from any position ("12... Nf6 13. Bd3" when Black moves first). */
export function numberedFromFen(fen: string, sans: string[], after?: (i: number) => string): string {
  const [, side, , , , full] = fen.split(' ')
  let number = Number(full) || 1
  let white = side !== 'b'
  return sans.map((san, i) => {
    const text = (white ? `${number}. ${san}` : i === 0 ? `${number}... ${san}` : san) + (after ? after(i) : '')
    if (!white) number++
    white = !white
    return text
  }).join(' ')
}
