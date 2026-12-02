import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CircleAlert, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtDate, fmtNum, fmtPeriod } from '../lib/format'
import { evidenceFor, genInputFor, metricsFor, partsFor } from '../lib/select'
import { buildCardSvg, generate, primaryMetric } from '../lib/generate'
import { Completeness, ConfirmDialog, CopyButton, Tabs, Verify, useTitle, useToast } from '../components/ui'
import { FormDialog } from '../components/FormDialog'
import { EvidenceAdder, EvidenceList } from '../components/evidence'
import { MetricDialog, blankMetric, metricToDraft } from '../components/metric'
import { ClaimStack } from '../components/ClaimStack'
import type { Metric } from '../lib/types'

type TabId = 'record' | 'share'
type OutId = 'linkedin' | 'resume' | 'interview' | 'portfolio' | 'summary' | 'card'

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function AccomplishmentDetail() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const { ws, saveAccomplishment, deleteAccomplishment, saveEvidence, deleteEvidence, saveMetric, deleteMetric } = useStore()
  const a = ws.accomplishments.find((x) => x.id === id)
  const project = ws.projects.find((p) => p.id === a?.projectId)
  const [tab, setTabState] = useState<TabId>(params.get('tab') === 'share' ? 'share' : 'record')
  const [edit, setEdit] = useState(false)
  const [metric, setMetric] = useState<{ item?: Metric } | null>(null)
  const [del, setDel] = useState(false)
  const [labels, setLabels] = useState(true)
  const [outTab, setOutTab] = useState<OutId>('linkedin')
  useTitle(a?.title ?? 'Accomplishment')

  const input = useMemo(() => (a && project ? genInputFor(ws, a, project) : null), [ws, a, project])
  const out = useMemo(() => (input ? generate(input, { labels }) : null), [input, labels])
  if (!a || !project || !input || !out) return <Navigate to="/app/accomplishments" replace />

  const evidence = evidenceFor(ws, a)
  const metrics = metricsFor(ws, a)
  const setTab = (t: TabId) => {
    setTabState(t)
    setParams(t === 'share' ? { tab: 'share' } : {}, { replace: true })
  }
  const top = primaryMetric(input.metrics)
  const cardSvg = buildCardSvg({ projectName: project.name, title: a.title, result: a.result || a.action, metric: top, evidenceCount: evidence.length })
  const cardUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg)}`

  const downloadPng = () => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 2400
      c.height = 1260
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, 2400, 1260)
      c.toBlob((b) => (b ? downloadBlob(b, 'impact-card.png') : toast('Could not create the image.', 'error')), 'image/png')
    }
    img.onerror = () => toast('Could not create the image.', 'error')
    img.src = cardUrl
  }


  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="small muted" style={{ marginBottom: 6 }}>
            <Link to="/app/accomplishments">Accomplishments</Link> / <Link to={`/app/projects/${project.id}`}>{project.name}</Link>
          </p>
          <h1>{a.title}</h1>
          <div className="row-meta" style={{ marginTop: 8 }}>
            <span>{fmtDate(a.date)}</span>
            <span>{evidence.length} evidence</span>
          </div>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => setEdit(true)}>
            <Pencil aria-hidden /> Edit
          </button>
        </div>
      </div>

      <div className="detail-parts">
        <Completeness parts={partsFor(ws, a)} />
      </div>

      <Tabs
        label="Accomplishment views"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'record', label: 'Record' },
          { id: 'share', label: 'Turn into an update' },
        ]}
      />

      {tab === 'record' && (
        <div role="tabpanel" id="panel-record" aria-labelledby="tab-record" style={{ paddingTop: 28 }}>
          <ClaimStack a={a} evidence={evidence} metrics={metrics} />

          <section className="section" aria-labelledby="h-ev">
            <div className="section-head">
              <h2 id="h-ev">Evidence</h2>
            </div>
            {evidence.length === 0 && <p className="muted small">Nothing attached yet. A link to a pull request, deploy, test run, or dashboard is enough to start.</p>}
            <EvidenceList
              items={evidence}
              onRemove={(eid) => deleteEvidence(eid)}
              onTogglePublic={(eid, v) => saveEvidence({ ...evidence.find((e) => e.id === eid)!, public: v })}
            />
            <EvidenceAdder onAdd={(e) => saveEvidence({ ...e, projectId: project.id, accomplishmentId: a.id, createdAt: new Date().toISOString() })} />
          </section>

          <section className="section" aria-labelledby="h-m">
            <div className="section-head">
              <h2 id="h-m">Measurements</h2>
              <button className="btn sm" onClick={() => setMetric({})}>
                <Plus aria-hidden /> Add measurement
              </button>
            </div>
            {metrics.length === 0 ? (
              <p className="muted small">No numbers recorded. Leave this empty if you do not have one you can explain.</p>
            ) : (
              <ul className="rows">
                {metrics.map((m) => (
                  <li key={m.id} style={{ padding: '14px 0', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <div className="big-num">
                        {m.baseline !== undefined && <span className="muted">{fmtNum(m.baseline)} → </span>}
                        {fmtNum(m.value)} <span style={{ fontSize: 'var(--t-base)', fontWeight: 500 }}>{m.unit}</span>
                      </div>
                      <div>{m.name}</div>
                      <div className="row-meta">
                        <Verify level={m.verification} />
                        <span>{fmtPeriod(m.periodStart, m.periodEnd)}</span>
                        {m.method && <span>Method: {m.method}</span>}
                        {m.source && <span>Source: {m.sourceUrl ? <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer">{m.source}<span className="sr-only"> (opens in a new tab)</span></a> : m.source}</span>}
                      </div>
                    </div>
                    <span style={{ display: 'inline-flex', flex: 'none' }}>
                      <button className="btn ghost sm icon-btn" aria-label={`Edit ${m.name}`} onClick={() => setMetric({ item: m })}>
                        <Pencil size={14} aria-hidden />
                      </button>
                      <button className="btn ghost sm icon-btn" aria-label={`Delete ${m.name}`} onClick={() => deleteMetric(m.id)}>
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section">
            <button className="btn danger" onClick={() => setDel(true)}>
              <Trash2 aria-hidden /> Delete accomplishment
            </button>
          </section>
        </div>
      )}

      {tab === 'share' && (
        <div role="tabpanel" id="panel-share" aria-labelledby="tab-share" className="gen">
          <p className="muted small">
            Written from the fields you recorded using plain templates. Nothing is invented, and no AI service is used. Copy the text, then edit it in your own voice.
          </p>
          {out.gaps.length > 0 && (
            <ul className="gaps" aria-label="What is missing">
              {out.gaps.map((g) => (
                <li key={g}>
                  <CircleAlert aria-hidden />
                  {g}
                </li>
              ))}
            </ul>
          )}
          <label className="check">
            <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
            <span>Say how each number was backed up, such as “self-reported” or “measured with Sentry”</span>
          </label>

          <div className="workspace">
            <Tabs<OutId>
              label="Output format"
              value={outTab}
              onChange={setOutTab}
              tabs={[
                { id: 'linkedin', label: 'LinkedIn' },
                { id: 'resume', label: 'Resume' },
                { id: 'interview', label: 'Interview' },
                { id: 'portfolio', label: 'Portfolio' },
                { id: 'summary', label: 'Summary' },
                { id: 'card', label: 'Impact card' },
              ]}
            />
            <div role="tabpanel" id={`panel-${outTab}`} aria-labelledby={`tab-${outTab}`} className="stage" key={outTab}>
              {outTab === 'linkedin' && (
                <>
                  <div className="gen-box">{out.linkedin}</div>
                  <div className="gen-bar">
                    <span className="hint">{out.linkedin.length} characters</span>
                    <CopyButton text={out.linkedin} label="Copy update" />
                  </div>
                </>
              )}
              {outTab === 'resume' &&
                (out.resume.length === 0 ? (
                  <p className="muted small">Describe what you did to get resume bullets.</p>
                ) : (
                  <ul style={{ display: 'grid', gap: 10 }}>
                    {out.resume.map((b) => (
                      <li key={b} className="gen-bar" style={{ alignItems: 'flex-start' }}>
                        <div className="gen-box" style={{ flex: 1, minWidth: 220 }}>{b}</div>
                        <CopyButton text={b} />
                      </li>
                    ))}
                  </ul>
                ))}
              {outTab === 'interview' && (
                <>
                  <dl className="kv" style={{ gridTemplateColumns: '170px minmax(0,1fr)' }}>
                    {out.interview.map((i, n) => (
                      <div key={n} style={{ display: 'contents' }}>
                        <dt>{i.label}</dt>
                        <dd>{i.text}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="gen-bar" style={{ justifyContent: 'flex-end' }}>
                    <CopyButton text={out.interview.map((i) => `${i.label}: ${i.text}`).join('\n')} />
                  </div>
                </>
              )}
              {outTab === 'portfolio' && (
                <>
                  <div className="gen-box">{out.portfolio}</div>
                  <div className="gen-bar" style={{ justifyContent: 'flex-end' }}>
                    <CopyButton text={out.portfolio} />
                  </div>
                </>
              )}
              {outTab === 'summary' && (
                <>
                  <div className="gen-box">{out.summary}</div>
                  <div className="gen-bar" style={{ justifyContent: 'flex-end' }}>
                    <CopyButton text={out.summary} />
                  </div>
                </>
              )}
              {outTab === 'card' && (
                <>
                  <img className="card-preview" src={cardUrl} alt={`Impact card: ${a.title}`} />
                  <div className="gen-bar" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn sm" onClick={downloadPng}>
                      <Download aria-hidden /> PNG
                    </button>
                    <button className="btn sm" onClick={() => downloadBlob(new Blob([cardSvg], { type: 'image/svg+xml' }), 'impact-card.svg')}>
                      <Download aria-hidden /> SVG
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {edit && (
        <FormDialog
          key="edit-acc"
          open
          onClose={() => setEdit(false)}
          title="Edit accomplishment"
          initial={{ title: a.title, date: a.date, problem: a.problem, action: a.action, why: a.why, result: a.result, how: a.how, lessons: a.lessons }}
          fields={[
            { key: 'title', label: 'Title', required: true },
            { key: 'date', label: 'Date', type: 'date', required: true },
            { key: 'problem', label: 'Problem', type: 'textarea' },
            { key: 'action', label: 'What I did', type: 'textarea', required: true },
            { key: 'why', label: 'Why this approach', type: 'textarea' },
            { key: 'result', label: 'What changed', type: 'textarea' },
            { key: 'how', label: 'How I know', type: 'textarea' },
            { key: 'lessons', label: 'Lessons', type: 'textarea' },
          ]}
          onSubmit={(v) => saveAccomplishment({ ...a, ...v, updatedAt: new Date().toISOString() })}
        />
      )}
      {metric && (
        <MetricDialog
          key={metric.item?.id ?? 'new'}
          open
          onClose={() => setMetric(null)}
          initial={metric.item ? metricToDraft(metric.item) : blankMetric(a.id)}
          existing={metric.item}
          projectId={project.id}
          accomplishments={[]}
          onSave={(m) => saveMetric({ ...m, accomplishmentId: a.id })}
        />
      )}
      <ConfirmDialog
        open={del}
        title="Delete this accomplishment?"
        body="Its evidence is removed too. Measurements are kept on the project. This cannot be undone."
        confirm="Delete"
        onClose={() => setDel(false)}
        onConfirm={() => {
          deleteAccomplishment(a.id)
          nav('/app/accomplishments')
        }}
      />
    </div>
  )
}
