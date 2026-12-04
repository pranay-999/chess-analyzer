// Theme and board-colour data (plain values, no React), used by theme.tsx and ThemePicker.

export type ThemeName = 'club' | 'auto' | 'light' | 'dark' | 'wood' | 'navy'
export type BoardName = 'theme' | 'green' | 'ice' | 'marble' | 'wood' | 'brown' | 'blue' | 'grey' | 'purple'

export const THEMES: { name: ThemeName; label: string; swatch: [string, string] }[] = [
  { name: 'club', label: 'Club', swatch: ['#26272b', '#7fa650'] },  // dark with a green board (the default)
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
}

export const BOARDS: Record<Exclude<BoardName, 'theme'>, BoardStyle> = {
  green: { label: 'Green', light: '#ebecd0', dark: '#779556', highlight: 'rgba(255, 214, 79, 0.55)' },
  ice: { label: 'Ice', light: 'rgba(245, 248, 251, 0.3)', dark: 'rgba(76, 118, 156, 0.62)', highlight: 'rgba(110, 210, 235, 0.6)', texture: 'ice' },
  marble: { label: 'Marble', light: 'rgba(250, 249, 246, 0.25)', dark: 'rgba(104, 114, 108, 0.62)', highlight: 'rgba(150, 195, 235, 0.55)', texture: 'marble' },
  wood: { label: 'Wood', light: 'rgba(240, 205, 158, 0.42)', dark: 'rgba(120, 66, 28, 0.55)', highlight: 'rgba(205, 210, 106, 0.6)', texture: 'wood' },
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
  light: 'blue',
  dark: 'green',
  wood: 'brown',
  navy: 'blue',
}
