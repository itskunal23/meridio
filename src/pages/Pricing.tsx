import { Link } from 'react-router-dom'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'
import { useTitle } from '../components/ui'

interface Plan {
  name: string
  price: string
  note: string
  tagline: string
  features: string[]
  cta: { label: string; to?: string }
}

const PLANS: Plan[] = [
  {
    name: 'Free',
    price: '$0',
    note: 'Free forever. No credit card.',
    tagline: 'Your permanent work record',
    features: [
      'Projects and accomplishment records',
      'Evidence, links, screenshots, and measurements',
      'Search and browse your history',
      'Monthly and since-last-review summaries',
      'Basic LinkedIn, resume, and interview output',
      'Full data export',
      'Private storage in your browser',
    ],
    cta: { label: 'Start free', to: '/app' },
  },
  {
    name: 'Career Sprint',
    price: '$19.99 once',
    note: '90 days of access. No subscription, no renewal.',
    tagline: 'For a review, promotion, or job search with a deadline',
    features: [
      'A review-ready packet built from your entries, with evidence attached',
      'Every number carries its label, so nothing is inflated',
      'Cloud backup and sync during the 90 days',
      'Shareable portfolio link with per-entry privacy',
      'Your records and exports stay yours afterward',
    ],
    cta: { label: 'Not available yet' },
  },
]

export default function Pricing() {
  useTitle('Pricing')
  return (
    <div className="lp">
      <SiteHeader />
      <main id="main" className="pricing">
        <h1>Free to keep your record. Pay once when you need the packet.</h1>
        <p className="lp-p muted">
          Career Sprint needs accounts and cloud storage, which this release does not have. The prices below are the planned launch offer, not something you can buy today.
        </p>
        <div className="plans">
          {PLANS.map((p) => (
            <section key={p.name} className="plan" aria-labelledby={`plan-${p.name}`}>
              <h2 id={`plan-${p.name}`}>{p.name}</h2>
              <p className="plan-price">{p.price}</p>
              <p className="hint">{p.note}</p>
              <p>
                <strong>{p.tagline}</strong>
              </p>
              <ul>
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {p.cta.to ? (
                <Link to={p.cta.to} className="btn primary lg">
                  {p.cta.label}
                </Link>
              ) : (
                <button className="btn lg" disabled>
                  {p.cta.label}
                </button>
              )}
            </section>
          ))}
        </div>
        <p className="lp-p">
          <strong>Your records stay yours.</strong> If you cancel, you keep your accomplishments and original evidence and can export them at any time. Paid features add convenience, never a hold on your work.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
