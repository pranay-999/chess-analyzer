// Themes and board colours, chosen in the header's 🎨 menu and remembered per browser.
//
// How it works: the CSS (index.css) has one block of colour variables per theme,
// selected by <html data-theme="...">. Switching theme only changes that attribute;
// every colour on the page follows. The board is drawn by react-chessboard from
// JavaScript, so its square colours come from this context instead of CSS.

import { createContext, useContext, useEffect, useState, type CSSProperties, type JSX, type ReactNode } from 'react'
import { defaultBoardStyle } from 'react-chessboard'
import { TEXTURES } from './boardTextures'
import { BOARD_SIZE_MAX, BOARD_SIZE_MIN, BOARDS, cleanLook, THEME_BOARD, type BoardName, type Look, type PieceSetName, type ThemeName } from './themeData'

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
  }
  /** Last-move highlight that suits the current board (e.g. light blue on Ice). */
  lastMoveColor: string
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
function pieceImages(set: PieceSetName): PieceImages | undefined {
  if (set === 'default') return undefined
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
  const [pieceSet, setPieceSetState] = useState<PieceSetName>(() => load('pieces', 'default'))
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
    },
    lastMoveColor: boardStyle.highlight,
  }
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- a hook belongs next to its provider
export function useTheme(): ThemeState {
  const state = useContext(ThemeContext)
  if (!state) throw new Error('useTheme must be used inside <ThemeProvider>')
  return state
}
