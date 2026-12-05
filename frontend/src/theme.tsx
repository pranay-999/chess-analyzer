// Themes and board colours, chosen in the header's 🎨 menu and remembered per browser.
//
// How it works: the CSS (index.css) has one block of colour variables per theme,
// selected by <html data-theme="...">. Switching theme only changes that attribute;
// every colour on the page follows. The board is drawn by react-chessboard from
// JavaScript, so its square colours come from this context instead of CSS.

import { createContext, useContext, useEffect, useState, type CSSProperties, type JSX, type ReactNode } from 'react'
import { defaultBoardStyle } from 'react-chessboard'
import { TEXTURES } from './boardTextures'
import { BOARD_SIZE_MAX, BOARD_SIZE_MIN, BOARDS, cleanLook, LOOK_VERSION, THEME_BOARD, type BoardName, type Look, type PieceSetName, type ThemeName } from './themeData'

interface ThemeState {
  theme: ThemeName
  setTheme: (t: ThemeName) => void
  board: BoardName
  setBoard: (b: BoardName) => void
  pieceSet: PieceSetName
  setPieceSet: (p: PieceSetName) => void
  /** Hint arrows on the board (engine's best move, book moves). Off by default. */
  showArrows: boolean
  setShowArrows: (on: boolean) => void
  /** Layout and style: navigation, panel side, spacing, corners, font (see Look in themeData.ts). */
  look: Look
  setLook: (change: Partial<Look>) => void
  /** Width of the board column in px, or null = fit the screen automatically. */
  boardSize: number | null
  setBoardSize: (px: number | null) => void
  /**
   * Everything a board's look needs, ready to pass to <Chessboard options={{ ...boardColors }} />:
   * square colours, the texture under them (boardStyle) and, for image piece sets, the pieces.
   */
  boardColors: {
    lightSquareStyle: CSSProperties
    darkSquareStyle: CSSProperties
    boardStyle: CSSProperties
    pieces?: PieceImages
    // Only for boards with coordinates inside the squares:
    showNotation?: boolean
    lightSquareNotationStyle?: CSSProperties
    darkSquareNotationStyle?: CSSProperties
    alphaNotationStyle?: CSSProperties
    numericNotationStyle?: CSSProperties
  }
  /** Last-move highlight that suits the current board (e.g. light blue on Ice). */
  lastMoveColor: string
  /** The board draws its own coordinates inside the squares (BoardFrame then leaves its outside ones out). */
  coordsInside: boolean
  /** Show the last move in lastMoveColor even in the review (instead of the colour of its label). */
  plainHighlight: boolean
}

/** Light from the top-left, a touch of shade bottom-right: drawn over the square's own colour. */
const SHEEN = 'linear-gradient(135deg, rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.06) 50%, rgba(0, 0, 0, 0.07) 100%)'

type PieceImages = Record<string, () => JSX.Element>
const PIECE_TYPES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP']

/**
 * react-chessboard draws each piece with a function per piece type ("wK", "bN"…). For an image
 * set we hand it functions that return <img> tags. Built once per set (a Map is the cache), so the
 * board doesn't get brand-new functions, and re-draw every piece, on each render.
 */
const pieceCache = new Map<PieceSetName, PieceImages>()
/**
 * "Nordic" pieces: the chess symbols from the font (♚♛♜♝♞♟), drawn in an SVG so they scale with the
 * square. White = white with a dark outline, Black = dark navy with a faint light edge (design #4).
 * paint-order="stroke" draws the outline first, under the fill, so it doesn't eat into the shape.
 * U+FE0E asks for the plain text symbol: without it some systems show ♟ as a coloured emoji.
 */
const GLYPHS: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' }
function glyphPieces(): PieceImages {
  return Object.fromEntries(PIECE_TYPES.map((type) => {
    const white = type[0] === 'w'
    return [type, () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: 'block', filter: 'drop-shadow(0 2px 2px rgba(0, 0, 0, 0.25))' }}>
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize="94" paintOrder="stroke"
              fontFamily="'DejaVu Sans', 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'Apple Symbols', sans-serif"
              fill={white ? '#ffffff' : '#2a3442'} stroke={white ? '#222222' : 'rgba(255, 255, 255, 0.35)'}
              strokeWidth={white ? 4 : 2} strokeLinejoin="round">{GLYPHS[type[1]]}{'\uFE0E'}</text>
      </svg>
    )]
  }))
}

