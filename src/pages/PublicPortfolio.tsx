import { Link, useParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { PublicView } from '../lib/publicView'
import { fmtDate, fmtNum, fmtPeriod } from '../lib/format'
import { STATUS_LABEL } from '../lib/labels'
import { Verify, useTitle } from '../components/ui'
import { Logo } from '../components/Logo'
import NotFound from './NotFound'

export default function PublicPortfolio() {
  const { handle = '' } = useParams()
  const [res, setRes] = useState<{ handle: string; view: PublicView | null } | null>(null)
  useEffect(() => {
    api<PublicView>(`/public/${encodeURIComponent(handle)}`).then(
      (view) => setRes({ handle, view }),
      () => setRes({ handle, view: null }),
    )
  }, [handle])
  const view = res?.handle === handle ? res.view : undefined
  useTitle(view ? `${view.profile.name}, portfolio` : 'Portfolio not found')
  if (view === undefined) return <div className="page" role="status" aria-label="Loading" />
  if (!view) return <NotFound reason="This portfolio is not published, or the address is wrong." />
  const { profile, projects } = view

  return (
    <div className="pub">
      <header className="pub-head">
        <h1>{profile.name}</h1>
        {profile.headline && <p className="pub-lede">{profile.headline}</p>}
        {profile.bio && <p style={{ marginTop: 12 }}>{profile.bio}</p>}
        {profile.links.length > 0 && (
          <ul className="pub-links">
            {profile.links.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label || l.url}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      <main id="main">
        {projects.length === 0 && <p className="muted">Nothing has been published yet.</p>}
        {projects.map(({ project: p, accomplishments, metrics, attachments }) => (
          <article key={p.id} className="pub-project" aria-labelledby={`pj-${p.id}`}>
            <h2 id={`pj-${p.id}`}>{p.name}</h2>
            <p className="muted small" style={{ marginTop: 4 }}>{STATUS_LABEL[p.status]}</p>
            {p.description && <p className="pub-lede" style={{ marginTop: 12 }}>{p.description}</p>}
            <dl className="kv" style={{ marginTop: 20 }}>
              {p.problem && (<><dt>Problem</dt><dd>{p.problem}</dd></>)}
              {p.users && (<><dt>Built for</dt><dd>{p.users}</dd></>)}
              {p.stack.length > 0 && (
                <>
                  <dt>Stack</dt>
                  <dd><div className="stack">{p.stack.map((s) => <span key={s}>{s}</span>)}</div></dd>
                </>
              )}
              {p.links.length > 0 && (
                <>
                  <dt>Links</dt>
                  <dd>
                    {p.links.map((l) => (
                      <div key={l.url}>
                        <a href={l.url} target="_blank" rel="noopener noreferrer">
                          {l.label || l.url}
                          <ExternalLink size={12} aria-hidden style={{ marginLeft: 4 }} />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      </div>
                    ))}
                  </dd>
                </>
              )}
            </dl>

            {accomplishments.length > 0 && (
              <section aria-label={`Accomplishments in ${p.name}`} style={{ marginTop: 36 }}>
                <h3 className="pub-h">Accomplishments</h3>
                {accomplishments.map(({ a, evidence, metrics: ms }) => (
                  <div key={a.id} className="pub-acc">
                    <h4>{a.title}</h4>
                    <div className="muted small">{fmtDate(a.date)}</div>
                    <dl className="kv" style={{ marginTop: 12 }}>
                      {a.problem && (<><dt>Problem</dt><dd>{a.problem}</dd></>)}
                      {a.action && (<><dt>What I did</dt><dd>{a.action}</dd></>)}
                      {a.why && (<><dt>Why</dt><dd>{a.why}</dd></>)}
                      {a.result && (<><dt>Outcome</dt><dd>{a.result}</dd></>)}
                      {a.how && (<><dt>How I know</dt><dd>{a.how}</dd></>)}
                      {a.lessons && (<><dt>Lessons</dt><dd>{a.lessons}</dd></>)}
                    </dl>
                    {ms.length > 0 && <Measurements list={ms} />}
                    {evidence.length > 0 && <EvidenceBlock list={evidence} />}
                  </div>
                ))}
              </section>
            )}

            {metrics.length > 0 && (
              <section style={{ marginTop: 36 }} aria-label="Project measurements">
                <h3 className="pub-h">Measured outcomes</h3>
                <Measurements list={metrics} />
              </section>
            )}

            {p.decisions.length > 0 && (
              <section style={{ marginTop: 36 }} aria-label="Decisions">
                <h3 className="pub-h">Technical decisions</h3>
                {p.decisions.map((d) => (
                  <div key={d.id} className="pub-acc">
                    <h4>{d.title}</h4>
                    <dl className="kv" style={{ marginTop: 8 }}>
                      <dt>Chose</dt><dd>{d.choice}</dd>
                      <dt>Because</dt><dd>{d.why}</dd>
                      {d.tradeoff && (<><dt>Trade-off</dt><dd>{d.tradeoff}</dd></>)}
                    </dl>
                  </div>
                ))}
              </section>
            )}

            {p.records.length > 0 && (
              <section style={{ marginTop: 36 }} aria-label="Records">
                <h3 className="pub-h">Testing and deployment</h3>
                <ul className="rows">
                  {p.records.map((r) => (
                    <li key={r.id} style={{ padding: '10px 0' }}>
                      <strong style={{ color: 'var(--ink)', fontWeight: 500 }}>{r.title}</strong>
                      <div className="muted small">{fmtDate(r.date)} · {r.result}</div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {p.limitations.length > 0 && (
              <section style={{ marginTop: 36 }} aria-label="Limitations">
                <h3 className="pub-h">Known limitations</h3>
                <ul className="rows">
                  {p.limitations.map((l) => (
                    <li key={l.id} style={{ padding: '10px 0' }}>{l.text}</li>
                  ))}
                </ul>
              </section>
            )}

            {attachments.length > 0 && (
              <section style={{ marginTop: 36 }} aria-label="Attachments">
                <h3 className="pub-h">Attachments</h3>
                <EvidenceBlock list={attachments} />
              </section>
            )}
          </article>
        ))}
      </main>

      <footer className="pub-foot">
        <Link to="/" className="brand"><Logo size={20} /> meridio</Link>
        <span className="muted small">Entries labeled self-reported are the author's own numbers.</span>
      </footer>
    </div>
  )
}

function Measurements({ list }: { list: import('../lib/types').Metric[] }) {
  return (
    <div className="table-wrap" style={{ marginTop: 14 }}>
      <table className="table">
        <caption className="sr-only">Measurements</caption>
        <thead>
          <tr><th scope="col">Measurement</th><th scope="col">Value</th><th scope="col">Period</th><th scope="col">Confidence</th></tr>
        </thead>
        <tbody>
          {list.map((m) => (
            <tr key={m.id}>
              <td>
                <div style={{ color: 'var(--ink)', fontWeight: 500 }}>{m.name}</div>
                {m.method && <div className="muted">{m.method}</div>}
                {m.verification === 'verified' && m.verifiedBy && <div className="muted">Confirmed by {m.verifiedBy}</div>}
              </td>
              <td className="num">
                {m.baseline !== undefined && <span className="muted">{fmtNum(m.baseline)} → </span>}
                {fmtNum(m.value)} {m.unit}
              </td>
              <td>{fmtPeriod(m.periodStart, m.periodEnd)}</td>
              <td><Verify level={m.verification} short /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EvidenceBlock({ list }: { list: import('../lib/types').Evidence[] }) {
  return (
    <div style={{ marginTop: 14 }}>
      <h5 className="small muted" style={{ fontWeight: 500, margin: '0 0 6px' }}>Evidence</h5>
      <ul className="pub-ev">
        {list.map((e) => (
          <li key={e.id}>
            {e.dataUrl && <img src={e.dataUrl} alt={e.title} loading="lazy" />}
            <div>
              {e.url ? (
                <a href={e.url} target="_blank" rel="noopener noreferrer">{e.title}<span className="sr-only"> (opens in a new tab)</span></a>
              ) : (
                e.title
              )}
              {e.note && <div className="muted small">{e.note}</div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
