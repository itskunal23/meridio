import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { buildReview, evidenceRate, monthRange } from '../lib/review'
import { fmtDate, fmtMonth, fmtNum, plural, today } from '../lib/format'
import { projectOf } from '../lib/select'
import { Empty, useTitle, useToast } from '../components/ui'

const LAST_KEY = 'shipproof.lastReview'
const readLast = () => {
  try {
    return localStorage.getItem(LAST_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function Review() {
  useTitle('Review')
  const { ws } = useStore()
  const toast = useToast()
  const now = new Date()
  const [mode, setMode] = useState<'month' | 'since'>('month')
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [last, setLast] = useState(readLast)
  const [since, setSince] = useState(last)

  const [mStart, mEnd] = monthRange(ym.y, ym.m)
  const start = mode === 'month' ? mStart : since
  const end = mode === 'month' ? mEnd : today()
  const r = start ? buildReview(ws, start, end) : null
  const step = (d: number) =>
    setYm(({ y, m }) => {
      const t = new Date(y, m + d, 1)
      return { y: t.getFullYear(), m: t.getMonth() }
    })
  const rate = evidenceRate(ws)

  const markReviewed = () => {
    const t = today()
    try {
      localStorage.setItem(LAST_KEY, t)
    } catch {
      toast('Could not save the review date in this browser.', 'error')
      return
    }
    setLast(t)
    toast('Review date saved.')
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Review</h1>
          <p className="muted">What you finished, what you measured, and what still needs evidence. Everything here comes from your own records.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Review period">
        <button role="tab" aria-selected={mode === 'month'} onClick={() => setMode('month')}>
          Monthly
        </button>
        <button role="tab" aria-selected={mode === 'since'} onClick={() => setMode('since')}>
          Since my last review
        </button>
      </div>

      <div className="filters" style={{ marginTop: 20 }}>
        {mode === 'month' ? (
          <>
            <button className="btn ghost" onClick={() => step(-1)} aria-label="Previous month">
              <ChevronLeft aria-hidden />
            </button>
            <strong aria-live="polite">{fmtMonth(mStart)}</strong>
            <button className="btn ghost" onClick={() => step(1)} aria-label="Next month" disabled={mEnd >= today()}>
              <ChevronRight aria-hidden />
            </button>
          </>
        ) : (
          <>
            <label htmlFor="rv-since">Since</label>
            <input id="rv-since" type="date" value={since} max={today()} onChange={(e) => setSince(e.target.value)} />
            <button className="btn" onClick={markReviewed}>
              Mark today as my review date
            </button>
            {last && <span className="hint">Last saved: {fmtDate(last)}</span>}
          </>
        )}
      </div>

      {!r ? (
        <Empty title="Pick a start date">
          Choose when your last review, promotion discussion, or job change happened. This view lists everything you recorded after it.
        </Empty>
      ) : r.finished.length === 0 && r.measurements.length === 0 ? (
        <Empty
          title="Nothing recorded in this period"
          action={
            <Link className="btn primary" to="/app/capture">
              Capture accomplishment
            </Link>
          }
        >
          If you shipped something and did not write it down, add it now while you still remember the details.
        </Empty>
      ) : (
        <>
          <dl className="kv" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 24, margin: '28px 0 36px' }}>
            <div>
              <dt>Finished</dt>
              <dd className="big-num">{r.finished.length}</dd>
            </div>
            <div>
              <dt>Measurements</dt>
              <dd className="big-num">{r.measurements.length}</dd>
            </div>
            <div>
              <dt>Without evidence</dt>
              <dd className="big-num">{r.needsEvidence.length}</dd>
            </div>
          </dl>

          <section aria-labelledby="h-fin">
            <div className="section-head">
              <h2 id="h-fin">What you finished</h2>
            </div>
            {r.finished.length === 0 ? (
              <p className="muted small">No accomplishments in this period.</p>
            ) : (
              <ul className="rows">
                {r.finished.map((a) => (
                  <li key={a.id}>
                    <Link to={`/app/accomplishments/${a.id}`} className="row-link">
                      <div>
                        <div className="row-title">{a.title}</div>
                        <div className="row-meta">
                          <span>{projectOf(ws, a.projectId)?.name}</span>
                          <span>{fmtDate(a.date)}</span>
                        </div>
                        {a.problem && <p className="small muted" style={{ margin: '4px 0 0' }}>Problem: {a.problem}</p>}
                        {a.result && <p className="small muted" style={{ margin: '2px 0 0' }}>Result: {a.result}</p>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section" aria-labelledby="h-meas">
            <div className="section-head">
              <h2 id="h-meas">What you measured</h2>
            </div>
            {r.measurements.length === 0 ? (
              <p className="muted small">No measurements in this period. A number recorded now is easier to defend than one reconstructed later.</p>
            ) : (
              <ul className="rows">
                {r.measurements.map((m) => (
                  <li key={m.id}>
                    <Link to="/app/impact" className="row-link">
                      <div>
                        <div className="row-title">
                          {m.name}: {fmtNum(m.value)} {m.unit}
                        </div>
                        <div className="row-meta">
                          <span>{projectOf(ws, m.projectId)?.name}</span>
                          <span>{m.verification.replace('-', ' ')}</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section" aria-labelledby="h-gap">
            <div className="section-head">
              <h2 id="h-gap">Document before you forget</h2>
            </div>
            {r.needsEvidence.length === 0 && r.needsResult.length === 0 ? (
              <p className="muted small">Every accomplishment in this period has evidence and a result.</p>
            ) : (
              <ul className="rows">
                {r.needsEvidence.map((a) => (
                  <li key={`e-${a.id}`}>
                    <Link to={`/app/accomplishments/${a.id}`} className="row-link">
                      <div>
                        <div className="row-title">{a.title}</div>
                        <div className="row-meta">
                          <span>Needs a link, screenshot, or measurement</span>
                        </div>
                      </div>
                      <span className="small">Add evidence</span>
                    </Link>
                  </li>
                ))}
                {r.needsResult.map((a) => (
                  <li key={`r-${a.id}`}>
                    <Link to={`/app/accomplishments/${a.id}`} className="row-link">
                      <div>
                        <div className="row-title">{a.title}</div>
                        <div className="row-meta">
                          <span>No result written down</span>
                        </div>
                      </div>
                      <span className="small">Add result</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {rate !== null && (
        <p className="hint" style={{ marginTop: 36 }}>
          Across your whole record: {plural(ws.accomplishments.length, 'accomplishment')}, {Math.round(rate * 100)}% with evidence attached.
        </p>
      )}
    </div>
  )
}