function pieceImages(set: PieceSetName): PieceImages | undefined {
  if (set === 'default') return undefined
  if (set === 'nordic') {
    let glyphs = pieceCache.get(set)
    if (!glyphs) pieceCache.set(set, (glyphs = glyphPieces()))
    return glyphs
  }
  let images = pieceCache.get(set)
  if (!images) {
    images = Object.fromEntries(PIECE_TYPES.map((type) => [type, () => (
      <img src={`/pieces/${set}/${type}.svg`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
    )]))
    pieceCache.set(set, images)
  }
  return images
}

const ThemeContext = createContext<ThemeState | null>(null)

/**
 * A redesign moves everyone onto the new look once: if this browser's saved look is from an older
 * version, forget it (theme, board, pieces, size, layout) before anything reads it. Arrows stay.
 */
function upgradeSavedLook() {
  try {
    const saved = Number(localStorage.getItem('lookVersion') ?? 0)
    if (saved >= LOOK_VERSION) return
    // Version 2 changed everything; version 3 only the default layout.
    const keys = saved < 2 ? ['theme', 'board', 'pieces', 'boardSize', 'look'] : ['look']
    for (const key of keys) localStorage.removeItem(key)
    localStorage.setItem('lookVersion', String(LOOK_VERSION))
  } catch {
    // storage blocked: nothing saved to upgrade
  }
}
upgradeSavedLook()

function load<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T | null) ?? fallback
  } catch {
    return fallback // storage can be blocked (private mode); just use the default
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // ignore
  }
}

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => load('theme', 'nordic'))   // Nordic Light is the default look (Phase 39)
  const [board, setBoardState] = useState<BoardName>(() => load('board', 'theme'))
  const [pieceSet, setPieceSetState] = useState<PieceSetName>(() => load('pieces', 'nordic'))   // goes with the Nordic default
  const [showArrows, setShowArrowsState] = useState(() => load<string>('arrows', 'off') === 'on')
  const [look, setLookState] = useState<Look>(() => {
    try {
      return cleanLook(JSON.parse(load('look', '{}')))
    } catch {
      return cleanLook(null)
    }
  })

  // The look lives in attributes on <html> (data-layout="topbar" …); index.css does the rest.
  // index.html sets them too, before the page first draws, so there's no flash of the default layout.
  useEffect(() => {
    const root = document.documentElement.dataset
    root.layout = look.layout
    root.panel = look.panel
    root.density = look.density
    root.corners = look.corners
    root.font = look.font
  }, [look])
  const [boardSize, setBoardSizeState] = useState<number | null>(() => {
    const saved = Number(load('boardSize', ''))
    return saved >= BOARD_SIZE_MIN ? Math.min(saved, BOARD_SIZE_MAX) : null
  })

  // The size lives in ONE CSS variable on <html>; the CSS uses it for every board (see .board-column).
  useEffect(() => {
    const root = document.documentElement.style
    if (boardSize === null) root.removeProperty('--board-size')
    else root.setProperty('--board-size', `${boardSize}px`)
  }, [boardSize])
  const [systemDark, setSystemDark] = useState(prefersDark)

  // In "auto", follow the device when it switches between light and dark (e.g. at sunset).
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const resolved: Exclude<ThemeName, 'auto'> = theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme

  // Apply to <html data-theme="..."> (index.html does the same before React loads, to avoid a flash).
  useEffect(() => {
    document.documentElement.dataset.theme = resolved
  }, [resolved])

  const boardStyle = BOARDS[board === 'theme' ? THEME_BOARD[resolved] : board]
  const value: ThemeState = {
    theme,
    setTheme: (t) => {
      setThemeState(t)
      save('theme', t)
    },
    board,
    setBoard: (b) => {
      setBoardState(b)
      save('board', b)
    },
    pieceSet,
    setPieceSet: (p) => {
      setPieceSetState(p)
      save('pieces', p)
    },
    showArrows,
    setShowArrows: (on) => {
      setShowArrowsState(on)
      save('arrows', on ? 'on' : 'off')
    },
    look,
    setLook: (change) => {
      setLookState((old) => {
        const next = cleanLook({ ...old, ...change })
        save('look', JSON.stringify(next))
        return next
      })
    },
    boardSize,
    setBoardSize: (px) => {
      const value = px === null ? null : Math.round(Math.min(BOARD_SIZE_MAX, Math.max(BOARD_SIZE_MIN, px)))
      setBoardSizeState(value)
      save('boardSize', value === null ? '' : String(value))
    },
    boardColors: {
      lightSquareStyle: { backgroundColor: boardStyle.light, ...(boardStyle.sheen ? { backgroundImage: SHEEN } : {}) },
      darkSquareStyle: { backgroundColor: boardStyle.dark, ...(boardStyle.sheen ? { backgroundImage: SHEEN } : {}) },
      // The library's own board style (a CSS grid) plus, for textured boards, the texture under the squares.
      boardStyle: boardStyle.texture
        ? { ...defaultBoardStyle(8), backgroundImage: TEXTURES[boardStyle.texture], backgroundSize: 'cover' }
        : defaultBoardStyle(8),
      pieces: pieceImages(pieceSet),
      ...(boardStyle.coordsInside ? {
        showNotation: true,   // overrides the boards' own showNotation: false (boardColors is spread after it)
        lightSquareNotationStyle: { color: boardStyle.dark },
        darkSquareNotationStyle: { color: boardStyle.light },
        alphaNotationStyle: { fontSize: '10px', fontWeight: 700, opacity: 0.8, position: 'absolute', bottom: 1, right: 4, userSelect: 'none' },
        numericNotationStyle: { fontSize: '10px', fontWeight: 700, opacity: 0.8, position: 'absolute', top: 2, left: 3, userSelect: 'none' },
      } : {}),
    },
    lastMoveColor: boardStyle.highlight,
    coordsInside: boardStyle.coordsInside ?? false,
    plainHighlight: boardStyle.plainHighlight ?? false,
  }
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- a hook belongs next to its provider
export function useTheme(): ThemeState {
  const state = useContext(ThemeContext)
  if (!state) throw new Error('useTheme must be used inside <ThemeProvider>')
  return state
}
