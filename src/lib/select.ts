import type { Accomplishment, Project, Workspace } from './types'
import type { GenInput } from './generate'

export const hasEvidence = (ws: Workspace, a: Accomplishment) =>
  ws.evidence.some((e) => e.accomplishmentId === a.id) || ws.metrics.some((m) => m.accomplishmentId === a.id && m.verification !== 'self-reported')

export const evidenceFor = (ws: Workspace, a: Accomplishment) => ws.evidence.filter((e) => e.accomplishmentId === a.id)
export const metricsFor = (ws: Workspace, a: Accomplishment) => ws.metrics.filter((m) => m.accomplishmentId === a.id)
export const projectOf = (ws: Workspace, id: string) => ws.projects.find((p) => p.id === id)

export function genInputFor(ws: Workspace, a: Accomplishment, project: Project): GenInput {
  return {
    title: a.title,
    problem: a.problem,
    action: a.action,
    why: a.why,
    result: a.result,
    how: a.how,
    lessons: a.lessons,
    project: { name: project.name, stack: project.stack },
    metrics: metricsFor(ws, a),
    evidence: evidenceFor(ws, a),
  }
}

export interface Activity {
  date: string
  label: string
  kind: string
  to: string
}

export function activityFeed(ws: Workspace, limit = 10): Activity[] {
  const out: Activity[] = []
  for (const a of ws.accomplishments) out.push({ date: a.date, label: a.title, kind: 'Accomplishment', to: `/app/accomplishments/${a.id}` })
  for (const p of ws.projects) {
    for (const m of p.milestones) out.push({ date: m.date, label: `${m.title} (${p.name})`, kind: 'Milestone', to: `/app/projects/${p.id}` })
    for (const r of p.records) out.push({ date: r.date, label: `${r.title} (${p.name})`, kind: r.kind === 'test' ? 'Test' : 'Deployment', to: `/app/projects/${p.id}` })
  }
  for (const m of ws.metrics) out.push({ date: m.periodEnd || m.createdAt.slice(0, 10), label: `${m.name}: ${m.value} ${m.unit}`, kind: 'Measurement', to: '/app/impact' })
  return out.filter((x) => x.date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit)
}

export interface Part {
  key: string
  label: string
  done: boolean
}

/** Which parts of an accomplishment are documented. Used as a checklist, never as a score. */
export function parts(a: { problem: string; action: string; why: string; result: string; how: string }, evidenceCount: number, metricCount: number): Part[] {
  const f = (s: string) => s.trim().length > 0
  return [
    { key: 'problem', label: 'Problem', done: f(a.problem) },
    { key: 'action', label: 'Approach', done: f(a.action) },
    { key: 'why', label: 'Reasoning', done: f(a.why) },
    { key: 'result', label: 'Result', done: f(a.result) },
    { key: 'evidence', label: 'Evidence', done: evidenceCount > 0 },
    { key: 'measure', label: 'Measurement', done: metricCount > 0 },
  ]
}

export const partsFor = (ws: Workspace, a: Accomplishment) => parts(a, evidenceFor(ws, a).length, metricsFor(ws, a).length)

/** Case-insensitive match across everything the user wrote, plus project name and stack. */
export function matchesQuery(ws: Workspace, a: Accomplishment, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  const p = projectOf(ws, a.projectId)
  const hay = [
    a.title, a.problem, a.action, a.why, a.result, a.how, a.lessons,
    p?.name ?? '', ...(p?.stack ?? []),
    ...evidenceFor(ws, a).map((e) => `${e.title} ${e.note}`),
    ...metricsFor(ws, a).map((m) => m.name),
  ].join(' ').toLowerCase()
  return needle.split(/\s+/).every((w) => hay.includes(w))
}

export interface NextStep {
  label: string
  why: string
  /** Route to open, or 'capture' to open quick capture. */
  to: string
}

/**
 * The single most useful thing to do now. Order: add proof to the newest unsupported entry,
 * then fill the result, then the reasoning, then back up a self-reported number, then write something up.
 */
export function nextStep(ws: Workspace): NextStep | null {
  if (ws.projects.length === 0) return null
  const sorted = [...ws.accomplishments].sort((a, b) => (a.date < b.date ? 1 : -1))
  if (sorted.length === 0) return { label: 'Capture your first accomplishment', why: 'Start with the last thing you finished, even a small one.', to: 'capture' }
  const noEvidence = sorted.find((a) => !hasEvidence(ws, a))
  if (noEvidence) return { label: `Add evidence to “${noEvidence.title}”`, why: 'Evidence makes this accomplishment easier to substantiate and reuse with confidence.', to: `/app/accomplishments/${noEvidence.id}` }
  const noResult = sorted.find((a) => !a.result.trim())
  if (noResult) return { label: `Say what changed in “${noResult.title}”`, why: 'The result is the part readers and interviewers ask about first.', to: `/app/accomplishments/${noResult.id}` }
  const noWhy = sorted.find((a) => !a.why.trim())
  if (noWhy) return { label: `Explain why you chose that approach in “${noWhy.title}”`, why: 'It is the question you are most likely to be asked in an interview.', to: `/app/accomplishments/${noWhy.id}` }
  const weak = ws.metrics.find((m) => m.verification === 'self-reported')
  if (weak) return { label: `Back up “${weak.name}” with a method and source`, why: 'A measured number carries more weight than one you typed from memory.', to: '/app/impact' }
  const latest = sorted[0]
  return { label: `Write an update from “${latest.title}”`, why: 'It is fully documented, so the output will cite real evidence.', to: `/app/accomplishments/${latest.id}?tab=share` }
}

const DAY = 86400000

/** One older entry to revisit. Stable for a whole day so the page does not change on every visit. */
export function resurface(ws: Workspace, now = new Date()): { a: Accomplishment; daysAgo: number } | null {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const old = ws.accomplishments
    .map((a) => ({ a, daysAgo: Math.round((startOfToday - new Date(`${a.date}T00:00:00`).getTime()) / DAY) }))
    .filter((x) => x.daysAgo >= 45 && (x.a.result.trim() || x.a.action.trim()))
    .sort((x, y) => (x.a.id < y.a.id ? -1 : 1))
  if (old.length === 0) return null
  return old[Math.floor(startOfToday / DAY) % old.length]
}

export function ageLabel(days: number): string {
  if (days >= 365) {
    const y = Math.floor(days / 365)
    return `${y} ${y === 1 ? 'year' : 'years'} ago`
  }
  const m = Math.max(1, Math.round(days / 30))
  return `${m} ${m === 1 ? 'month' : 'months'} ago`
}
