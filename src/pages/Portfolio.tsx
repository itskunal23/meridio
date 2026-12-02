import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useStore } from '../lib/store'
import { Empty, Switch, useTitle } from '../components/ui'

export default function Portfolio() {
  useTitle('Portfolio')
  const { ws, saveProject, saveAccomplishment, saveEvidence, saveMetric, setProfile } = useStore()
  const { profile } = ws
  const ready = !!profile.name.trim() && !!profile.handle.trim()
  const publicCount = ws.projects.filter((p) => p.public).length

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Portfolio</h1>
          <p className="muted">Nothing is public until you switch it on here. Each project, entry, and piece of evidence is controlled separately.</p>
        </div>
        <div className="actions">
          {profile.published && ready && (
            <Link className="btn" to={`/p/${profile.handle}`} target="_blank">
              View public page <ExternalLink aria-hidden />
            </Link>
          )}
        </div>
      </div>

      <div className="banner">
        <span>
          Without a server, the public page only works in this browser. It shows you exactly what a visitor would see, but others cannot open it yet.
        </span>
      </div>

      <section aria-labelledby="h-pub">
        <h2 id="h-pub" className="sr-only">Publishing</h2>
        {!ready ? (
          <p>
            Add your name and a handle in <Link to="/app/settings">Settings</Link> before publishing.
          </p>
        ) : (
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <Switch checked={profile.published} onChange={(v) => setProfile({ ...profile, published: v })} label={profile.published ? 'Portfolio is published' : 'Portfolio is not published'} />
            <span className="muted small">{publicCount} {publicCount === 1 ? 'project is' : 'projects are'} public. Address: /p/{profile.handle}</span>
          </div>
        )}
      </section>

      {ws.projects.length === 0 && (
        <Empty title="No projects to publish">Create a project first.</Empty>
      )}

      {ws.projects.map((p) => {
        const accs = ws.accomplishments.filter((a) => a.projectId === p.id)
        const metrics = ws.metrics.filter((m) => m.projectId === p.id)
        const evidence = ws.evidence.filter((e) => e.projectId === p.id)
        const dis = !p.public
        return (
          <section key={p.id} className="section" aria-labelledby={`pp-${p.id}`}>
            <div className="section-head">
              <h2 id={`pp-${p.id}`}>{p.name}</h2>
              <Switch checked={p.public} onChange={(v) => saveProject({ ...p, public: v })} label={p.public ? 'Project is public' : 'Project is private'} />
            </div>
            <p className="hint">Making a project public shares its name, description, problem, users, stack, links, and milestones. Items below stay private until switched on.</p>
            {dis && <p className="small" style={{ marginTop: 10 }}>Turn the project on to choose which of its items become public.</p>}
            <fieldset disabled={dis} style={{ border: 0, padding: 0, margin: '12px 0 0', opacity: dis ? 0.55 : 1 }}>
              <legend className="sr-only">Visibility of items in {p.name}</legend>
              {accs.length + p.decisions.length + p.records.length + p.limitations.length + metrics.length + evidence.length === 0 && (
                <p className="muted small">Nothing to publish in this project yet.</p>
              )}
              {accs.length > 0 && <Group title="Accomplishments (publishing shares the full write-up, including lessons)">
                {accs.map((a) => (
                  <Switch key={a.id} checked={a.public} onChange={(v) => saveAccomplishment({ ...a, public: v })} label={a.title} />
                ))}
              </Group>}
              {p.decisions.length > 0 && <Group title="Decisions">
                {p.decisions.map((d) => (
                  <Switch key={d.id} checked={d.public} onChange={(v) => saveProject({ ...p, decisions: p.decisions.map((x) => (x.id === d.id ? { ...x, public: v } : x)) })} label={d.title} />
                ))}
              </Group>}
              {p.records.length > 0 && <Group title="Testing and deployment records">
                {p.records.map((r) => (
                  <Switch key={r.id} checked={r.public} onChange={(v) => saveProject({ ...p, records: p.records.map((x) => (x.id === r.id ? { ...x, public: v } : x)) })} label={`${r.title}: ${r.result}`} />
                ))}
              </Group>}
              {p.limitations.length > 0 && <Group title="Limitations and debt">
                {p.limitations.map((l) => (
                  <Switch key={l.id} checked={l.public} onChange={(v) => saveProject({ ...p, limitations: p.limitations.map((x) => (x.id === l.id ? { ...x, public: v } : x)) })} label={l.text} />
                ))}
              </Group>}
              {metrics.length > 0 && <Group title="Measurements (confidence level is always shown)">
                {metrics.map((m) => (
                  <Switch key={m.id} checked={m.public} onChange={(v) => saveMetric({ ...m, public: v })} label={`${m.name}: ${m.value} ${m.unit}`} />
                ))}
              </Group>}
              {evidence.length > 0 && <Group title="Evidence">
                {evidence.map((e) => (
                  <Switch key={e.id} checked={e.public} onChange={(v) => saveEvidence({ ...e, public: v })} label={e.title} />
                ))}
              </Group>}
            </fieldset>
          </section>
        )
      })}
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 18 }}>
      <h3 style={{ fontSize: 'var(--t-sm)', color: 'var(--ink-3)', fontWeight: 500, marginBottom: 6 }}>{title}</h3>
      <div style={{ display: 'grid', gap: 2, borderTop: '1px solid var(--line-soft)', paddingTop: 8 }}>{children}</div>
    </div>
  )
}
