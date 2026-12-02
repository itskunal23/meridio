import { useState } from 'react'
import type { Metric, MetricKind, Verification } from '../lib/types'
import { METRIC_KIND, VERIFICATION_CHOICE } from '../lib/labels'
import { defaultBetter, describeChange, type Better } from '../lib/change'
import { metricProblems, safeUrl } from '../lib/validate'
import { today, uid } from '../lib/format'
import { Dialog, FieldError } from './ui'

export interface MetricDraft {
  id: string
  kind: MetricKind
  name: string
  value: string
  unit: string
  baseline: string
  better: Better
  periodStart: string
  periodEnd: string
  method: string
  source: string
  sourceUrl: string
  verification: Verification
  verifiedBy: string
  accomplishmentId: string
}

export const blankMetric = (accomplishmentId = ''): MetricDraft => ({
  id: uid(),
  kind: 'performance',
  name: '',
  value: '',
  unit: '',
  baseline: '',
  better: 'lower',
  periodStart: '',
  periodEnd: today(),
  method: '',
  source: '',
  sourceUrl: '',
  verification: 'self-reported',
  verifiedBy: '',
  accomplishmentId,
})

export const metricToDraft = (m: Metric): MetricDraft => ({
  id: m.id,
  kind: m.kind,
  name: m.name,
  value: String(m.value),
  unit: m.unit,
  baseline: m.baseline === undefined ? '' : String(m.baseline),
  better: m.better ?? defaultBetter(m.kind, m.unit),
  periodStart: m.periodStart,
  periodEnd: m.periodEnd,
  method: m.method,
  source: m.source,
  sourceUrl: m.sourceUrl ?? '',
  verification: m.verification,
  verifiedBy: m.verifiedBy ?? '',
  accomplishmentId: m.accomplishmentId ?? '',
})

export function draftToMetric(
  d: MetricDraft,
  projectId: string,
  existing?: Metric,
): { metric: Metric; errors?: undefined } | { errors: Record<string, string>; metric?: undefined } {
  const errors: Record<string, string> = {}
  const value = Number(d.value)
  if (!d.name.trim()) errors.name = 'Name what you measured.'
  if (d.value.trim() === '' || !Number.isFinite(value)) errors.value = 'Enter a number.'
  if (!d.unit.trim()) errors.unit = 'Add a unit.'
  const baseline = d.baseline.trim() === '' ? undefined : Number(d.baseline)
  if (baseline !== undefined && !Number.isFinite(baseline)) errors.baseline = 'Enter a number or leave it empty.'
  const url = d.sourceUrl.trim() ? safeUrl(d.sourceUrl) : null
  if (d.sourceUrl.trim() && !url) errors.sourceUrl = 'Enter a valid http or https link.'
  const probs = metricProblems({ ...d, sourceUrl: url ?? '' })
  for (const p of probs) {
    if (/measured it/.test(p)) errors.method = p
    else if (/tool, log/.test(p)) errors.source = p
    else if (/who confirmed/.test(p)) errors.verifiedBy = p
    else errors.periodEnd = p
  }
  if (Object.keys(errors).length) return { errors }
  return {
    metric: {
      id: d.id,
      projectId,
      accomplishmentId: d.accomplishmentId || undefined,
      kind: d.kind,
      name: d.name.trim(),
      value,
      unit: d.unit.trim(),
      periodStart: d.periodStart,
      periodEnd: d.periodEnd,
      baseline,
      better: baseline === undefined ? undefined : d.better,
      method: d.method.trim(),
      source: d.source.trim(),
      sourceUrl: url ?? undefined,
      verification: d.verification,
      verifiedBy: d.verification === 'verified' ? d.verifiedBy.trim() : undefined,
      public: existing?.public ?? false,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    },
  }
}

