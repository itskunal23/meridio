import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { useTitle } from '../components/ui'

export default function NotFound({ reason }: { reason?: string }) {
  useTitle('Page not found')
  return (
    <main className="nf" id="main">
      <Logo size={36} />
      <h1>There is nothing at this address</h1>
      <p className="muted">{reason ?? 'The page may have moved, or the link may be mistyped.'}</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link className="btn primary" to="/app">
          Open dashboard
        </Link>
        <Link className="btn" to="/">
          Back to the home page
        </Link>
      </div>
    </main>
  )
}
