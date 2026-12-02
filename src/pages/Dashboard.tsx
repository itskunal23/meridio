import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { activityFeed, ageLabel, hasEvidence, nextStep, partsFor, projectOf, resurface } from '../lib/select'
import { fmtDate, plural, relative } from '../lib/format'
import { STATUS_LABEL } from '../lib/labels'
import { Completeness, Empty, useTitle } from '../components/ui'
import { CaptureButton, useQuickCapture } from '../components/QuickCapture'

const GUIDE_KEY = 'meridio.guide.v1'

/** Three-line orientation for new people. Dismissed once, remembered in this browser. */
function FirstRun() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) === '1'
    } catch {
      return false
    }
  })
  if (hidden) return null
  const dismiss = () => {
    setHidden(true)
    try {
      localStorage.setItem(GUIDE_KEY, '1')
    } catch {
      /* the guide may reappear, which is harmless */
    }
  }
  return (
    <aside className="guide" aria-label="How meridio works">
      <button type="button" className="guide-x" onClick={dismiss} aria-label="Dismiss this guide">
        <X aria-hidden />
      </button>
      <ol>
        <li>
          <strong>Capture</strong> one sentence about what you finished.
        </li>
        <li>
          <strong>Back it up</strong> with a link, screenshot, or number. Each number shows how sure you are: entered by you, measured, or confirmed by someone else.
        </li>
        <li>
          <strong>Use it</strong> for a resume bullet, an update, or an interview story.
        </li>
      </ol>
    </aside>
  )
}

const BACKUP_KEY = 'meridio.backup-note.v1'

/** Data lives only in this browser, so say so once there is something worth losing. */
function BackupNote() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(BACKUP_KEY) === '1'
    } catch {
      return false
    }
  })
  if (hidden) return null
  return (
    <div className="banner" role="status" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <span>Your record is stored in this browser only. Export a backup so clearing site data never wipes it.</span>
      <Link className="btn sm" to="/app/settings">
        Export a backup
      </Link>
      <button
        type="button"
        className="link-btn small"
        onClick={() => {
          setHidden(true)
          try {
            localStorage.setItem(BACKUP_KEY, '1')
          } catch {
            /* the note may come back, which is harmless */
          }
        }}
      >
        Dismiss
      </button>
    </div>
  )
}

