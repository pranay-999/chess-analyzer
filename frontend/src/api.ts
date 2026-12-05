// Everything that talks to the Spring backend lives here.
// The TypeScript types below mirror the Java records the API returns
// (GameSummary.java, GameDetail.java, AnalysisView.java ...). If you change a
// Java record, change its type here too.

export type Color = 'WHITE' | 'BLACK'
export type Outcome = 'WIN' | 'LOSS' | 'DRAW' | 'UNKNOWN'
export type Classification = 'BOOK' | 'BRILLIANT' | 'GREAT' | 'BEST' | 'GOOD' | 'MISS' | 'INACCURACY' | 'MISTAKE' | 'BLUNDER'
export type AnalysisStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED'
export type EngineName = 'stockfish' | 'my-engine' // must match EngineFactory.STOCKFISH / MY_ENGINE

export interface GameSummary {
  id: number
  white: string
  black: string
  whiteRating: number | null
  blackRating: number | null
  playerColor: Color
  result: string
  outcome: Outcome
  timeClass: string | null
  openingEco: string | null
  playedAt: string // ISO date, e.g. "2026-11-19T01:35:02Z"
  source: 'CHESSCOM' | 'PASTED' | 'BOT' | 'ONLINE'
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface MoveView {
  ply: number
  san: string
  uci: string
  fenAfter: string
  timeMs?: number | null // how long the move took (from the clock data in the PGN), when known
}

export interface GameDetail {
  summary: GameSummary
  chesscomUrl: string | null // null for pasted games
  startFen: string
  moves: MoveView[]
  opening: string | null // e.g. "Italian Game: Two Knights Defense" (from the server's opening list)
}

export interface MoveEval {
  ply: number
  evalCp: number | null // after the move, white's view
  mateIn: number | null
  bestMoveUci: string | null // best move in the position BEFORE this move
  bestMoveSan: string | null
  cpLoss: number | null
  classification: Classification
  // The "why" behind the label (null for analyses made before these were stored):
  winDrop: number | null         // winning chance this move lost, 0-100
  materialGivenUp: number | null // pawns' worth given away (a sacrifice)
  onlyMoveGap: number | null     // how much worse the second-best move was
}

export interface Analysis {
  id: number
  gameId: number
  engine: EngineName
  depth: number
  status: AnalysisStatus
  analyzedPlies: number
  totalPlies: number
  accuracyWhite: number | null
  accuracyBlack: number | null
  ratingWhite: number | null // estimated strength of White's play in this game (GameRating.java); null = too few moves
  ratingBlack: number | null
  error: string | null
  moves: MoveEval[]
}

export interface LegalMove {
  uci: string
  san: string
  fenAfter: string
}

/** One engine line: score (White's view) and the moves it expects, the first one to play now. */
export interface EngineLine {
  cp: number | null
  mate: number | null
  san: string[]
  uci: string[]
}

export interface PositionEval {
  cp: number | null // white's view
  mate: number | null
  bestMoveUci: string | null
  bestMoveSan: string | null
  engine: EngineName
  depth: number
}

export type GameStatus =
  | 'ONGOING' | 'CHECKMATE' | 'STALEMATE' | 'THREEFOLD_REPETITION' | 'FIFTY_MOVE_RULE' | 'INSUFFICIENT_MATERIAL'

export interface BotLevel {
  level: number
  name: string
  description: string
  stockfishSkill: number | null
  depth: number
  approxElo: number
}

export interface BotReply {
  move: LegalMove | null // null when your move already ended the game
  status: GameStatus
  result: string // "1-0", "0-1", "1/2-1/2" or "*"
  winner: Color | null
}

export interface User {
  id: number
  username: string
  guest: boolean
}

/** A puzzle made from one of your mistakes (PuzzleService.PuzzleView). The answer is not included. */
export interface PuzzleView {
  id: number
  fen: string
  sideToMove: Color
  playedSan: string
  classification: Classification
  gameId: number
  white: string
  black: string
  playedAt: string
  attempts: number
  solved: number
}

export interface NextPuzzle {
  puzzle: PuzzleView | null
  due: number
  total: number
  nextDueAt: string | null
}

export interface PuzzleAttempt {
  correct: boolean
  exactMatch: boolean // false = a different but equally good move
  yourMoveSan: string | null
  solutionUci: string
  solutionSan: string
  playedSan: string
  nextDueAt: string
}

/** StatsService.java records */
export interface Split {
  label: string
  games: number
  wins: number
  losses: number
  draws: number
}

export interface StatsPoint {
  month: string
  value: number
  games: number
}

export interface Stats {
  player: string
  timeClass: string | null
  total: Split
  byColor: Split[]
  byTimeClass: Split[]
  openings: Split[]
  rating: StatsPoint[]
  accuracy: StatsPoint[]
  analysedGames: number
  averageAccuracy: number | null
  mistakesByPhase: { phase: string; inaccuracies: number; mistakes: number; blunders: number }[]
}

export interface SyncResult {
  username: string
  monthsFetched: number
  imported: number
  alreadyStored: number
  skipped: number
  failed: number
}

/** An HTTP error with the `detail` message from Spring's ProblemDetail JSON. */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Reads a cookie the server set, e.g. XSRF-TOKEN. */
function readCookie(name: string): string | undefined {
  return document.cookie.split('; ').find((c) => c.startsWith(name + '='))?.split('=')[1]
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  // CSRF protection (see SecurityConfig): every POST must echo the XSRF-TOKEN cookie
  // back in a header. Other websites can't read our cookies, so they can't do this.
  const headers = new Headers(init.headers)
  const method = (init.method ?? 'GET').toUpperCase()
  const csrf = readCookie('XSRF-TOKEN')
  if (method !== 'GET' && csrf) headers.set('X-XSRF-TOKEN', decodeURIComponent(csrf))

  const response = await fetch(url, { ...init, headers })
  if (!response.ok) {
    let detail: string | undefined
    try {
      detail = (await response.json()).detail
    } catch {
      // body wasn't JSON
    }
    throw new ApiError(response.status, detail ?? `Request failed (${response.status})`)
  }
  const text = await response.text() // some answers (logout) have no body
  return (text ? JSON.parse(text) : undefined) as T
}

// ---- openings ----
export interface OpeningLine {
  id: number
  eco: string
  name: string // "Sicilian Defense: Najdorf Variation"
  san: string[] // moves from the start
}

export interface OpeningReplay {
  eco: string | null
  name: string | null // the most specific opening the moves reach (null = none)
  moves: MoveView[]
}

export interface OpeningContinuation {
  uci: string
  san: string
  fenAfter: string
  name: string // where this book move leads
  eco: string
  lines: number // how many named lines go this way (a rough "how main" score)
}

export interface OpeningPosition {
  fen: string
  inBook: boolean
  name: string | null
  eco: string | null
  continuations: OpeningContinuation[]
}

export interface OpeningDeviation {
  fen: string // the position before your move
  san: string[] // the moves that led there
  ply: number
  played: string
  bookMoves: string[]
  times: number
  exampleGameId: number
  opening: string
}

export interface OpeningFamilyReport {
  family: string
  eco: string
  games: number
  wins: number
  draws: number
  losses: number
  averageBookMoves: number
  yourDeviations: OpeningDeviation[]
}

export interface OpeningReport {
  player: string
  gamesLookedAt: number
  openings: OpeningFamilyReport[]
}

/** lichess = millions of Lichess games, masters = master games, games = the games stored in this app */
export type MoveStatsSource = 'lichess' | 'masters' | 'games'

export interface MoveStat {
  uci: string
  san: string
  games: number
  white: number // games White won after this move
  draws: number
  black: number
  averageRating: number | null
}

export interface MoveStats {
  source: string
  white: number
  draws: number
  black: number
  moves: MoveStat[]
  opening: string | null
  lichessAvailable: boolean
}

export interface RepertoireLine {
  id: number
  name: string | null
  eco: string | null
  san: string[]
  color: Color // the side you play
  dueAt: string
  due: boolean
  intervalDays: number
  attempts: number
  successes: number
}

/** The look settings stored with your account (all optional: older saves may lack newer ones). */
export interface SavedSettings {
  theme?: string
  board?: string
  pieces?: string
  boardSize?: number | null
  arrows?: boolean
  look?: Partial<Record<string, string>>
  version?: number   // LOOK_VERSION when saved; older saves don't override the current default look
}

export interface SavedAnalysis {
  id: number
  name: string
  startFen: string
  moves: string[] // UCI, from startFen
  createdAt: string
}

export interface GameCollection {
  id: number
  name: string
  games: number
  createdAt: string
}

export interface GameSearchFilters {
  player?: string
  color?: '' | 'WHITE' | 'BLACK'
  opening?: string
  result?: '' | '1-0' | '0-1' | '1/2-1/2'
  timeClass?: string
  from?: string // YYYY-MM-DD
  to?: string
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const user = (username: string) => encodeURIComponent(username.trim())

export const api = {
  listGames: (username: string, page: number) =>
    request<Page<GameSummary>>(`/api/players/${user(username)}/games?page=${page}&size=20`),

  syncPlayer: (username: string) =>
    request<SyncResult>(`/api/players/${user(username)}/sync`, { method: 'POST' }),

  getGame: (id: string) => request<GameDetail>(`/api/games/${encodeURIComponent(id)}`),

  /** Store a pasted PGN or FEN as a game; returns it so we can open /games/{id}. */
  /** text: a PGN, a FEN, or a Chess.com/Lichess game link. asPlayer: your username, to detect your side. */
  importGame: (text: string, playerColor: Color, asPlayer?: string) =>
    request<GameSummary>('/api/games/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }, // tells Spring the body is JSON (@RequestBody)
      body: JSON.stringify({ text, playerColor, asPlayer }),
    }),
  /** A finished bot game: stored for your account (or, logged out, without an owner). */
  saveBotGame: (pgn: string, you: Color) =>
    request<GameSummary>('/api/bot-games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pgn, you }),
    }),
  /** Your bot games, newest first; ids = the ones this browser played while logged out. */
  botGames: (ids: number[]) =>
    request<GameSummary[]>(`/api/bot-games${ids.length ? `?ids=${ids.join(',')}` : ''}`),

