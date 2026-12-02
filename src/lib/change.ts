import type { MetricKind } from './types'

export type Better = 'lower' | 'higher'

export interface Change {
  /** value - baseline, in the metric's own unit. */
  absolute: number
  /** Relative change as a percentage of the baseline. Undefined when the baseline is 0. */
  relativePct?: number
  /** True when the unit is a percentage, so `absolute` is in percentage points. */
  points: boolean
  improved: boolean | null
  /** Plain-language sentence, e.g. "Down 3.5 percentage points (85.4% lower)". */
  text: string
}

/** Kinds where a smaller number is the good outcome. Everything else defaults to higher. */
const LOWER_IS_BETTER: MetricKind[] = ['performance', 'bugs-resolved', 'cost-reduced']

export const defaultBetter = (kind: MetricKind, unit = ''): Better => {
  if (kind === 'reliability' && /error|fail|defect/i.test(unit)) return 'lower'
  return LOWER_IS_BETTER.includes(kind) ? 'lower' : 'higher'
}

const round = (n: number, dp = 1) => {
  const f = 10 ** dp
  return Math.round((n + Number.EPSILON) * f) / f
}
const num = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)

/** Describes the change from a baseline without confusing percentage points with percent. */
export function describeChange(baseline: number, value: number, unit: string, better: Better): Change {
  const absolute = round(value - baseline, 4)
  const points = unit.trim() === '%'
  const relativePct = baseline === 0 ? undefined : round((absolute / Math.abs(baseline)) * 100, 1)
  if (absolute === 0) return { absolute, relativePct: 0, points, improved: null, text: 'No change from the baseline.' }
  const up = absolute > 0
  const improved = better === 'higher' ? up : !up
  const size = points ? `${num(Math.abs(absolute))} percentage points` : `${num(Math.abs(absolute))} ${unit}`.trim()
  const rel = relativePct === undefined ? '' : ` (${num(Math.abs(relativePct))}% ${up ? 'higher' : 'lower'})`
  return { absolute, relativePct, points, improved, text: `${up ? 'Up' : 'Down'} ${size}${rel}` }
}
