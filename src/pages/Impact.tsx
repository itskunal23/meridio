import { defaultBetter, describeChange } from '../lib/change'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtNum, fmtPeriod } from '../lib/format'
import { METRIC_GROUP, METRIC_GROUP_ORDER, METRIC_KIND, VERIFICATION_HELP, VERIFICATION_LABEL } from '../lib/labels'
import type { Metric, Verification } from '../lib/types'
import { ConfirmDialog, Empty, Verify, useTitle } from '../components/ui'
import { MetricDialog, blankMetric, metricToDraft } from '../components/metric'

export default function Impact() {
  useTitle('Impact')
  const { ws, saveMetric, deleteMetric } = useStore()
  const [params] = useSearchParams()
  const [project, setProject] = useState(params.get('project') ?? '')
  const [level, setLevel] = useState<'' | Verification>('')
  const [dlg, setDlg] = useState<{ item?: Metric; pid: string } | null>(null)
  const [del, setDel] = useState<Metric | null>(null)

  const list = ws.metrics.filter((m) => (!project || m.projectId === project) && (!level || m.verification === level))
  const groups = METRIC_GROUP_ORDER.map((g) => ({ name: g, items: list.filter((m) => METRIC_GROUP[m.kind] === g) })).filter((g) => g.items.length)
  const counts = (v: Verification) => ws.metrics.filter((m) => m.verification === v).length
  const defaultPid = project || ws.projects[0]?.id || ''

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Impact</h1>
          <p className="muted">Numbers you can explain. Each one records its period, method, and how much weight it can carry.</p>
        </div>
        <div className="actions">
          <button className="btn primary" disabled={!ws.projects.length} onClick={() => setDlg({ pid: defaultPid })}>
            <Plus aria-hidden /> Add measurement
          </button>
        </div>
      </div>

      {ws.projects.length === 0 ? (
        <Empty title="Add a project first">Measurements belong to a project.</Empty>
      ) : (
        <>
          <dl className="kv" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 24, marginBottom: 36 }}>
            {(Object.keys(VERIFICATION_LABEL) as Verification[]).map((v) => (
              <div key={v}>
                <dt>
                  <Verify level={v} />
                </dt>
                <dd className="big-num" style={{ marginTop: 4 }}>{counts(v)}</dd>
                <p className="hint" style={{ marginTop: 4 }}>{VERIFICATION_HELP[v]}</p>
              </div>
            ))}
          </dl>

          <p className="hint" style={{ marginBottom: 12 }}>Measurements are grouped by type. Numbers in different groups, such as users reached and bugs resolved, measure different things and should not be added up or compared.</p>
          <div className="filters">
            <label className="sr-only" htmlFor="im-project">Project</label>
            <select id="im-project" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">All projects</option>
              {ws.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="im-level">Confidence</label>
            <select id="im-level" value={level} onChange={(e) => setLevel(e.target.value as '' | Verification)}>
              <option value="">Any confidence</option>
              {(Object.keys(VERIFICATION_LABEL) as Verification[]).map((v) => (
                <option key={v} value={v}>{VERIFICATION_LABEL[v]}</option>
              ))}
            </select>
          </div>

          {list.length === 0 ? (
            <Empty title={ws.metrics.length ? 'Nothing matches these filters' : 'No measurements yet'}>
              {ws.metrics.length ? '' : 'Record users reached, time saved, bugs resolved, or any other outcome, along with how you know.'}
            </Empty>
          ) : (
            groups.map((g) => (
            <section key={g.name} className="section" aria-labelledby={`g-${g.name}`}>
            <h2 id={`g-${g.name}`} style={{ marginBottom: 8 }}>{g.name}</h2>
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">{g.name} measurements</caption>
                <thead>
                  <tr>
                    <th scope="col">Measurement</th>
                    <th scope="col">Value</th>
                    <th scope="col">Baseline</th>
                    <th scope="col">Change</th>
                    <th scope="col">Period</th>
                    <th scope="col">Method and source</th>
                    <th scope="col">Confidence</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {g.items.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div style={{ color: 'var(--ink)', fontWeight: 500 }}>{m.name}</div>
                        <div className="muted">{ws.projects.find((p) => p.id === m.projectId)?.name} · {METRIC_KIND[m.kind].label}</div>
                      </td>
                      <td className="num">{fmtNum(m.value)} {m.unit}</td>
                      <td className="num">{m.baseline === undefined ? <span className="muted">None</span> : `${fmtNum(m.baseline)} ${m.unit}`}</td>
                      <td>{m.baseline === undefined ? <span className="muted">Needs a baseline</span> : describeChange(m.baseline, m.value, m.unit, m.better ?? defaultBetter(m.kind, m.unit)).text}</td>
                      <td>{fmtPeriod(m.periodStart, m.periodEnd)}</td>
                      <td style={{ maxWidth: 280 }}>
                        {m.method || m.source ? (
                          <>
                            {m.method}
                            {m.source && (
                              <div className="muted">
                                {m.sourceUrl ? <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer">{m.source}<span className="sr-only"> (opens in a new tab)</span></a> : m.source}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="muted">Not recorded</span>
                        )}
                        {m.verification === 'verified' && m.verifiedBy && <div className="muted">Confirmed by {m.verifiedBy}</div>}
                      </td>
                      <td><Verify level={m.verification} short /></td>
                      <td>
                        <span style={{ display: 'inline-flex' }}>
                          <button className="btn ghost sm icon-btn" aria-label={`Edit ${m.name}`} onClick={() => setDlg({ item: m, pid: m.projectId })}>
                            <Pencil size={14} aria-hidden />
                          </button>
                          <button className="btn ghost sm icon-btn" aria-label={`Delete ${m.name}`} onClick={() => setDel(m)}>
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </section>
            ))
          )}
        </>
      )}

      {dlg && (
        <ProjectPickedMetric
          key={dlg.item?.id ?? 'new'}
          item={dlg.item}
          pid={dlg.pid}
          onClose={() => setDlg(null)}
          onSave={saveMetric}
        />
      )}
      <ConfirmDialog
        open={!!del}
        title="Delete this measurement?"
        body={del ? `${del.name}: ${del.value} ${del.unit}. This cannot be undone.` : ''}
        confirm="Delete"
        onClose={() => setDel(null)}
        onConfirm={() => del && deleteMetric(del.id)}
      />
    </div>
  )
}

function ProjectPickedMetric({ item, pid, onClose, onSave }: { item?: Metric; pid: string; onClose: () => void; onSave: (m: Metric) => void }) {
  const { ws } = useStore()
  const [projectId, setProjectId] = useState(pid)
  const accs = ws.accomplishments.filter((a) => a.projectId === projectId)
  return (
    <MetricDialog
      open
      onClose={onClose}
      initial={item ? metricToDraft(item) : blankMetric()}
      existing={item}
      projectId={projectId}
      accomplishments={accs}
      onSave={onSave}
      header={
        !item && ws.projects.length > 1 ? (
          <div className="field">
            <label htmlFor="im-pp">Project</label>
            <select id="im-pp" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {ws.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        ) : null
      }
    />
  )
}
