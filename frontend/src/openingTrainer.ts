// "Learn an opening" against a bot: the bot plays the opening you chose and its variations, so
// you meet a different line each game. All of it works on the opening's lines as SAN move lists
// (GET /api/openings/family), compared with the moves played so far.

export interface Trainer {
  name: string        // "Sicilian Defense", or a specific variation
  lines: { name: string; san: string[] }[]
}

/** "Nf3+" and "Nf3" are the same move here (check marks and !? don't matter). */
const bare = (san: string) => san.replace(/[+#!?]/g, '')

/** The lines that start with exactly these moves. */
export function linesFollowing(trainer: Trainer, played: string[]): Trainer['lines'] {
  const moves = played.map(bare)
  return trainer.lines.filter((l) => l.san.length > moves.length && moves.every((m, i) => bare(l.san[i]) === m))
}

/** The book moves from here, most-played first: [san, how many lines go that way]. */
export function bookMoves(trainer: Trainer, played: string[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const l of linesFollowing(trainer, played)) {
    const next = bare(l.san[played.length])
    counts.set(next, (counts.get(next) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
}

/** The bot's choice: a book move, picked at random but weighted by how many lines use it (variety). */
export function pickBookMove(trainer: Trainer, played: string[]): string | null {
  const moves = bookMoves(trainer, played)
  const total = moves.reduce((n, [, c]) => n + c, 0)
  let r = Math.random() * total
  for (const [san, count] of moves) {
    if ((r -= count) < 0) return san
  }
  return null
}

/** The most specific named line these moves have reached ("Sicilian Defense: Najdorf Variation"). */
export function reachedName(trainer: Trainer, played: string[]): string | null {
  const moves = played.map(bare)
  let best: Trainer['lines'][number] | null = null
  for (const l of trainer.lines) {
    if (l.san.length <= moves.length && l.san.every((m, i) => bare(m) === moves[i]) && (!best || l.san.length > best.san.length)) best = l
  }
  return best?.name ?? null
}

/** Where the game left the book, if it did: the ply (1 = first move) and the book moves there were. */
export function leftBookAt(trainer: Trainer, played: string[]): { ply: number; book: string[] } | null {
  for (let ply = 1; ply <= played.length; ply++) {
    const before = played.slice(0, ply - 1)
    const book = bookMoves(trainer, before).map(([san]) => san)
    if (book.length === 0) return null   // the lines simply ended: not a mistake
    if (!book.includes(bare(played[ply - 1]))) return { ply, book }
  }
  return null
}

export { bare as bareSan }
