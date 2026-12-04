// Theme and board-colour data (plain values, no React), used by theme.tsx and ThemePicker.

export type ThemeName = 'club' | 'ocean' | 'sunset' | 'royal' | 'candy' | 'sky' | 'auto' | 'light' | 'dark' | 'wood' | 'navy'
export type BoardName = 'theme' | 'green' | 'ice' | 'marble' | 'wood' | 'sky' | 'coral' | 'emerald' | 'violet' | 'sand' | 'glass'
  | 'brown' | 'blue' | 'grey' | 'purple'

/** `preview` = the CSS background shown on the theme's button (gradient themes show their gradient). */
export const THEMES: { name: ThemeName; label: string; swatch: [string, string]; preview?: string }[] = [
  { name: 'club', label: 'Club', swatch: ['#26272b', '#7fa650'], preview: 'radial-gradient(circle at 50% 0%, #6e9a46, #3d5c27)' },  // the default
  { name: 'ocean', label: 'Ocean', swatch: ['#0a2a4f', '#22c3e6'], preview: 'linear-gradient(160deg, #1fb5c9, #0b3a66 55%, #3a5bd9)' },
  { name: 'sunset', label: 'Sunset', swatch: ['#c2368e', '#ff8a3d'], preview: 'linear-gradient(160deg, #ff9a3c, #ff5e62, #c2368e, #5b2a86)' },
  { name: 'royal', label: 'Royal', swatch: ['#2e1a6b', '#b388ff'], preview: 'linear-gradient(155deg, #a66cff, #4b2a9b 45%, #1a1142)' },
  { name: 'candy', label: 'Candy', swatch: ['#b06bff', '#ff6fb1'], preview: 'linear-gradient(135deg, #ff77b7, #b06bff, #39c9d8)' },
  { name: 'sky', label: 'Sky', swatch: ['#bfe6ff', '#1f7ae0'], preview: 'linear-gradient(170deg, #ffffff, #8fcaf5, #6fb2ea)' },
  { name: 'auto', label: 'Auto', swatch: ['#f3f4f6', '#15171c'] }, // follows the device's light/dark setting
  { name: 'light', label: 'Light', swatch: ['#ffffff', '#2f6fde'] },
  { name: 'dark', label: 'Dark', swatch: ['#1e2128', '#4c8dff'] },
  { name: 'wood', label: 'Wood', swatch: ['#faf5ec', '#9a5a2b'] },
  { name: 'navy', label: 'Navy', swatch: ['#142039', '#38bdf8'] },
]

/**
 * Each board style: light and dark square colours, the last-move highlight that suits it, and
 * (for textured boards) a texture under semi-transparent squares (see boardTextures.ts).
 */
export interface BoardStyle {
  label: string
  light: string
  dark: string
  highlight: string
  texture?: 'ice' | 'marble' | 'wood'
  /** A soft light-to-dark gradient on every square, so the board looks glossy instead of flat. */
  sheen?: boolean
}

