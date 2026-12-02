import { Link } from 'react-router-dom'
import { Logo } from './Logo'

/** Header shared by the public pages: one filled action, always in view. */
export function SiteHeader() {
  return (
    <header className="lp-head">
      <Link to="/" className="brand" aria-label="meridio home">
        <Logo /> meridio
      </Link>
      <nav aria-label="Primary">
        <Link to="/pricing" className="btn ghost">
          Pricing
        </Link>
        <Link to="/app" className="btn primary">
          Start documenting
        </Link>
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="lp-foot">
      <span>meridio. Make your work count.</span>
      <nav aria-label="Footer">
        <Link to="/pricing">Pricing</Link>
        <Link to="/app">Open the app</Link>
        <Link to="/app/settings">Settings and export</Link>
      </nav>
    </footer>
  )
}
