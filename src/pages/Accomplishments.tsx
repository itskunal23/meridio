import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtDate, fmtMonth } from '../lib/format'
import { evidenceFor, hasEvidence, matchesQuery, metricsFor, partsFor } from '../lib/select'
import { Completeness, Empty, useTitle } from '../components/ui'
import { CaptureButton } from '../components/QuickCapture'
import { ImportNotes } from '../components/ImportNotes'

export default function Accomplishments() {
  useTitle('My Record')
  const { ws } = useStore()
  const [params] = useSearchParams()
  const [project, setProject] = useState(params.get('project') ?? '')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [q, setQ] = useState('')
  const [importing, setImporting] = useState(false)
  const [tech, setTech] = useState('')
  const [year, setYear] = useState('')
  const techs = [...new Set(ws.projects.flatMap((p) => p.stack))].sort((a, b) => a.localeCompare(b))
  const years = [...new Set(ws.accomplishments.map((a) => a.date.slice(0, 4)))].sort().reverse()

  const list = ws.accomplishments
    .filter((a) => (!project || a.projectId === project) &&
        (!onlyMissing || !hasEvidence(ws, a)) &&
        (!tech || (ws.projects.find((p) => p.id === a.projectId)?.stack ?? []).includes(tech)) &&
        (!year || a.date.startsWith(year)) &&
        matchesQuery(ws, a, q))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  const groups: { month: string; items: typeof list }[] = []
  for (const a of list) {
    const m = fmtMonth(a.date)
    const g = groups.find((x) => x.month === m)
    if (g) g.items.push(a)
    else groups.push({ month: m, items: [a] })
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>My Record</h1>
          <p className="muted">Every entry is a claim with its reasoning and proof attached.</p>
        </div>
        <div className="actions">
          {ws.projects.length > 0 && (
            <button type="button" className="btn" onClick={() => setImporting(true)}>
              Import from notes
            </button>
          )}
          <Link className="btn" to="/app/impact">
            Measurements
          </Link>
          <Link className="btn" to="/app/review">
            Review a period
          </Link>
          <CaptureButton />
        </div>
      </div>

      {ws.accomplishments.length > 0 && (
        <div className="filters">
          <div className="search">
            <label className="sr-only" htmlFor="f-q">
              Search everything you have written
            </label>
            <Search aria-hidden size={16} />
            <input id="f-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search problems, decisions, evidence, results" />
          </div>
          <label className="sr-only" htmlFor="f-project">
            Filter by project
          </label>
          <select id="f-project" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects</option>
            {ws.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {techs.length > 0 && (
            <>
              <label className="sr-only" htmlFor="f-tech">
                Technology
              </label>
              <select id="f-tech" value={tech} onChange={(e) => setTech(e.target.value)}>
                <option value="">Any technology</option>
                {techs.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </>
          )}
          {years.length > 1 && (
            <>
              <label className="sr-only" htmlFor="f-year">
                Year
              </label>
              <select id="f-year" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Any year</option>
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </>
          )}
          <label className="check" style={{ alignItems: 'center' }}>
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
            Only entries without evidence
          </label>
        </div>
      )}

      {ws.accomplishments.length === 0 ? (
        <Empty title="No accomplishments yet" action={<Link className="btn primary" to="/app/capture">Capture your first</Link>}>
          Start with the last thing you finished, even if it was small.
        </Empty>
      ) : list.length === 0 ? (
        <Empty title="Nothing matches" action={<button className="link-btn small" onClick={() => { setQ(''); setTech(''); setYear(''); setProject(''); setOnlyMissing(false) }}>Clear filters</button>}>Try fewer words, or clear the filters.</Empty>
      ) : (
        groups.map((g) => (
          <section key={g.month} aria-label={g.month}>
            <h2 className="month">{g.month}</h2>
            <ul className="rows">
              {g.items.map((a) => {
                const ev = evidenceFor(ws, a).length
                const mt = metricsFor(ws, a).length
                return (
                  <li key={a.id}>
                    <Link to={`/app/accomplishments/${a.id}`} className="row-link" viewTransition>
                      <div>
                        <div className="row-title">{a.title}</div>
                        <div className="row-meta">
                          <span>{ws.projects.find((p) => p.id === a.projectId)?.name}</span>
                          <span>{fmtDate(a.date)}</span>
                          {ev > 0 && <span>{ev} evidence</span>}
                          {mt > 0 && <span>{mt} {mt === 1 ? 'measurement' : 'measurements'}</span>}
                        </div>
                      </div>
                      <Completeness parts={partsFor(ws, a)} onlyMissing />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
      {importing && <ImportNotes open onClose={() => setImporting(false)} />}
    </div>
  )
}
