import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight } from 'lucide-react'
import { blankProject, useStore } from '../lib/store'
import { today, uid } from '../lib/format'
import type { Accomplishment } from '../lib/types'
import { EvidenceAdder, EvidenceList, type EvidenceDraft } from '../components/evidence'
import { MetricFields, blankMetric, draftToMetric, type MetricDraft } from '../components/metric'
import { Completeness, FieldError, useTitle } from '../components/ui'
import { parts } from '../lib/select'
import { clearDraft, loadDraft, saveDraft } from '../lib/draft'

export default function Capture() {
  useTitle('Capture accomplishment')
  const { ws, saveProject, saveAccomplishment, saveEvidence, saveMetric } = useStore()
  const [params] = useSearchParams()
  const lastProject = [...ws.accomplishments].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]?.projectId
  const draft0 = useMemo(() => loadDraft(), [])
  const initialProject = params.get('project') ?? (ws.projects.some((p) => p.id === draft0.projectId) ? draft0.projectId : undefined) ?? lastProject ?? ws.projects[0]?.id ?? ''

  const [projectId, setProjectId] = useState(initialProject)
  const [newProject, setNewProject] = useState('')
  const [title, setTitle] = useState(draft0.title)
  const [date, setDate] = useState(today())
  const [problem, setProblem] = useState(draft0.problem)
  const [action, setAction] = useState(draft0.action)
  const [result, setResult] = useState(draft0.result)
  const [how, setHow] = useState(draft0.how)
  const [why, setWhy] = useState(draft0.why)
  const [lessons, setLessons] = useState(draft0.lessons)
  const [evidence, setEvidence] = useState<EvidenceDraft[]>([])
  const [withMetric, setWithMetric] = useState(false)
  const [metric, setMetric] = useState<MetricDraft>(() => blankMetric())
  const [metricErrors, setMetricErrors] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<{ a: Accomplishment; evidence: number; metric: boolean } | null>(null)

  const needsProject = ws.projects.length === 0
  const restored = !!(draft0.title || draft0.action || draft0.problem || draft0.result)

  const dirty = useMemo(() => !!(title || action || result || problem || evidence.length), [title, action, result, problem, evidence])

  useEffect(() => {
    if (saved) return
    saveDraft({ projectId, title, problem, action, why, result, how, lessons })
  }, [saved, projectId, title, problem, action, why, result, how, lessons])

  const submit = () => {
    const errs: Record<string, string> = {}
    if (!title.trim()) errs.title = 'Give it a short title.'
    if (!action.trim()) errs.action = 'Describe what you did.'
    if (needsProject && !newProject.trim()) errs.project = 'Name the project this belongs to.'
    if (!needsProject && !ws.projects.some((p) => p.id === projectId)) errs.project = 'Choose a project.'
    setErrors(errs)

    let metricResult: ReturnType<typeof draftToMetric> | null = null
    if (withMetric) {
      metricResult = draftToMetric(metric, projectId || 'pending')
      setMetricErrors(metricResult.errors ?? {})
    }
    if (Object.keys(errs).length || metricResult?.errors) return

    let pid = projectId
    if (needsProject) {
      pid = uid()
      const now = new Date().toISOString()
      saveProject({ ...blankProject(pid, now), name: newProject.trim() })
    }
    const now = new Date().toISOString()
    const a: Accomplishment = {
      id: uid(),
      projectId: pid,
      title: title.trim(),
      date,
      problem: problem.trim(),
      action: action.trim(),
      why: why.trim(),
      result: result.trim(),
      how: how.trim(),
      lessons: lessons.trim(),
      public: false,
      createdAt: now,
      updatedAt: now,
    }
    saveAccomplishment(a)
    evidence.forEach((e) => saveEvidence({ ...e, projectId: pid, accomplishmentId: a.id, createdAt: now }))
    if (metricResult?.metric) saveMetric({ ...metricResult.metric, projectId: pid, accomplishmentId: a.id })
    clearDraft()
    setSaved({ a, evidence: evidence.length, metric: !!metricResult?.metric })
  }

  if (saved) {
    return (
      <div className="page">
        <div className="done" role="status">
          <div className="stamp">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
            </svg>
          </div>
          <h1 style={{ marginTop: 20 }}>Recorded</h1>
          <p style={{ marginTop: 8 }}>{saved.a.title}</p>
          <p className="muted small" style={{ marginTop: 6 }}>
            {saved.evidence === 0 && !saved.metric
              ? 'No evidence attached yet. Adding some makes this easier to substantiate later.'
              : `${saved.evidence} evidence ${saved.evidence === 1 ? 'item' : 'items'}${saved.metric ? ' and 1 measurement' : ''} attached. It stays private until you publish it.`}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 28 }}>
            <Link className="btn primary" to={`/app/accomplishments/${saved.a.id}?tab=share`}>
              Write the update
            </Link>
            <Link className="btn" to={`/app/accomplishments/${saved.a.id}`}>
              {saved.evidence === 0 ? 'Add evidence' : 'Open entry'}
            </Link>
            <Link className="btn" to={`/app/projects/${saved.a.projectId}?added=${saved.a.id}`}>
              See it in project history
            </Link>
            <button
              className="btn ghost"
              onClick={() => {
                setSaved(null)
                setTitle('')
                setProblem('')
                setAction('')
                setResult('')
                setHow('')
                setWhy('')
                setLessons('')
                setEvidence([])
                setWithMetric(false)
                setMetric(blankMetric())
              }}
            >
              Capture another
            </button>
          </div>
        </div>
      </div>
    )
  }

  const inv = (k: string) => ({ 'aria-invalid': errors[k] ? true : undefined, 'aria-describedby': errors[k] ? `c-${k}-e` : undefined })

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Capture accomplishment</h1>
          <p className="muted">Write it while you remember it. Only the title and what you did are required.</p>
          {restored && <p className="hint" style={{ marginTop: 6 }}>Restored your unsaved draft.</p>}
        </div>
      </div>
      <div className="capture-grid">
      <form
        className="capture fields"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
        }}
        style={{ gap: 22 }}
      >
        {needsProject ? (
          <div className="field">
            <label htmlFor="c-newproject">Project name</label>
            <input id="c-newproject" value={newProject} onChange={(e) => setNewProject(e.target.value)} {...inv('project')} autoFocus />
            <p className="hint">You can add the description, stack, and links later.</p>
            <FieldError id="c-project-e" message={errors.project} />
          </div>
        ) : (
          <div className="fields two">
            <div className="field">
              <label htmlFor="c-project">Project</label>
              <select id="c-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} {...inv('project')}>
                <option value="" disabled>
                  Choose a project
                </option>
                {ws.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <FieldError id="c-project-e" message={errors.project} />
            </div>
            <div className="field">
              <label htmlFor="c-date">Date</label>
              <input id="c-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        )}
        <div className="field">
          <label htmlFor="c-title">Title</label>
          <input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Fixed the checkout timeout on slow connections" autoFocus={!needsProject} {...inv('title')} />
          <FieldError id="c-title-e" message={errors.title} />
        </div>
        <div className="field">
          <label htmlFor="c-problem">What problem did you run into?</label>
          <textarea id="c-problem" value={problem} onChange={(e) => setProblem(e.target.value)} rows={2} placeholder="Customers on slow connections saw checkout fail about one time in twenty." />
        </div>
        <div className="field">
          <label htmlFor="c-action">What did you do?</label>
          <textarea id="c-action" value={action} onChange={(e) => setAction(e.target.value)} rows={3} placeholder="Replaced the polling loop with a retry queue that keeps order state on the server." {...inv('action')} />
          <FieldError id="c-action-e" message={errors.action} />
        </div>
        <div className="field">
          <label htmlFor="c-result">What changed as a result?</label>
          <textarea id="c-result" value={result} onChange={(e) => setResult(e.target.value)} rows={2} placeholder="Failed checkouts dropped and support stopped getting duplicate-order emails." />
          <p className="hint">Stick to what you observed. Numbers go in a measurement so their source is recorded.</p>
        </div>

        <section aria-labelledby="c-proof" className="fields" style={{ gap: 6 }}>
          <h2 id="c-proof" style={{ fontSize: 'var(--t-md)' }}>How do you know?</h2>
          <div className="field">
            <label htmlFor="c-how" className="sr-only">
              How do you know
            </label>
            <textarea id="c-how" value={how} onChange={(e) => setHow(e.target.value)} rows={2} placeholder="Compared error rates for two weeks before and after, in Sentry" />
          </div>
          <EvidenceList items={evidence} onRemove={(id) => setEvidence((l) => l.filter((x) => x.id !== id))} />
          <EvidenceAdder onAdd={(e) => setEvidence((l) => [...l, e])} />
        </section>

        <details className="more">
          <summary>
            <ChevronRight aria-hidden /> More detail
          </summary>
          <div className="more-body">
            <div className="field">
              <label htmlFor="c-why">Why did you choose this approach?</label>
              <textarea id="c-why" value={why} onChange={(e) => setWhy(e.target.value)} rows={2} placeholder="Retries are safe when the server owns the order state. Client-side retries could double-charge." />
            </div>
            <div className="field">
              <label htmlFor="c-lessons">What would you do differently?</label>
              <textarea id="c-lessons" value={lessons} onChange={(e) => setLessons(e.target.value)} rows={2} placeholder="I should have added the error dashboard before the fix, not after." />
            </div>
            <div>
              <label className="check">
                <input type="checkbox" checked={withMetric} onChange={(e) => setWithMetric(e.target.checked)} />
                <span>Record a measurement for this accomplishment</span>
              </label>
              {withMetric && (
                <div style={{ marginTop: 16 }}>
                  <MetricFields d={metric} set={(p) => setMetric((m) => ({ ...m, ...p }))} errors={metricErrors} idp="cm" />
                </div>
              )}
            </div>
          </div>
        </details>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="submit" className="btn primary lg">
            <Check aria-hidden /> Save accomplishment
          </button>
          <span className="small muted">or press Ctrl+Enter. Text is kept as a draft while you type.</span>
          {dirty && (
            <Link className="btn ghost" to="/app" onClick={(e) => (window.confirm('Discard this entry?') ? clearDraft() : e.preventDefault())}>
              Discard
            </Link>
          )}
        </div>
      </form>
      <aside className="capture-aside" aria-label="Record progress">
        <Completeness parts={parts({ problem, action, why, result, how }, evidence.length, withMetric ? 1 : 0)} />
        <p className="hint" style={{ marginTop: 14 }}>
          Nothing here is required beyond the title and what you did. Add the rest now or come back; the entry is useful either way.
        </p>
      </aside>
      </div>
    </div>
  )
}
