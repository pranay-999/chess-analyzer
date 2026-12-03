import type { ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams } from 'react-router'
import { useAuth } from './auth'
import ErrorBoundary from './components/ErrorBoundary'
import ThemePicker from './components/ThemePicker'
import { setSoundOn, useSoundOn } from './sounds'
import AnalyzePage from './pages/AnalyzePage'
import GamePage from './pages/GamePage'
import HomePage from './pages/HomePage'
import ImportPage from './pages/ImportPage'
import LoginPage from './pages/LoginPage'
import OnlineGamePage from './pages/OnlineGamePage'
import OpeningsPage from './pages/OpeningsPage'
import OnlinePage from './pages/OnlinePage'
import PlayPage from './pages/PlayPage'
import PuzzlesPage from './pages/PuzzlesPage'
import StatsPage from './pages/StatsPage'

/** The frame around every page: header + whichever page matches the URL. */
export default function App() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const soundOn = useSoundOn()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-icon">♞</span> Chess Analyzer
        </Link>
        <nav className="topnav">
          <NavLink to="/" end><span className="nav-icon" aria-hidden="true">📂</span>My games</NavLink>
          <NavLink to="/stats"><span className="nav-icon" aria-hidden="true">📊</span>Stats</NavLink>
          <NavLink to="/openings"><span className="nav-icon" aria-hidden="true">📖</span>Openings</NavLink>
          <NavLink to="/puzzles"><span className="nav-icon" aria-hidden="true">🧩</span>Puzzles</NavLink>
          <NavLink to="/play"><span className="nav-icon" aria-hidden="true">♟️</span>Play</NavLink>
          <NavLink to="/online"><span className="nav-icon" aria-hidden="true">🌐</span>Online</NavLink>
          <NavLink to="/analyze"><span className="nav-icon" aria-hidden="true">🔍</span>Analysis board</NavLink>
        </nav>
        <div className="account">
          <ThemePicker />
          <button className="btn small-btn" onClick={() => setSoundOn(!soundOn)}
                  title={soundOn ? 'Sounds on (click to mute)' : 'Sounds off (click to turn on)'}
                  aria-label={soundOn ? 'Mute sounds' : 'Turn sounds on'}>{soundOn ? '🔊' : '🔇'}</button>
          {user ? (
            <>
              <span className="muted small">{user.username}</span>
              <button className="btn small-btn" onClick={() => void logout()}>Log out</button>
            </>
          ) : (
            <Link to="/login" className="btn small-btn">Log in</Link>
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
            <Route path="/online" element={<RequireLogin><OnlinePage /></RequireLogin>} />
            <Route path="/online/:id" element={<RequireLogin><OnlineGameRoute /></RequireLogin>} />
            <Route path="/games/:id" element={<GameRoute />} />
            <Route path="*" element={<p className="muted">Page not found.</p>} />
          </Routes>
        </ErrorBoundary>
      </main>
    </>
  )
}

/** Shows the page only when logged in; otherwise sends you to /login and back here afterwards. */
function RequireLogin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  return children
}

/** key={id}: when the id in the URL changes, React throws away the old page and its state. */
function GameRoute() {
  const { id } = useParams()
  return <GamePage key={id} />
}

function OnlineGameRoute() {
  const { id } = useParams()
  return <OnlineGamePage key={id} />
}
