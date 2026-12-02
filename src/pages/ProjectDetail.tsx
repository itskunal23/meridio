import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtDate, fmtNum, fmtPeriod, today, uid } from '../lib/format'
import { STATUS_LABEL } from '../lib/labels'
import { safeUrl } from '../lib/validate'
import type { Decision, Link as PLink, Limitation, Milestone, Project, ProjectStatus, RunRecord } from '../lib/types'
import { ConfirmDialog, Empty, MissingEvidence, Verify, useTitle } from '../components/ui'
import { FormDialog } from '../components/FormDialog'
import { Road, type RoadItem } from '../components/Road'
import { EvidenceAdder, EvidenceList } from '../components/evidence'
import { MetricDialog, blankMetric, metricToDraft } from '../components/metric'
import { hasEvidence } from '../lib/select'
import { CaptureButton } from '../components/QuickCapture'
import type { Metric } from '../lib/types'

type Dlg =
  | { t: 'overview' }
  | { t: 'milestone'; item?: Milestone }
  | { t: 'decision'; item?: Decision }
  | { t: 'record'; item?: RunRecord }
  | { t: 'limit'; item?: Limitation }
  | { t: 'metric'; item?: Metric }
  | { t: 'delete-project' }
  | { t: 'delete'; label: string; run: () => void }

const parseLinks = (s: string): PLink[] =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [label, ...rest] = l.includes('|') ? l.split('|') : [l, l]
      const url = safeUrl(rest.join('|').trim() || label.trim())
      return { label: l.includes('|') ? label.trim() : url ?? l, url: url ?? '' }
    })

const linksText = (l: PLink[]) => l.map((x) => `${x.label} | ${x.url}`).join('\n')

function SectionHead({ id, title, onAdd, addLabel }: { id: string; title: string; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {onAdd && (
        <button className="btn sm" onClick={onAdd}>
          <Plus aria-hidden /> {addLabel ?? 'Add'}
        </button>
      )}
    </div>
  )
}

function RowActions({ label, onEdit, onDelete }: { label: string; onEdit?: () => void; onDelete: () => void }) {
  return (
    <span style={{ display: 'inline-flex', flex: 'none' }}>
      {onEdit && (
        <button className="btn ghost sm icon-btn" onClick={onEdit} aria-label={`Edit ${label}`}>
          <Pencil size={14} aria-hidden />
        </button>
      )}
      <button className="btn ghost sm icon-btn" onClick={onDelete} aria-label={`Delete ${label}`}>
        <Trash2 size={14} aria-hidden />
      </button>
    </span>
  )
}

