// The Analysis board's start menu: paste something to load, or pick what to do.

import { useState } from 'react'

const EXAMPLES = [
  { label: "Fool's mate (PGN)", text: '[White "Me"]\n[Black "Friend"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1' },
  { label: 'Mate in 1 (FEN)', text: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1' },
]

const TILES = [
  { key: 'setup', icon: '✏️', title: 'Set Up Position', text: 'Start analysis from any position' },
  { key: 'new', icon: '♟️', title: 'New Analysis', text: 'Start with a new board' },
  { key: 'collections', icon: '🗂️', title: 'Game Collections', text: 'Organise your games into collections' },
  { key: 'search', icon: '🔎', title: 'Game Search', text: 'Search every game in the app: yours and other players' },
  { key: 'explore', icon: '🧭', title: 'Explore', text: 'Discover common openings and the moves people play' },
  { key: 'saved', icon: '💾', title: 'Saved Analysis', text: 'Look back on analyses you saved' },
] as const

export type MenuChoice = (typeof TILES)[number]['key']

export default function AnalysisMenu({ busy, error, onLoad, onChoose, onLoadPrevious }: {
  busy: boolean
  error: string | null
  onLoad: (text: string) => void           // a PGN, FEN or game link
  onChoose: (choice: MenuChoice) => void
  onLoadPrevious?: () => void              // undefined = nothing to load
}) {
  const [text, setText] = useState('')

  async function pasteAndLoad() {
    try {
      const clip = await navigator.clipboard.readText()
      if (clip.trim()) {
        setText(clip)
        onLoad(clip)
      }
    } catch {
      // the browser refused: the box still works with long-press / Ctrl+V
    }
  }

  return (
    <div className="game-panel analysis-menu">
      <div className="panel-header"><span aria-hidden="true">🔍</span> Analysis</div>
      <div className="panel-body">
        <div className="paste-row">
          <textarea id="analysis-paste" className="paste-box small-paste" rows={2} value={text} onChange={(e) => setText(e.target.value)}
                    placeholder="Paste a PGN, FEN, or a Chess.com / Lichess game link…" />
          <button className="btn icon-btn" onClick={() => void pasteAndLoad()} title="Paste from clipboard" aria-label="Paste from clipboard">📋</button>
        </div>
        <button className="btn primary" onClick={() => onLoad(text)} disabled={busy || !text.trim()}>
          {busy ? <span className="spinner inline" /> : null} Load
        </button>
        {error && <p className="error small">{error}</p>}
        <span className="muted small">
          Try:{' '}
          {EXAMPLES.map((ex) => (
            <button key={ex.label} className="link-btn" onClick={() => setText(ex.text)}>{ex.label}</button>
          ))}
        </span>

        <div className="menu-tiles">
          {TILES.map((t) => (
            <button key={t.key} className="menu-tile" onClick={() => onChoose(t.key)}>
              <span className="tile-icon" aria-hidden="true">{t.icon}</span>
              <span className="tile-text"><strong>{t.title}</strong><span className="muted small">{t.text}</span></span>
            </button>
          ))}
        </div>
        {onLoadPrevious && (
          <button className="link-btn load-previous" onClick={onLoadPrevious}>🕘 Load previous</button>
        )}
      </div>
    </div>
  )
}