  /** Returns null when the game has never been analysed by this engine (the API answers 404). */
  getAnalysis: async (gameId: number, engine: EngineName): Promise<Analysis | null> => {
    try {
      return await request<Analysis>(`/api/games/${gameId}/analysis?engine=${engine}`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null
      throw e
    }
  },

  /** All legal moves in a position (FEN). Used to accept or reject a dragged piece. */
  legalMoves: (fen: string) =>
    request<LegalMove[]>(`/api/positions/moves?fen=${encodeURIComponent(fen)}`),

  /** Ask an engine about any position, e.g. one you reached by moving pieces yourself. */
  /** Stockfish's best lines here (optionally scoring only `moves`, given as UCI). */
  engineLines: (fen: string, depth: number, lines: number, moves: string[] = []) =>
    request<EngineLine[]>(`/api/positions/lines?fen=${encodeURIComponent(fen)}&depth=${depth}&lines=${lines}`
      + (moves.length ? `&moves=${moves.join(',')}` : '')),
  /** Plays UCI moves from a position; every step with its SAN and the position after it. */
  playMoves: (fen: string, uci: string[]) =>
    request<LegalMove[]>(`/api/positions/play?fen=${encodeURIComponent(fen)}&moves=${uci.join(',')}`),
  evaluatePosition: (fen: string, engine: EngineName, depth: number) =>
    request<PositionEval>(`/api/positions/eval?fen=${encodeURIComponent(fen)}&engine=${engine}&depth=${depth}`),

  // ---- accounts ----
  me: () => request<{ user: User | null }>('/api/auth/me').then((r) => r.user),
  signup: (username: string, password: string) =>
    request<{ user: User }>('/api/auth/signup', json({ username, password })).then((r) => r.user),
  login: (username: string, password: string) =>
    request<{ user: User }>('/api/auth/login', json({ username, password })).then((r) => r.user),
  guest: () => request<{ user: User }>('/api/auth/guest', { method: 'POST' }).then((r) => r.user),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),