export default function Dashboard() {
  useTitle('Home')
  const { ws, loadSample, removeSample } = useStore()
  const { open } = useQuickCapture()
  const step = nextStep(ws)
  const again = resurface(ws)
  const active = ws.projects.filter((p) => p.status === 'building' || p.status === 'shipped')
  const sorted = [...ws.accomplishments].sort((a, b) => (a.date < b.date ? 1 : -1))
  const missing = sorted.filter((a) => !hasEvidence(ws, a))
  const unfinished = sorted.filter((a) => partsFor(ws, a).some((x) => !x.done && x.key !== 'measure'))
  const ready = sorted.slice(0, 4)
  const feed = activityFeed(ws, 8)

  if (ws.projects.length === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <h1>Your work, on the record</h1>
            <p className="muted" style={{ marginTop: 10 }}>
              Add a project, then capture what you shipped, fixed, or learned while the details are fresh. Each entry can carry links, screenshots, and measurements, and later become a LinkedIn update, a resume bullet, or a case study.
            </p>
          </div>
        </div>
        <FirstRun />
        <div className="actions" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Link className="btn primary lg" to="/app/projects?new=1">
            <Plus aria-hidden /> Add your first project
          </Link>
          <button className="link-btn small" onClick={loadSample}>
            Load a sample project to look around
          </button>
        </div>
        <p className="hint" style={{ marginTop: 14 }}>
          The sample is example data, labeled as such, and you can remove it from Settings.
        </p>
      </div>
    )
  }

  const covered = sorted.length - missing.length
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Home</h1>
          <div className="focus-line">
            <span>{plural(active.length, 'active project')}</span>
            <span>{plural(sorted.length, 'accomplishment')} documented</span>
            <span>
              {covered} of {sorted.length} with evidence
            </span>
          </div>
        </div>
        <div className="actions">
          <CaptureButton className="btn primary lg">
            <Plus aria-hidden /> Capture accomplishment
          </CaptureButton>
        </div>
      </div>

      {ws.sample && (
        <div className="banner" role="status" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>
            <strong>Sample workspace.</strong> These entries are example data, not your own.
          </span>
          <button type="button" className="btn sm" onClick={removeSample}>
            Clear sample data
          </button>
        </div>
      )}
      {!ws.sample && ws.accomplishments.length >= 2 && <BackupNote />}

      <FirstRun />

      {step && (
        <section className="next" aria-labelledby="h-next">
          <h2 id="h-next" className="sr-only">
            Suggested next step
          </h2>
          <div>
            <p className="next-label">{step.label}</p>
            <p className="muted small">{step.why}</p>
          </div>
          {step.to === 'capture' ? (
            <button type="button" className="btn" onClick={() => open()}>
              Start
            </button>
          ) : (
            <Link className="btn" to={step.to}>
              Open
            </Link>
          )}
        </section>
      )}

      <div className="cols">
        <div>
          <section aria-labelledby="h-ready">
            <div className="section-head">
              <h2 id="h-ready">Recent entries</h2>
            </div>
            {ready.length === 0 ? (
              <p className="muted small">Your latest accomplishments appear here.</p>
            ) : (
              <ul className="rows">
                {ready.map((a) => (
                  <li key={a.id}>
                    <Link to={`/app/accomplishments/${a.id}`} className="row-link" viewTransition>
                      <div>
                        <div className="row-title">{a.title}</div>
                        <div className="row-meta">
                          <span>{projectOf(ws, a.projectId)?.name}</span>
                          <span>{fmtDate(a.date)}</span>
                        </div>
                      </div>
                      <span className="small">Open</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

        </div>

        <aside>
          <section aria-labelledby="h-missing">
            <div className="section-head">
              <h2 id="h-missing">Worth finishing</h2>
            </div>
            {unfinished.length === 0 ? (
              <p className="muted small">Every entry has its problem, approach, result, and evidence.</p>
            ) : (
              <>
                <p className="muted small" style={{ marginBottom: 8 }}>
                  Entries are usable as they are. These are the ones where one more detail would make them easier to explain later.
                </p>
                <ul className="rows">
                  {unfinished.slice(0, 5).map((a) => (
                    <li key={a.id}>
                      <Link to={`/app/accomplishments/${a.id}`} className="row-link" viewTransition>
                        <div>
                          <div className="row-title">{a.title}</div>
                          <div className="row-meta">
                            <Completeness parts={partsFor(ws, a)} onlyMissing />
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

        </aside>
      </div>

      <details className="more">
        <summary>More from your record</summary>
        <div className="cols">
          <div>
          <section aria-labelledby="h-building">
            <div className="section-head">
              <h2 id="h-building">Currently building</h2>
              <Link to="/app/projects" className="small">
                All projects
              </Link>
            </div>
            {active.length === 0 ? (
              <Empty title="No active projects">Set a project to Building to see it here.</Empty>
            ) : (
              <ul className="rows">
                {active.map((p) => {
                  const accs = ws.accomplishments.filter((a) => a.projectId === p.id)
                  const last = [...accs].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
                  const nextMs = p.milestones.length
                  return (
                    <li key={p.id}>
                      <Link to={`/app/projects/${p.id}`} className="row-link" viewTransition>
                        <div>
                          <div className="row-title">{p.name}</div>
                          <div className="row-meta">
                            <span>{STATUS_LABEL[p.status]}</span>
                            <span>{plural(accs.length, 'accomplishment')}</span>
                            <span>{plural(nextMs, 'milestone')}</span>
                            <span>{last ? `Last entry ${relative(last.date)}` : 'Nothing captured yet'}</span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>


          <section className="section" aria-labelledby="h-act">
            <div className="section-head">
              <h2 id="h-act">Activity</h2>
            </div>
            {feed.length === 0 ? (
              <p className="muted small">Milestones, accomplishments, and records show up here by date.</p>
            ) : (
              <ol className="timeline">
                {feed.map((a, i) => (
                  <li key={i} className="tl-item">
                    <span className="tl-date">{fmtDate(a.date, { month: 'short', day: 'numeric' })}</span>
                    <span>
                      <Link to={a.to}>{a.label}</Link>
                      <span className="muted"> · {a.kind}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          </div>
          <aside>
          {again && (
            <section className="section" aria-labelledby="h-again">
              <div className="section-head">
                <h2 id="h-again">From earlier</h2>
              </div>
              <Link to={`/app/accomplishments/${again.a.id}`} className="row-link" viewTransition>
                <div>
                  <div className="row-title">{again.a.title}</div>
                  <div className="row-meta">
                    <span>{ageLabel(again.daysAgo)}</span>
                    <span>{projectOf(ws, again.a.projectId)?.name}</span>
                  </div>
                  {again.a.result && <p className="muted small" style={{ marginTop: 4 }}>{again.a.result}</p>}
                </div>
              </Link>
            </section>
          )}


          <section className="section" aria-labelledby="h-cov">
            <div className="section-head">
              <h2 id="h-cov">Coverage by project</h2>
            </div>
            <div>
              {ws.projects.map((p) => {
                const accs = ws.accomplishments.filter((a) => a.projectId === p.id)
                const ok = accs.filter((a) => hasEvidence(ws, a)).length
                return (
                  <div key={p.id} className="coverage-row">
                    <Link to={`/app/projects/${p.id}`}>{p.name}</Link>
                    <span className="num">{accs.length ? `${ok} of ${accs.length}` : 'No entries'}</span>
                  </div>
                )
              })}
            </div>
          </section>
          </aside>
        </div>
      </details>
    </div>
  )
}
