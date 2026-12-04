import { useEffect, useRef, useState } from 'react'
import { TEXTURES, type TextureName } from '../boardTextures'
import { useTheme } from '../theme'
import { BOARD_SIZE_MAX, BOARD_SIZE_MIN, BOARDS, PIECE_SETS, THEME_SETS, THEMES, type BoardName } from '../themeData'

/** The 🎨 button in the header: pick a site theme, a board and a piece set. */
export default function ThemePicker() {
  const { theme, setTheme, board, setBoard, pieceSet, setPieceSet, boardSize, setBoardSize, showArrows, setShowArrows } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close when clicking anywhere outside the menu, or pressing Escape.
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const boards: { name: BoardName; label: string; light?: string; dark?: string; texture?: TextureName }[] = [
    { name: 'theme', label: 'Match theme' },
    ...Object.entries(BOARDS).map(([name, b]) => ({ name: name as BoardName, ...b })),
  ]

  return (
    <div className="picker" ref={ref}>
      <button className="btn small-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Appearance">
        🎨<span className="picker-label"> Theme</span>
      </button>
      {open && (
        <div className="picker-menu" role="dialog" aria-label="Appearance">
          <div className="size-row">
            <label htmlFor="board-size" className="muted small">Board size{boardSize ? ` · ${boardSize}px` : ''}</label>
            <label className="small fit-toggle">
              <input type="checkbox" checked={boardSize === null} onChange={(e) => setBoardSize(e.target.checked ? null : 760)} />
              Fit to screen
            </label>
          </div>
          <input id="board-size" type="range" min={BOARD_SIZE_MIN} max={BOARD_SIZE_MAX} step={10}
                 value={boardSize ?? 600} onChange={(e) => setBoardSize(Number(e.target.value))} />
          <span className="muted small hint-line">Tip: you can also drag the board's bottom-right corner.</span>
          <label className="small fit-toggle">
            <input type="checkbox" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} />
            Show hint arrows (engine's best move, book moves)
          </label>

          <span className="muted small">Theme sets (page + board + pieces)</span>
          <div className="set-grid">
            {THEME_SETS.map((set) => {
              const b = BOARDS[set.board]
              const active = theme === set.theme && board === set.board && pieceSet === set.pieces
              return (
                <button key={set.label} className={`theme-set ${active ? 'active' : ''}`}
                        style={{ background: THEMES.find((t) => t.name === set.theme)?.preview ?? THEMES.find((t) => t.name === set.theme)?.swatch[0] }}
                        onClick={() => { setTheme(set.theme); setBoard(set.board); setPieceSet(set.pieces) }}>
                  <span className="set-board" style={b.texture ? { backgroundImage: TEXTURES[b.texture], backgroundSize: '160px' } : undefined}>
                    <span style={{ background: b.light }} /><span style={{ background: b.dark }} />
                    <span style={{ background: b.dark }} /><span style={{ background: b.light }} />
                  </span>
                  <span className="set-label">{set.label}</span>
                </button>
              )
            })}
          </div>

          <span className="muted small">Theme</span>
          <div className="swatch-grid">
            {THEMES.map((t) => (
              <button key={t.name} className={`swatch ${theme === t.name ? 'active' : ''}`} onClick={() => setTheme(t.name)}>
                {t.preview
                  ? <span className="swatch-colors" style={{ background: t.preview }} />
                  : (
                    <span className="swatch-colors">
                      <span style={{ background: t.swatch[0] }} />
                      <span style={{ background: t.swatch[1] }} />
                    </span>
                  )}
                {t.label}
              </button>
            ))}
          </div>

          <span className="muted small">Board</span>
          <div className="swatch-grid">
            {boards.map((b) => (
              <button key={b.name} className={`swatch ${board === b.name ? 'active' : ''}`} onClick={() => setBoard(b.name)}>
                {b.light && b.dark ? (
                  <span className="mini-board" style={b.texture ? { backgroundImage: TEXTURES[b.texture], backgroundSize: '200px' } : undefined}>
                    <span style={{ background: b.light }} /><span style={{ background: b.dark }} />
                    <span style={{ background: b.dark }} /><span style={{ background: b.light }} />
                  </span>
                ) : (
                  <span className="mini-board auto">♟</span>
                )}
                {b.label}
              </button>
            ))}
          </div>

          <span className="muted small">Pieces</span>
          <div className="swatch-grid">
            {PIECE_SETS.map((p) => (
              <button key={p.name} className={`swatch ${pieceSet === p.name ? 'active' : ''}`} onClick={() => setPieceSet(p.name)}>
                {p.name === 'default'
                  ? <span className="piece-preview default" aria-hidden="true">♞</span>
                  : <img className="piece-preview" src={`/pieces/${p.name}/wN.svg`} alt="" />}
                {p.label}
              </button>
            ))}
          </div>
          <a className="muted small" href="/pieces/CREDITS.md" target="_blank" rel="noopener noreferrer">Piece set credits and licences</a>
        </div>
      )}
    </div>
  )
}