export function MetricFields({
  d,
  set,
  errors,
  idp,
}: {
  d: MetricDraft
  set: (p: Partial<MetricDraft>) => void
  errors: Record<string, string>
  idp: string
}) {
  const needsMethod = d.verification !== 'self-reported'
  const vNum = Number(d.value)
  const bNum = Number(d.baseline)
  const change = d.baseline.trim() !== '' && d.value.trim() !== '' && Number.isFinite(vNum) && Number.isFinite(bNum) ? describeChange(bNum, vNum, d.unit, d.better) : null
  const f = (k: string) => `${idp}-${k}`
  const inv = (k: string) => ({ 'aria-invalid': errors[k] ? true : undefined, 'aria-describedby': errors[k] ? f(k + '-e') : undefined })
  return (
    <div className="fields">
      <div className="fields two">
        <div className="field">
          <label htmlFor={f('kind')}>Type</label>
          <select
            id={f('kind')}
            value={d.kind}
            onChange={(e) => {
              const kind = e.target.value as MetricKind
              set({ kind, unit: d.unit.trim() ? d.unit : METRIC_KIND[kind].unit, better: defaultBetter(kind, METRIC_KIND[kind].unit) })
            }}
          >
            {Object.entries(METRIC_KIND).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={f('name')}>What was measured</label>
          <input id={f('name')} value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="p95 page load time" {...inv('name')} />
          <FieldError id={f('name-e')} message={errors.name} />
        </div>
      </div>
      <div className="fields two">
        <div className="field">
          <label htmlFor={f('value')}>Value</label>
          <input id={f('value')} inputMode="decimal" value={d.value} onChange={(e) => set({ value: e.target.value })} {...inv('value')} />
          <FieldError id={f('value-e')} message={errors.value} />
        </div>
        <div className="field">
          <label htmlFor={f('unit')}>Unit</label>
          <input id={f('unit')} value={d.unit} onChange={(e) => set({ unit: e.target.value })} placeholder={METRIC_KIND[d.kind].unit} {...inv('unit')} />
          <FieldError id={f('unit-e')} message={errors.unit} />
        </div>
      </div>
      <div className="field">
        <label htmlFor={f('baseline')}>Baseline, if there was one</label>
        <input id={f('baseline')} inputMode="decimal" value={d.baseline} onChange={(e) => set({ baseline: e.target.value })} {...inv('baseline')} />
        <p className="hint">The value before your change, in the same unit.</p>
        <FieldError id={f('baseline-e')} message={errors.baseline} />
      </div>
      {change && (
        <div className="field">
          <label htmlFor={f('better')}>A better result is</label>
          <select id={f('better')} value={d.better} onChange={(e) => set({ better: e.target.value as Better })}>
            <option value="lower">A lower number</option>
            <option value="higher">A higher number</option>
          </select>
          <p className="hint" aria-live="polite">
            {change.text}
            {change.improved === false ? ' This moved the wrong way for the direction you chose.' : ''}
          </p>
        </div>
      )}
      <div className="fields two">
        <div className="field">
          <label htmlFor={f('ps')}>Period start</label>
          <input id={f('ps')} type="date" value={d.periodStart} onChange={(e) => set({ periodStart: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={f('periodEnd')}>Period end</label>
          <input id={f('periodEnd')} type="date" value={d.periodEnd} onChange={(e) => set({ periodEnd: e.target.value })} {...inv('periodEnd')} />
          <FieldError id={f('periodEnd-e')} message={errors.periodEnd} />
        </div>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend className="label" style={{ fontSize: 'var(--t-sm)', fontWeight: 500, color: 'var(--ink)', padding: 0, marginBottom: 8 }}>
          How do you know this result is accurate?
        </legend>
        <div className="fields" style={{ gap: 10 }}>
          {(Object.keys(VERIFICATION_CHOICE) as Verification[]).map((v) => (
            <label key={v} className="check" style={{ cursor: 'pointer' }}>
              <input type="radio" name={f('verification')} checked={d.verification === v} onChange={() => set({ verification: v })} />
              <span>
                <strong style={{ color: 'var(--ink)', fontWeight: 500 }}>{VERIFICATION_CHOICE[v].label}</strong>
                <br />
                <span className="muted">{VERIFICATION_CHOICE[v].help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {needsMethod && (
        <>
          <div className="field">
            <label htmlFor={f('method')}>Measurement method</label>
            <textarea id={f('method')} value={d.method} onChange={(e) => set({ method: e.target.value })} {...inv('method')} />
            <FieldError id={f('method-e')} message={errors.method} />
          </div>
          <div className="fields two">
            <div className="field">
              <label htmlFor={f('source')}>Source</label>
              <input id={f('source')} value={d.source} onChange={(e) => set({ source: e.target.value })} placeholder="Datadog, CI logs, analytics" {...inv('source')} />
              <FieldError id={f('source-e')} message={errors.source} />
            </div>
            <div className="field">
              <label htmlFor={f('sourceUrl')}>Source link (optional)</label>
              <input id={f('sourceUrl')} value={d.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} {...inv('sourceUrl')} />
              <FieldError id={f('sourceUrl-e')} message={errors.sourceUrl} />
            </div>
          </div>
        </>
      )}
      {d.verification === 'verified' && (
        <div className="field">
          <label htmlFor={f('verifiedBy')}>Confirmed by</label>
          <input id={f('verifiedBy')} value={d.verifiedBy} onChange={(e) => set({ verifiedBy: e.target.value })} placeholder="Name and role, or the report that confirms it" {...inv('verifiedBy')} />
          <p className="hint">Only choose this if someone other than you can back the number up.</p>
          <FieldError id={f('verifiedBy-e')} message={errors.verifiedBy} />
        </div>
      )}
    </div>
  )
}

export function MetricDialog({
  open,
  onClose,
  initial,
  existing,
  projectId,
  accomplishments,
  onSave,
  header,
}: {
  open: boolean
  onClose: () => void
  initial: MetricDraft
  existing?: Metric
  projectId: string
  accomplishments: { id: string; title: string }[]
  onSave: (m: Metric) => void
  header?: React.ReactNode
}) {
  const [d, setD] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (p: Partial<MetricDraft>) => setD((x) => ({ ...x, ...p }))
  const submit = () => {
    const linked = accomplishments.some((a) => a.id === d.accomplishmentId) ? d.accomplishmentId : accomplishments.length ? '' : d.accomplishmentId
    const r = draftToMetric({ ...d, accomplishmentId: linked }, projectId, existing)
    if (r.errors) return setErrors(r.errors)
    onSave(r.metric)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={existing ? 'Edit measurement' : 'Add measurement'}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit}>
            Save measurement
          </button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="fields"
      >
        {header}
        <MetricFields d={d} set={set} errors={errors} idp="md" />
        {accomplishments.length > 0 && (
          <div className="field">
            <label htmlFor="md-acc">Related accomplishment (optional)</label>
            <select id="md-acc" value={accomplishments.some((a) => a.id === d.accomplishmentId) ? d.accomplishmentId : ''} onChange={(e) => set({ accomplishmentId: e.target.value })}>
              <option value="">None</option>
              {accomplishments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
