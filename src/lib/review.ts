import type { Accomplishment, Metric, Workspace } from './types'
import { evidenceFor, hasEvidence, metricsFor } from './select'

export interface Review {
  finished: Accomplishment[]
  measurements: Metric[]
  /** Accomplishments in range with nothing attached to back them up. */
  needsEvidence: Accomplishment[]
  /** Accomplishments in range with no recorded result. */
  needsResult: Accomplishment[]
  evidenceCount: number
}

/** ISO dates compare correctly as strings. Range is inclusive. */
const within = (d: string, start: string, end: string) => !!d && d >= start && d <= end

export function buildReview(ws: Workspace, start: string, end: string): Review {
  const finished = ws.accomplishments.filter((a) => within(a.date, start, end)).sort((a, b) => (a.date < b.date ? 1 : -1))
  const ids = new Set(finished.map((a) => a.id))
  const measurements = ws.metrics.filter(
    (m) => (m.accomplishmentId && ids.has(m.accomplishmentId)) || within(m.periodEnd || m.createdAt.slice(0, 10), start, end),
  )
  return {
    finished,
    measurements,
    needsEvidence: finished.filter((a) => !hasEvidence(ws, a)),
    needsResult: finished.filter((a) => !a.result.trim()),
    evidenceCount: finished.reduce((n, a) => n + evidenceFor(ws, a).length + metricsFor(ws, a).length, 0),
  }
}

export function monthRange(year: number, month: number): [string, string] {
  const p = (n: number) => String(n).padStart(2, '0')
  const last = new Date(year, month + 1, 0).getDate()
  return [`${year}-${p(month + 1)}-01`, `${year}-${p(month + 1)}-${p(last)}`]
}

/** Share of accomplishments with at least one piece of backing evidence. */
export function evidenceRate(ws: Workspace): number | null {
  if (!ws.accomplishments.length) return null
  return ws.accomplishments.filter((a) => hasEvidence(ws, a)).length / ws.accomplishments.length
}