export default function ProjectDetail() {
  const { id = '' } = useParams()
  const { ws, saveProject, deleteProject, saveEvidence, deleteEvidence, saveMetric, deleteMetric } = useStore()
  const nav = useNavigate()
  const p = ws.projects.find((x) => x.id === id)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [params] = useSearchParams()
  useTitle(p?.name ?? 'Project')
  if (!p) return <Navigate to="/app/projects" replace />

  const accs = ws.accomplishments.filter((a) => a.projectId === p.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const metrics = ws.metrics.filter((m) => m.projectId === p.id)
  const attachments = ws.evidence.filter((e) => e.projectId === p.id && !e.accomplishmentId)
  const update = (patch: Partial<Project>) => saveProject({ ...p, ...patch, updatedAt: new Date().toISOString() })
  const history: RoadItem[] = [
    ...p.milestones.map((m) => ({ id: m.id, kind: 'milestone' as const, title: m.title, date: m.date, note: m.note })),
    ...accs.map((a) => ({ id: a.id, kind: 'accomplishment' as const, title: a.title, date: a.date, note: a.result, to: `/app/accomplishments/${a.id}` })),
  ]
  const close = () => setDlg(null)
  const ask = (label: string, run: () => void) => setDlg({ t: 'delete', label, run })

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="small muted" style={{ marginBottom: 6 }}>
            <Link to="/app/projects">Projects</Link>
          </p>
          <h1>{p.name}</h1>
          <div className="row-meta" style={{ marginTop: 8 }}>
            <span>{STATUS_LABEL[p.status]}</span>
            <span>{p.public ? 'Public on your portfolio' : 'Private'}</span>
            <Link to="/app/portfolio">Visibility settings</Link>
          </div>
        </div>
        <div className="actions">
          <CaptureButton projectId={p.id} />
          <button className="btn" onClick={() => setDlg({ t: 'overview' })}>
            <Pencil aria-hidden /> Edit
          </button>
        </div>
      </div>

      <section aria-labelledby="h-over">
        <h2 id="h-over" className="sr-only">
          Overview
        </h2>
        <dl className="kv">
          <dt>Description</dt>
          <dd>{p.description || <span className="muted">Not written yet</span>}</dd>
          <dt>Problem</dt>
          <dd>{p.problem || <span className="muted">Not written yet</span>}</dd>
          <dt>Target users</dt>
          <dd>{p.users || <span className="muted">Not written yet</span>}</dd>
          <dt>Stack</dt>
          <dd>
            {p.stack.length ? (
              <div className="stack">
                {p.stack.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            ) : (
              <span className="muted">Not listed</span>
            )}
          </dd>
          <dt>Links</dt>
          <dd>
            {p.links.length ? (
              <ul>
                {p.links.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer">
                      {l.label || l.url}
                      <ExternalLink size={12} aria-hidden style={{ marginLeft: 4 }} />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="muted">None</span>
            )}
          </dd>
        </dl>
      </section>

      <section className="section" aria-labelledby="h-ms">
        <SectionHead id="h-ms" title="History" onAdd={() => setDlg({ t: 'milestone' })} addLabel="Add milestone" />
        {history.length === 0 ? (
          <p className="muted small">Milestones mark the points where the project changed: first working version, a launch, a rewrite. Accomplishments you capture appear here too.</p>
        ) : (
          <Road
            items={history}
            freshId={params.get('added')}
            onEdit={(mid) => setDlg({ t: 'milestone', item: p.milestones.find((x) => x.id === mid) })}
            onDelete={(mid) => {
              const m = p.milestones.find((x) => x.id === mid)!
              ask(`milestone "${m.title}"`, () => update({ milestones: p.milestones.filter((x) => x.id !== mid) }))
            }}
          />
        )}
      </section>

      <section className="section" aria-labelledby="h-acc">
        <SectionHead id="h-acc" title="Accomplishments" />
        {accs.length === 0 ? (
          <Empty title="Nothing captured yet" action={<Link className="btn" to={`/app/capture?project=${p.id}`}>Capture the first one</Link>}>
            Record what you fixed, built, or improved.
          </Empty>
        ) : (
          <ul className="rows">
            {accs.map((a) => (
              <li key={a.id}>
                <Link to={`/app/accomplishments/${a.id}`} className="row-link">
                  <div>
                    <div className="row-title">{a.title}</div>
                    <div className="row-meta">
                      <span>{fmtDate(a.date)}</span>
                    </div>
                  </div>
                  {!hasEvidence(ws, a) && <MissingEvidence />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="h-dec">
        <SectionHead id="h-dec" title="Decisions and trade-offs" onAdd={() => setDlg({ t: 'decision' })} />
        {p.decisions.length === 0 ? (
          <p className="muted small">Record a choice you made, why, and what it cost you.</p>
        ) : (
          <ul className="rows">
            {p.decisions.map((d) => (
              <li key={d.id} style={{ padding: '14px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div className="row-title">{d.title}</div>
                  <RowActions label={d.title} onEdit={() => setDlg({ t: 'decision', item: d })} onDelete={() => ask(`decision "${d.title}"`, () => update({ decisions: p.decisions.filter((x) => x.id !== d.id) }))} />
                </div>
                <dl className="kv" style={{ marginTop: 8, gridTemplateColumns: '110px minmax(0,1fr)', gap: 6 }}>
                  <dt>Chose</dt>
                  <dd>{d.choice}</dd>
                  <dt>Because</dt>
                  <dd>{d.why}</dd>
                  <dt>Cost</dt>
                  <dd>{d.tradeoff || 'Not recorded'}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="h-rec">
        <SectionHead id="h-rec" title="Testing and deployment records" onAdd={() => setDlg({ t: 'record' })} />
        {p.records.length === 0 ? (
          <p className="muted small">Log test runs and deploys with their outcome, including the ones that failed.</p>
        ) : (
          <ul className="rows">
            {[...p.records]
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .map((r) => (
                <li key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0' }}>
                  <div>
                    <div className="row-title">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noopener noreferrer">
                          {r.title}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        r.title
                      )}
                    </div>
                    <div className="row-meta">
                      <span>{r.kind === 'test' ? 'Test' : 'Deployment'}</span>
                      <span>{fmtDate(r.date)}</span>
                      <span>{r.result}</span>
                    </div>
                  </div>
                  <RowActions label={r.title} onEdit={() => setDlg({ t: 'record', item: r })} onDelete={() => ask(`record "${r.title}"`, () => update({ records: p.records.filter((x) => x.id !== r.id) }))} />
                </li>
              ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="h-met">
        <SectionHead id="h-met" title="Measured outcomes" onAdd={() => setDlg({ t: 'metric' })} addLabel="Add measurement" />
        {metrics.length === 0 ? (
          <p className="muted small">No measurements yet. Only add numbers you can explain.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Measurement</th>
                  <th>Value</th>
                  <th>Period</th>
                  <th>Confidence</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td className="num">
                      {m.baseline !== undefined && <span className="muted">{fmtNum(m.baseline)} → </span>}
                      {fmtNum(m.value)} {m.unit}
                    </td>
                    <td>{fmtPeriod(m.periodStart, m.periodEnd)}</td>
                    <td>
                      <Verify level={m.verification} short />
                    </td>
                    <td>
                      <RowActions label={m.name} onEdit={() => setDlg({ t: 'metric', item: m })} onDelete={() => ask(`measurement "${m.name}"`, () => deleteMetric(m.id))} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="h-lim">
        <SectionHead id="h-lim" title="Known limitations and technical debt" onAdd={() => setDlg({ t: 'limit' })} />
        {p.limitations.length === 0 ? (
          <p className="muted small">Listing what does not work yet makes the rest of the record more believable.</p>
        ) : (
          <ul className="rows">
            {p.limitations.map((l) => (
              <li key={l.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0' }}>
                <div>
                  <span className="muted small">{l.kind === 'debt' ? 'Technical debt. ' : 'Limitation. '}</span>
                  {l.text}
                </div>
                <RowActions label={l.text} onEdit={() => setDlg({ t: 'limit', item: l })} onDelete={() => ask('this item', () => update({ limitations: p.limitations.filter((x) => x.id !== l.id) }))} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="h-att">
        <SectionHead id="h-att" title="Project attachments" />
        <p className="muted small">Screenshots and links that belong to the project as a whole. Evidence for a single accomplishment is attached on that entry.</p>
        <EvidenceList items={attachments} onRemove={(eid) => deleteEvidence(eid)} onTogglePublic={(eid, v) => saveEvidence({ ...attachments.find((e) => e.id === eid)!, public: v })} />
        <EvidenceAdder onAdd={(e) => saveEvidence({ ...e, projectId: p.id, createdAt: new Date().toISOString() })} />
      </section>

      <section className="section" aria-labelledby="h-danger">
        <h2 id="h-danger" className="sr-only">
          Delete project
        </h2>
        <button className="btn danger" onClick={() => setDlg({ t: 'delete-project' })}>
          <Trash2 aria-hidden /> Delete project
        </button>
      </section>

      {dlg?.t === 'overview' && (
        <FormDialog
          key="ov"
          open
          onClose={close}
          title="Edit project"
          initial={{ name: p.name, description: p.description, problem: p.problem, users: p.users, status: p.status, stack: p.stack.join(', '), links: linksText(p.links) }}
          fields={[
            { key: 'name', label: 'Name', required: true },
            { key: 'description', label: 'Description' },
            { key: 'problem', label: 'Problem being solved', type: 'textarea' },
            { key: 'users', label: 'Target users' },
            { key: 'status', label: 'Status', type: 'select', options: (Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] })) },
            { key: 'stack', label: 'Stack', hint: 'Separate with commas.' },
            {
              key: 'links',
              label: 'Links',
              type: 'textarea',
              hint: 'One per line, as: Label | https://example.com',
              validate: (v) => (parseLinks(v).some((l) => !l.url) ? 'Every link must be a valid http or https address.' : null),
            },
          ]}
          onSubmit={(v) =>
            update({
              name: v.name,
              description: v.description,
              problem: v.problem,
              users: v.users,
              status: v.status as ProjectStatus,
              stack: v.stack.split(',').map((s) => s.trim()).filter(Boolean),
              links: parseLinks(v.links),
            })
          }
        />
      )}

      {dlg?.t === 'milestone' && (
        <FormDialog
          key={dlg.item?.id ?? 'ms-new'}
          open
          onClose={close}
          title={dlg.item ? 'Edit milestone' : 'Add milestone'}
          initial={{ title: dlg.item?.title ?? '', date: dlg.item?.date ?? today(), note: dlg.item?.note ?? '' }}
          fields={[
            { key: 'title', label: 'Milestone', required: true },
            { key: 'date', label: 'Date', type: 'date', required: true },
            { key: 'note', label: 'Note', type: 'textarea' },
          ]}
          onSubmit={(v) => {
            const m: Milestone = { id: dlg.item?.id ?? uid(), title: v.title, date: v.date, note: v.note }
            update({ milestones: dlg.item ? p.milestones.map((x) => (x.id === m.id ? m : x)) : [...p.milestones, m] })
          }}
        />
      )}

      {dlg?.t === 'decision' && (
        <FormDialog
          key={dlg.item?.id ?? 'd-new'}
          open
          onClose={close}
          title={dlg.item ? 'Edit decision' : 'Add decision'}
          initial={{ title: dlg.item?.title ?? '', choice: dlg.item?.choice ?? '', why: dlg.item?.why ?? '', tradeoff: dlg.item?.tradeoff ?? '', date: dlg.item?.date ?? today() }}
          fields={[
            { key: 'title', label: 'Decision', required: true, placeholder: 'Where to store recipes' },
            { key: 'choice', label: 'What you chose', type: 'textarea', required: true },
            { key: 'why', label: 'Why', type: 'textarea', required: true },
            { key: 'tradeoff', label: 'What it costs you', type: 'textarea' },
            { key: 'date', label: 'Date', type: 'date' },
          ]}
          onSubmit={(v) => {
            const d: Decision = { id: dlg.item?.id ?? uid(), title: v.title, choice: v.choice, why: v.why, tradeoff: v.tradeoff, date: v.date || today(), public: dlg.item?.public ?? false }
            update({ decisions: dlg.item ? p.decisions.map((x) => (x.id === d.id ? d : x)) : [d, ...p.decisions] })
          }}
        />
      )}

      {dlg?.t === 'record' && (
        <FormDialog
          key={dlg.item?.id ?? 'r-new'}
          open
          onClose={close}
          title={dlg.item ? 'Edit record' : 'Add record'}
          initial={{ kind: dlg.item?.kind ?? 'test', title: dlg.item?.title ?? '', result: dlg.item?.result ?? '', date: dlg.item?.date ?? today(), url: dlg.item?.url ?? '' }}
          fields={[
            { key: 'kind', label: 'Type', type: 'select', options: [{ value: 'test', label: 'Test run' }, { value: 'deployment', label: 'Deployment' }] },
            { key: 'title', label: 'Title', required: true },
            { key: 'result', label: 'Result', required: true, placeholder: '42 passing, 1 failing' },
            { key: 'date', label: 'Date', type: 'date', required: true },
            { key: 'url', label: 'Link (optional)', validate: (v) => (safeUrl(v) ? null : 'Enter a valid http or https link.') },
          ]}
          onSubmit={(v) => {
            const r: RunRecord = { id: dlg.item?.id ?? uid(), kind: v.kind as RunRecord['kind'], title: v.title, result: v.result, date: v.date, url: safeUrl(v.url) ?? undefined, public: dlg.item?.public ?? false }
            update({ records: dlg.item ? p.records.map((x) => (x.id === r.id ? r : x)) : [r, ...p.records] })
          }}
        />
      )}

      {dlg?.t === 'limit' && (
        <FormDialog
          key={dlg.item?.id ?? 'l-new'}
          open
          onClose={close}
          title={dlg.item ? 'Edit item' : 'Add limitation or debt'}
          initial={{ kind: dlg.item?.kind ?? 'limitation', text: dlg.item?.text ?? '' }}
          fields={[
            { key: 'kind', label: 'Kind', type: 'select', options: [{ value: 'limitation', label: 'Known limitation' }, { value: 'debt', label: 'Technical debt' }] },
            { key: 'text', label: 'Description', type: 'textarea', required: true },
          ]}
          onSubmit={(v) => {
            const l: Limitation = { id: dlg.item?.id ?? uid(), kind: v.kind as Limitation['kind'], text: v.text, public: dlg.item?.public ?? false }
            update({ limitations: dlg.item ? p.limitations.map((x) => (x.id === l.id ? l : x)) : [...p.limitations, l] })
          }}
        />
      )}

      {dlg?.t === 'metric' && (
        <MetricDialog
          key={dlg.item?.id ?? 'm-new'}
          open
          onClose={close}
          initial={dlg.item ? metricToDraft(dlg.item) : blankMetric()}
          existing={dlg.item}
          projectId={p.id}
          accomplishments={accs}
          onSave={saveMetric}
        />
      )}

      <ConfirmDialog
        open={dlg?.t === 'delete-project'}
        title="Delete this project?"
        body={`This removes ${p.name} along with its ${accs.length} accomplishments, evidence, and measurements from this browser. It cannot be undone. Export your data from Settings first if you are unsure.`}
        confirm="Delete project"
        onClose={close}
        onConfirm={() => {
          deleteProject(p.id)
          nav('/app/projects')
        }}
      />
      <ConfirmDialog
        open={dlg?.t === 'delete'}
        title="Delete this item?"
        body={dlg?.t === 'delete' ? `Delete ${dlg.label}? This cannot be undone.` : ''}
        confirm="Delete"
        onClose={close}
        onConfirm={() => dlg?.t === 'delete' && dlg.run()}
      />
    </div>
  )
}
