// Keeps your look settings (theme, board, pieces, board size, arrows, layout) in step with your account:
// on login they're loaded and applied; after that every change is saved back, a moment later.
// Without a login nothing changes: the settings simply live in this browser, as before.

import { useEffect, useRef } from 'react'
import { api, type SavedSettings } from '../api'
import { useAuth } from '../auth'
import { useTheme } from '../theme'
import { BOARDS, cleanLook, LOOK_VERSION, PIECE_SETS, THEMES, type BoardName, type PieceSetName, type ThemeName } from '../themeData'

export default function SettingsSync() {
  const { user } = useAuth()
  const { theme, setTheme, board, setBoard, pieceSet, setPieceSet, boardSize, setBoardSize, showArrows, setShowArrows, look, setLook } = useTheme()
  // Which user's settings we've loaded. Until then, don't save (we'd overwrite theirs with this browser's).
  const loadedFor = useRef<number | null>(null)

  // 1. On login (or a different user): load and apply. A first-time account gets this browser's settings.
  useEffect(() => {
    if (!user) {
      loadedFor.current = null
      return
    }
    let cancelled = false
    api.loadSettings()
      .then((saved) => {
        if (cancelled) return
        if (Object.keys(saved).length === 0 || saved.version !== LOOK_VERSION) {
          // A new account, or one saved before the current design: start it with this browser's settings
          // (after a redesign those are the new default look; see upgradeSavedLook in theme.tsx).
          void api.saveSettings({ theme, board, pieces: pieceSet, boardSize, arrows: showArrows, look: { ...look }, version: LOOK_VERSION })
            .catch(() => {})
          loadedFor.current = user.id
          return
        }
        // Only apply values this version of the app knows (an old save may hold removed names).
        if (saved.theme && THEMES.some((t) => t.name === saved.theme)) setTheme(saved.theme as ThemeName)
        if (saved.board && (saved.board === 'theme' || saved.board in BOARDS)) setBoard(saved.board as BoardName)
        if (saved.pieces && PIECE_SETS.some((p) => p.name === saved.pieces)) setPieceSet(saved.pieces as PieceSetName)
        if (saved.boardSize !== undefined) setBoardSize(saved.boardSize)
        if (saved.arrows !== undefined) setShowArrows(saved.arrows)
        if (saved.look) setLook(cleanLook(saved.look))   // unknown values fall back to the default
        loadedFor.current = user.id
      })
      .catch(() => {}) // can't load: keep this browser's settings, and don't save over the account's
    return () => {
      cancelled = true
    }
    // The setters come from the theme context; only a new user should trigger a load.
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Save changes (one second after the last one, so dragging the size slider sends one request).
  useEffect(() => {
    if (!user || loadedFor.current !== user.id) return
    const settings: SavedSettings = { theme, board, pieces: pieceSet, boardSize, arrows: showArrows, look: { ...look }, version: LOOK_VERSION }
    const timer = setTimeout(() => void api.saveSettings(settings).catch(() => {}), 1000)
    return () => clearTimeout(timer)
  }, [user, theme, board, pieceSet, boardSize, showArrows, look])

  return null
}
