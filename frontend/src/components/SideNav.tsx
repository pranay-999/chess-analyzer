// The main menu, like Chess.com's: a few big sections, each with a sub-menu that opens beside it
// when you point at it (or tab to it with the keyboard). Clicking a section opens its main page.
// Pure CSS shows the sub-menus (:hover / :focus-within), see "Phase 41" in index.css.

import { NavLink, useLocation } from 'react-router'

interface Section {
  icon: string
  label: string
  to: string
  /** Pages that count as this section, for highlighting it (besides `to`). */
  also?: string[]
  items: [icon: string, label: string, to: string][]
}

const SECTIONS: Section[] = [
  { icon: '📂', label: 'My games', to: '/', also: ['/games', '/import'], items: [
    ['📂', 'My games', '/'],
    ['📥', 'Import a game', '/import'],
    ['🔎', 'Game search', '/analyze?view=search'],
    ['🗂️', 'Game collections', '/analyze?view=collections'],
  ] },
  { icon: '♟️', label: 'Play', to: '/play', items: [
    ['🤖', 'Play bots', '/play'],
    ['🎓', 'Assisted game', '/play?assisted=1'],
    ['📖', 'Learn an opening', '/play?mode=opening'],
    ['📋', 'From a position', '/play?mode=position'],
  ] },
  { icon: '🧩', label: 'Puzzles', to: '/puzzles', items: [
    ['🧩', 'Your puzzles', '/puzzles'],
    ['❌', 'Replay your mistakes', '/play?mode=mistakes'],
  ] },
  { icon: '🎓', label: 'Learn', to: '/openings', items: [
    ['🧭', 'Opening explorer', '/openings'],
    ['🤖', 'Learn an opening vs bot', '/play?mode=opening'],
    ['🎯', 'Practise a line', '/openings?tab=practise'],
    ['📚', 'Repertoire', '/openings?tab=repertoire'],
    ['📊', 'Openings from my games', '/openings?tab=games'],
    ['🏁', 'Endgames', '/play?mode=endgames'],
  ] },
  { icon: '🔍', label: 'Analysis', to: '/analyze', items: [
    ['🔍', 'Analysis board', '/analyze'],
    ['✏️', 'Set up a position', '/analyze?view=setup'],
    ['💾', 'Saved analyses', '/analyze?view=saved'],
  ] },
  { icon: '📊', label: 'Stats', to: '/stats', items: [] },
]

export default function SideNav() {
  const { pathname } = useLocation()
  const isIn = (s: Section) =>
    s.to === '/' ? pathname === '/' || (s.also ?? []).some((p) => pathname.startsWith(p))
      : pathname.startsWith(s.to) || (s.also ?? []).some((p) => pathname.startsWith(p))

  return (
    <nav className="topnav">
      {SECTIONS.map((s) => (
        <div key={s.label} className={`nav-section ${s.items.length ? 'has-menu' : ''}`}>
          <NavLink to={s.to} end={s.to === '/'} className={() => (isIn(s) ? 'active' : '')}>
            <span className="nav-icon" aria-hidden="true">{s.icon}</span><span className="nav-label">{s.label}</span>
          </NavLink>
          {s.items.length > 0 && (
            <div className="flyout" role="menu" aria-label={s.label}>
              {s.items.map(([icon, label, to]) => (
                <NavLink key={label} to={to} role="menuitem" className="flyout-item" end>
                  <span className="nav-icon" aria-hidden="true">{icon}</span>{label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  )
}