  stats: (username: string, timeClass?: string) =>
    request<Stats>(`/api/players/${user(username)}/stats${timeClass ? `?timeClass=${encodeURIComponent(timeClass)}` : ''}`),

  // ---- puzzles from your mistakes ----
  nextPuzzle: (player?: string) =>
    request<NextPuzzle>(`/api/puzzles/next${player ? `?player=${encodeURIComponent(player)}` : ''}`),
  attemptPuzzle: (id: number, uci: string) => request<PuzzleAttempt>(`/api/puzzles/${id}/attempt`, json({ uci })),
  /** The positions before your mistakes, newest games first (Play → Practice your mistakes). */
  recentMistakes: (player?: string) =>
    request<PuzzleView[]>(`/api/puzzles?limit=40${player ? `&player=${encodeURIComponent(player)}` : ''}`),
  revealPuzzle: (id: number) => request<PuzzleAttempt>(`/api/puzzles/${id}/reveal`, { method: 'POST' }),

  // ---- your look settings, saved with your account ----
  loadSettings: () => request<SavedSettings>('/api/auth/settings'),
  saveSettings: (settings: SavedSettings) =>
    request<void>('/api/auth/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) }),

  // ---- your library: saved analyses, collections (a real account is needed) ----
  savedAnalyses: () => request<SavedAnalysis[]>('/api/saved-analyses'),
  saveAnalysis: (name: string, startFen: string, moves: string[]) =>
    request<SavedAnalysis>('/api/saved-analyses', json({ name, startFen, moves })),
  deleteAnalysis: (id: number) => request<void>(`/api/saved-analyses/${id}`, { method: 'DELETE' }),
  collections: () => request<GameCollection[]>('/api/collections'),
  createCollection: (name: string) => request<GameCollection>('/api/collections', json({ name })),
  deleteCollection: (id: number) => request<void>(`/api/collections/${id}`, { method: 'DELETE' }),
  collectionGames: (id: number) => request<GameSummary[]>(`/api/collections/${id}/games`),
  addToCollection: (id: number, gameId: number) => request<GameCollection>(`/api/collections/${id}/games/${gameId}`, { method: 'POST' }),
  removeFromCollection: (id: number, gameId: number) =>
    request<GameCollection>(`/api/collections/${id}/games/${gameId}`, { method: 'DELETE' }),
  /** Every game stored in the app; all filters optional. */
  searchGames: (f: GameSearchFilters, page = 0) => {
    const q = new URLSearchParams({ page: String(page) })
    for (const [k, v] of Object.entries(f)) if (v) q.set(k, v)
    return request<Page<GameSummary>>(`/api/games/search?${q}`)
  },

  // ---- openings: explore, practise, your repertoire ----
  searchOpenings: (q: string, limit = 30) =>
    request<OpeningLine[]>(`/api/openings?q=${encodeURIComponent(q)}&limit=${limit}`),
  /** Which move-statistics databases work here: Lichess needs a token on the server. */
  statsSources: () => request<{ lichess: boolean; games: boolean }>('/api/openings/stats/sources'),
  /** An opening and all its variations, e.g. "Sicilian Defense" (Play → Learn an opening). */
  openingFamily: (name: string) => request<OpeningLine[]>(`/api/openings/family?name=${encodeURIComponent(name)}`),
  replayOpening: (san: string[]) =>
    request<OpeningReplay>(`/api/openings/replay?moves=${encodeURIComponent(san.join(' '))}`),
  openingPosition: (fen: string) => request<OpeningPosition>(`/api/openings/position?fen=${encodeURIComponent(fen)}`),
  moveStats: (fen: string, source: MoveStatsSource, ratings: number[], speeds: string[]) =>
    request<MoveStats>(`/api/openings/stats?fen=${encodeURIComponent(fen)}&source=${source}`
      + `&ratings=${ratings.join(',')}&speeds=${speeds.join(',')}`),
  openingReport: (player: string) => request<OpeningReport>(`/api/openings/report?player=${encodeURIComponent(player)}`),
  repertoire: () => request<RepertoireLine[]>('/api/repertoire'),
  addToRepertoire: (san: string[], color: Color) =>
    request<RepertoireLine>('/api/repertoire', json({ moves: san.join(' '), color })),
  removeFromRepertoire: (id: number) => request<void>(`/api/repertoire/${id}`, { method: 'DELETE' }),
  practisedRepertoire: (id: number, perfect: boolean) =>
    request<RepertoireLine>(`/api/repertoire/${id}/practised`, json({ perfect })),

  listBots: () => request<BotLevel[]>('/api/bots'),

  /** Send every move so far; the server checks them and answers with the bot's move. */
  /** fen: where the game started (practice); omit for the normal start. */
  botMove: (level: number, moves: string[], fen?: string) =>
    request<BotReply>('/api/bots/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ level, moves, fen }),
    }),

  startAnalysis: (gameId: number, engine: EngineName, depth: number) =>
    request<Analysis>(`/api/games/${gameId}/analysis?engine=${engine}&depth=${depth}`, { method: 'POST' }),
}
