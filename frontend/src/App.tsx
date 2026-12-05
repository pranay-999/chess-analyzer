import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router'
import { useAuth } from './auth'
import ErrorBoundary from './components/ErrorBoundary'
import SettingsSync from './components/SettingsSync'
import ThemePicker from './components/ThemePicker'
import { setSoundOn, useSoundOn } from './sounds'
import { useTheme } from './theme'
import AnalyzePage from './pages/AnalyzePage'
import GamePage from './pages/GamePage'
import HomePage from './pages/HomePage'
import ImportPage from './pages/ImportPage'
import LoginPage from './pages/LoginPage'
import OpeningsPage from './pages/OpeningsPage'
import PlayPage from './pages/PlayPage'
import PuzzlesPage from './pages/PuzzlesPage'
import StatsPage from './pages/StatsPage'

/** The frame around every page: header + whichever page matches the URL. */
export default function App() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const soundOn = useSoundOn()
  const [navCollapsed, setNavCollapsedState] = useState(() => {
    try {
      return localStorage.getItem('nav') === 'collapsed'
    } catch {
      return false
    }
  })
  function setNavCollapsed(collapsed: boolean) {
    setNavCollapsedState(collapsed)
    try {
      localStorage.setItem('nav', collapsed ? 'collapsed' : 'open')
    } catch {
      // not remembered: fine
    }
  }

  // "Hidden" navigation (🎨 → Layout): the menu slides in from ☰ and closes again when you go to a page.
  const { look } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const [openedOn, setOpenedOn] = useState(pathname)
  if (openedOn !== pathname) {   // navigated: close it (adjusting state while rendering, React's documented pattern)
    setOpenedOn(pathname)
    setMenuOpen(false)
  }
  useEffect(() => {
    document.documentElement.dataset.menu = look.layout === 'focus' && menuOpen ? 'open' : 'closed'
  }, [look.layout, menuOpen])

  // The CSS reads <html data-nav="collapsed"> (sidebar width, page margin).
  useEffect(() => {
    document.documentElement.dataset.nav = navCollapsed ? 'collapsed' : 'open'
  }, [navCollapsed])
  return (
    <>
      <SettingsSync />
      {look.layout === 'focus' && (
        <button className="menu-fab" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}
                aria-label={menuOpen ? 'Close the menu' : 'Open the menu'} title="Menu">{menuOpen ? '✕' : '☰'}</button>
      )}
      {look.layout === 'focus' && menuOpen && <div className="menu-scrim" onClick={() => setMenuOpen(false)} />}
      <header className="topbar">
        <div className="brand-row">
          <Link to="/" className="brand">
            <span className="brand-icon">♞</span><span className="nav-label"> Chess Analyzer</span>
          </Link>
          {/* Wide screens: collapse the sidebar to icons only, for more room for the board. */}
          <button className="collapse-btn" onClick={() => setNavCollapsed(!navCollapsed)}
                  title={navCollapsed ? 'Show the menu' : 'Hide the menu'} aria-label={navCollapsed ? 'Show the menu' : 'Hide the menu'}>
            {navCollapsed ? '»' : '«'}
          </button>
        </div>
        <nav className="topnav">
          <NavLink to="/" end><span className="nav-icon" aria-hidden="true">📂</span><span className="nav-label">My games</span></NavLink>
          <NavLink to="/stats"><span className="nav-icon" aria-hidden="true">📊</span><span className="nav-label">Stats</span></NavLink>
          <NavLink to="/openings"><span className="nav-icon" aria-hidden="true">📖</span><span className="nav-label">Openings</span></NavLink>
          <NavLink to="/puzzles"><span className="nav-icon" aria-hidden="true">🧩</span><span className="nav-label">Puzzles</span></NavLink>
          <NavLink to="/play"><span className="nav-icon" aria-hidden="true">♟️</span><span className="nav-label">Play</span></NavLink>
          <NavLink to="/analyze"><span className="nav-icon" aria-hidden="true">🔍</span><span className="nav-label">Analysis board</span></NavLink>
        </nav>
        <div className="account">
          <ThemePicker />
          <button className="btn small-btn" onClick={() => setSoundOn(!soundOn)}
                  title={soundOn ? 'Sounds on (click to mute)' : 'Sounds off (click to turn on)'}
                  aria-label={soundOn ? 'Mute sounds' : 'Turn sounds on'}>{soundOn ? '🔊' : '🔇'}</button>
          {user ? (
            <>
              <span className="muted small nav-label">{user.username}</span>
              <button className="btn small-btn" onClick={() => void logout()} title="Log out">
                <span aria-hidden="true">⎋</span><span className="nav-label"> Log out</span>
              </button>
            </>
          ) : (
            <Link to="/login" className="btn small-btn" title="Log in">
              <span aria-hidden="true">👤</span><span className="nav-label"> Log in</span>
            </Link>
          )}
        </div>
      </header>
      <main className="container">
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/analyze" element={<AnalyzePage />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/puzzles" element={<PuzzlesPage />} />
            <Route path="/openings" element={<OpeningsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/games/:id" element={<GameRoute />} />
            <Route path="*" element={<p className="muted">Page not found.</p>} />
          </Routes>
        </ErrorBoundary>
      </main>
    </>
  )
}


/** key={id}: when the id in the URL changes, React throws away the old page and its state. */
function GameRoute() {
  const { id } = useParams()
  return <GamePage key={id} />
}

