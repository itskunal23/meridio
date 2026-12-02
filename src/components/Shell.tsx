import { useEffect } from 'react'
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { BookOpenCheck, FolderKanban, Globe, LayoutDashboard, Plus, Settings } from 'lucide-react'
import { Logo } from './Logo'
import { useStore } from '../lib/store'
import { QuickCaptureProvider, useQuickCapture } from './QuickCapture'

const NAV = [
  { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/app/accomplishments', label: 'My Record', icon: BookOpenCheck },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/portfolio', label: 'Portfolio', icon: Globe },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

export function Shell() {
  const { user } = useAuth()
  if (user === undefined) return <div className="page" role="status" aria-label="Loading" />
  if (user === null) return <Navigate to="/login" replace />
  return (
    <QuickCaptureProvider>
      <ShellInner />
    </QuickCaptureProvider>
  )
}

function ShellInner() {
  const { open } = useQuickCapture()
  const { saveError, loaded } = useStore()
  const { user } = useAuth()

  // "c" opens capture unless the user is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'c' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable], dialog')) return
      e.preventDefault()
      open()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="side">
        <Link to="/" className="brand" aria-label="meridio home">
          <Logo /> meridio
        </Link>
        <button type="button" className="btn primary capture-btn" onClick={() => open()}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Plus aria-hidden /> Add accomplishment
          </span>
          <kbd aria-hidden>C</kbd>
        </button>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <n.icon aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">Signed in as {user?.email}</div>
      </aside>
      <main id="main" className="main" tabIndex={-1}>
        {saveError && (
          <div className="banner warn" role="alert" style={{ margin: '16px 40px 0' }}>
            {saveError}
          </div>
        )}
        {loaded ? <Outlet /> : !saveError && <div className="page" role="status" aria-label="Loading" />}
      </main>
    </div>
  )
}