export const BOARDS: Record<Exclude<BoardName, 'theme'>, BoardStyle> = {
  green: { label: 'Green', light: '#ebecd0', dark: '#779556', highlight: 'rgba(255, 214, 79, 0.55)' },
  ice: { label: 'Ice', light: 'rgba(245, 248, 251, 0.3)', dark: 'rgba(76, 118, 156, 0.62)', highlight: 'rgba(110, 210, 235, 0.6)', texture: 'ice' },
  marble: { label: 'Marble', light: 'rgba(250, 249, 246, 0.25)', dark: 'rgba(104, 114, 108, 0.62)', highlight: 'rgba(150, 195, 235, 0.55)', texture: 'marble' },
  wood: { label: 'Wood', light: 'rgba(240, 205, 158, 0.42)', dark: 'rgba(120, 66, 28, 0.55)', highlight: 'rgba(205, 210, 106, 0.6)', texture: 'wood' },
  sky: { label: 'Sky', light: '#eef8ff', dark: '#5fa8e0', highlight: 'rgba(255, 226, 92, 0.6)', sheen: true },
  coral: { label: 'Coral', light: '#fff0e8', dark: '#ec7a62', highlight: 'rgba(255, 220, 110, 0.6)', sheen: true },
  emerald: { label: 'Emerald', light: '#eafbef', dark: '#2fa96a', highlight: 'rgba(255, 230, 100, 0.6)', sheen: true },
  violet: { label: 'Violet', light: '#f4edff', dark: '#8e6be0', highlight: 'rgba(255, 214, 110, 0.6)', sheen: true },
  sand: { label: 'Sand', light: '#fbf0d9', dark: '#d9a85e', highlight: 'rgba(170, 210, 90, 0.55)', sheen: true },
  // See-through squares: the page's own gradient shows through the board.
  glass: { label: 'Glass', light: 'rgba(255, 255, 255, 0.32)', dark: 'rgba(20, 10, 40, 0.28)', highlight: 'rgba(255, 255, 255, 0.45)', sheen: true },
  brown: { label: 'Brown', light: '#f0d9b5', dark: '#b58863', highlight: 'rgba(205, 210, 106, 0.6)' },
  blue: { label: 'Blue', light: '#dee3e6', dark: '#8ca2ad', highlight: 'rgba(155, 199, 0, 0.45)' },
  grey: { label: 'Grey', light: '#e6e6e6', dark: '#a3a7ad', highlight: 'rgba(255, 214, 79, 0.55)' },
  purple: { label: 'Purple', light: '#efeaf6', dark: '#8f7bb3', highlight: 'rgba(255, 214, 79, 0.55)' },
}

/** Piece sets: "default" = react-chessboard's own; the others are image files in public/pieces/<name>/ (see CREDITS.md). */
export type PieceSetName = 'default' | 'chessnut' | 'maestro' | 'merida'
export const PIECE_SETS: { name: PieceSetName; label: string }[] = [
  { name: 'default', label: 'Classic' },
  { name: 'chessnut', label: 'Chessnut' },
  { name: 'maestro', label: 'Maestro' },
  { name: 'merida', label: 'Merida' },
]

/** Each theme's own board, used when the board choice is "Match theme". */
export const THEME_BOARD: Record<Exclude<ThemeName, 'auto'>, Exclude<BoardName, 'theme'>> = {
  club: 'green',
  ocean: 'ice',
  sunset: 'coral',
  royal: 'violet',
  candy: 'glass',
  sky: 'sky',
  light: 'blue',
  dark: 'green',
  wood: 'brown',
  navy: 'blue',
}

/**
 * Ready-made looks: a page theme, a board and a piece set that go together, applied with one click
 * (like the theme presets on big chess sites). You can still change any of the three afterwards.
 */
export const THEME_SETS: { label: string; theme: ThemeName; board: Exclude<BoardName, 'theme'>; pieces: PieceSetName }[] = [
  { label: 'Club', theme: 'club', board: 'green', pieces: 'default' },
  { label: 'Icy Sea', theme: 'ocean', board: 'ice', pieces: 'maestro' },
  { label: 'Sunset', theme: 'sunset', board: 'coral', pieces: 'chessnut' },
  { label: 'Royal', theme: 'royal', board: 'violet', pieces: 'maestro' },
  { label: 'Candy Glass', theme: 'candy', board: 'glass', pieces: 'chessnut' },
  { label: 'Daylight', theme: 'sky', board: 'sky', pieces: 'chessnut' },
  { label: 'Library', theme: 'wood', board: 'wood', pieces: 'merida' },
  { label: 'Marble Hall', theme: 'dark', board: 'marble', pieces: 'maestro' },
]

/** Board size limits (px of the board column), for the 🎨 slider and the corner drag handle. */
export const BOARD_SIZE_MIN = 320
export const BOARD_SIZE_MAX = 1100
