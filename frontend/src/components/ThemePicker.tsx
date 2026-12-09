import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'
import { setSoundOn, useSoundOn } from '../sounds'
import { TEXTURES, type TextureName } from '../boardTextures'
import { useTheme } from '../theme'
import {
  BOARD_SIZE_MAX, BOARD_SIZE_MIN, BOARDS, DEFAULT_LOOK, LAYOUT_PRESETS, LOOK_OPTIONS, PIECE_SETS, THEME_SETS, THEMES, type BoardName, type Look,
} from '../themeData'

const IN_APP = navigator.userAgent.includes('ChessAnalyzerApp')

/**
 * The ⚙ button in the header: everything you can set, on four tabs.
 *   General: your account (log in / out) and sounds · Colours · Board · Layout
 */
export default function ThemePicker() {
  const { theme, setTheme, board, setBoard, pieceSet, setPieceSet, boardSize, setBoardSize, showArrows, setShowArrows, look, setLook } = useTheme()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'general' | 'colours' | 'board' | 'layout'>('general')
  const { user, logout } = useAuth()
  const soundOn = useSoundOn()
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
      <button className="settings-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Settings" title="Settings">
        ⚙<span className="picker-label"> Settings</span>
      </button>
      {open && (
        <div className="picker-menu" role="dialog" aria-label="Settings">
          <div className="picker-tabs" role="tablist">
            {([['general', '⚙ General'], ['colours', '🎨 Colours'], ['board', '♟ Board'], ['layout', '▦ Layout']] as const).map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key} className={`picker-tab ${tab === key ? 'active' : ''}`}
                      onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>

          {tab === 'general' && (<>
          <span className="muted small">Account</span>
          {user ? (
            <div className="settings-row">
              <span>👤 <strong>{user.username}</strong>{user.guest && <span className="muted small"> (guest)</span>}</span>
              <button className="btn small-btn" onClick={() => { setOpen(false); void logout() }}>⎋ Log out</button>
            </div>
          ) : (
            <div className="settings-row">
              <span className="muted small">Log in to keep your settings, repertoire and saved analyses on every device.</span>
              <Link className="btn primary small-btn" to="/login" onClick={() => setOpen(false)}>Log in</Link>
            </div>
          )}
          {/* Inside the Android app (it adds "ChessAnalyzerApp" to the user agent, see mobile/capacitor.config.json):
              which server it's using, and a way back to its Connect screen (bundled in the app at https://localhost). */}
          {IN_APP && (<>
            <span className="muted small">Android app</span>
            <div className="settings-row">
              <span className="small">📱 Connected to <strong>{location.host}</strong></span>
              <button className="btn small-btn" onClick={() => location.assign('https://localhost/?change=1')}>Change server</button>
            </div>
          </>)}
          <span className="muted small">Sounds</span>
          <label className="settings-row switch-row">
            <span>{soundOn ? '🔊' : '🔇'} Move sounds</span>
            <input type="checkbox" checked={soundOn} onChange={(e) => setSoundOn(e.target.checked)} />
          </label>
          <span className="muted small">Reset</span>
          <div className="settings-row">
            <span className="muted small">Back to the default look: Nordic Light colours, board and pieces, sidebar layout, board fits the screen.</span>
            <button className="btn small-btn" onClick={() => {
              setTheme('nordic'); setBoard('theme'); setPieceSet('nordic'); setBoardSize(null); setShowArrows(false); setLook(DEFAULT_LOOK)
            }}>↺ Reset</button>
          </div>
          <span className="muted small">Quick looks</span>
          <div className="row-buttons">
            <button className="btn small-btn" onClick={() => setTab('colours')}>🎨 Colours</button>
            <button className="btn small-btn" onClick={() => setTab('board')}>♟ Board</button>
            <button className="btn small-btn" onClick={() => setTab('layout')}>▦ Layout</button>
          </div>
          </>)}

          {tab === 'board' && (<>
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
          </>)}

          {tab === 'colours' && (<>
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

          </>)}

          {tab === 'board' && (<>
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
                {p.name === 'default' || p.name === 'nordic'
                  ? <span className={`piece-preview ${p.name}`} aria-hidden="true">♞</span>
                  : <img className="piece-preview" src={`/pieces/${p.name}/wN.svg`} alt="" />}
                {p.label}
              </button>
            ))}
          </div>
          <a className="muted small" href="/pieces/CREDITS.md" target="_blank" rel="noopener noreferrer">Piece set credits and licences</a>
          </>)}

          {tab === 'layout' && (<>
          <span className="muted small">Layouts</span>
          <div className="preset-grid">
            {LAYOUT_PRESETS.map((p) => {
              const active = (Object.keys(p.look) as (keyof Look)[]).every((k) => look[k] === p.look[k])
              return (
                <button key={p.label} className={`preset ${active ? 'active' : ''}`} onClick={() => setLook(p.look)}>
                  <LayoutPreview look={p.look} />
                  <span className="preset-text"><strong>{p.label}</strong><span className="muted small">{p.description}</span></span>
                </button>
              )
            })}
          </div>
          {(Object.keys(LOOK_OPTIONS) as (keyof Look)[]).map((key) => (
            <div key={key} className="look-row">
              <span className="muted small">{LOOK_OPTIONS[key].label}</span>
              <div className="segmented">
                {LOOK_OPTIONS[key].options.map((o) => (
                  <button key={o.value} className={`seg ${look[key] === o.value ? 'active' : ''}`}
                          onClick={() => setLook({ [key]: o.value } as Partial<Look>)}>{o.label}</button>
                ))}
              </div>
            </div>
          ))}
          <span className="muted small">Saved in this browser, and with your account when you're logged in.</span>
          </>)}
        </div>
      )}
    </div>
  )
}

/** A tiny drawing of a layout: navigation, board and move panel as blocks. */
function LayoutPreview({ look }: { look: Look }) {
  return (
    <span className={`layout-preview nav-${look.layout} panel-${look.panel} corners-${look.corners}`} aria-hidden="true">
      {look.layout !== 'focus' && <span className="lp-nav" />}
      <span className="lp-main">
        <span className="lp-board" />
        <span className="lp-panel" />
      </span>
    </span>
  )
}
