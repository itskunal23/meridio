import { describe, expect, it } from 'vitest'
import { buildCardSvg, generate, metricPhrase, wrapText, type GenInput } from './generate'
import { buildReview, evidenceRate, monthRange } from './review'
import { metricProblems, safeUrl, slugHandle } from './validate'

const base: GenInput = {
  title: 'Cut checkout errors',
  problem: 'Checkout failed for some users on slow connections',
  action: 'Replaced the polling loop with a retry queue',
  why: 'it keeps the order state on the server',
  result: 'Failed checkouts dropped',
  how: 'compared error rates before and after in Sentry',
  lessons: '',
  project: { name: 'Shopfront', stack: ['React', 'Node'] },
  metrics: [
    {
      name: 'Checkout error rate',
      value: 0.6,
      unit: '%',
      baseline: 4.1,
      periodStart: '2026-03-01',
      periodEnd: '2026-03-14',
      method: 'Error events divided by sessions',
      source: 'Sentry',
      verification: 'measured',
    },
  ],
  evidence: [{ title: 'Sentry dashboard', url: 'sentry.io/example' }],
}

describe('generate', () => {
  it('only uses recorded facts and labels the metric', () => {
    const out = generate(base)
    expect(out.linkedin).toContain('Checkout error rate went from 4.1 to 0.6%')
    expect(out.linkedin).toContain('measured with Sentry')
    expect(out.linkedin).toContain('https://sentry.io/example')
    expect(out.linkedin).not.toMatch(/—/)
  })

  it('labels self-reported numbers', () => {
    const out = generate({ ...base, metrics: [{ ...base.metrics[0], verification: 'self-reported' }] })
    expect(out.resume.join(' ')).toContain('(self-reported)')
    expect(out.gaps.join(' ')).toMatch(/self-reported/)
  })

  it('never invents a number when none was recorded', () => {
    const out = generate({ ...base, metrics: [] })
    expect(out.linkedin).not.toMatch(/\d+\s?%/)
    expect(out.resume.length).toBeGreaterThan(0)
  })

  it('flags missing evidence and result', () => {
    const out = generate({ ...base, evidence: [], result: '' })
    expect(out.gaps.length).toBeGreaterThanOrEqual(2)
  })

  it('drops evidence links that are not http(s)', () => {
    const out = generate({ ...base, evidence: [{ title: 'x', url: 'javascript:alert(1)' }] })
    expect(out.linkedin).not.toContain('javascript')
  })

  it('formats a metric without a baseline', () => {
    expect(metricPhrase({ ...base.metrics[0], baseline: undefined }, false)).toBe('Checkout error rate: 0.6%')
  })
})

describe('card', () => {
  it('escapes user text', () => {
    const svg = buildCardSvg({ projectName: '<b>', title: 'a & b', result: '"x"', evidenceCount: 0 })
    expect(svg).not.toContain('<b>')
    expect(svg).toContain('a &amp; b')
  })
  it('truncates long wrapped text', () => {
    expect(wrapText('word '.repeat(100), 20, 2)).toHaveLength(2)
  })
})

describe('validate', () => {
  it('accepts http(s) and rejects script-like schemes', () => {
    expect(safeUrl('github.com/a/b')).toBe('https://github.com/a/b')
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('data:text/html,hi')).toBeNull()
    expect(safeUrl('nonsense')).toBeNull()
  })
  it('requires method and source for measured numbers', () => {
    const m = { verification: 'measured', method: '', source: '', periodStart: '', periodEnd: '' }
    expect(metricProblems(m).length).toBe(2)
    expect(metricProblems({ ...m, verification: 'self-reported' })).toEqual([])
  })
  it('requires a verifier for verified numbers', () => {
    expect(metricProblems({ verification: 'verified', method: 'a', source: 'b', periodStart: '', periodEnd: '' })).toEqual([
      'Say who confirmed it.',
    ])
  })
  it('slugs handles', () => {
    expect(slugHandle(' Jane Doe!! ')).toBe('jane-doe')
  })
})

import { publicView } from './publicView'
import { emptyWorkspace } from './store'
import { sampleData } from './sample'

describe('publicView', () => {
  const ws = () => {
    const w = emptyWorkspace()
    const s = sampleData()
    return { ...w, ...s, profile: { ...w.profile, name: 'A', handle: 'a', published: true } }
  }
  it('is private by default', () => {
    expect(publicView(ws(), 'a')!.projects).toHaveLength(0)
  })
  it('returns nothing when unpublished or handle differs', () => {
    const w = ws()
    expect(publicView({ ...w, profile: { ...w.profile, published: false } }, 'a')).toBeNull()
    expect(publicView(w, 'b')).toBeNull()
  })
  it('only exposes items flagged public', () => {
    const w = ws()
    w.projects[0].public = true
    w.accomplishments[0].public = true
    w.evidence[0].public = false
    const v = publicView(w, 'a')!
    expect(v.projects[0].accomplishments).toHaveLength(1)
    expect(v.projects[0].accomplishments[0].evidence).toHaveLength(0)
    expect(v.projects[0].accomplishments[0].metrics).toHaveLength(0)
    expect(v.projects[0].metrics).toHaveLength(0)
    expect(v.projects[0].project.decisions).toHaveLength(0)
  })
  it('hides accomplishments of a private project even if flagged', () => {
    const w = ws()
    w.accomplishments[0].public = true
    expect(publicView(w, 'a')!.projects).toHaveLength(0)
  })
})

import { matchesQuery, parts } from './select'

describe('select', () => {
  it('reports which parts are documented', () => {
    const p = parts({ problem: '', action: 'x', why: '', result: 'y', how: '' }, 1, 0)
    expect(p.filter((x) => x.done).map((x) => x.key)).toEqual(['action', 'result', 'evidence'])
  })
  it('searches across fields and stack', () => {
    const w = emptyWorkspace()
    const s = sampleData()
    const ws = { ...w, ...s }
    expect(matchesQuery(ws, ws.accomplishments[0], 'rounding vitest')).toBe(true)
    expect(matchesQuery(ws, ws.accomplishments[0], 'kubernetes')).toBe(false)
  })
})

describe('review', () => {
  const acc = (id: string, date: string, result = 'ok') => ({
    id, projectId: 'p', title: id, date, problem: '', action: '', why: '', result, how: '', lessons: '',
    public: false, createdAt: date, updatedAt: date,
  })
  const ws = {
    version: 1 as const,
    profile: { name: '', handle: '', headline: '', bio: '', links: [], published: false },
    projects: [],
    accomplishments: [acc('a', '2026-11-05'), acc('b', '2026-11-30', ''), acc('c', '2026-12-01')],
    evidence: [{ id: 'e', projectId: 'p', accomplishmentId: 'a', kind: 'link' as const, title: 't', note: '', public: false, createdAt: '2026-11-05' }],
    metrics: [],
    sample: false,
  }

  it('limits to the inclusive range and flags gaps', () => {
    const [s, e] = monthRange(2026, 10)
    expect([s, e]).toEqual(['2026-11-01', '2026-11-30'])
    const r = buildReview(ws, s, e)
    expect(r.finished.map((a) => a.id)).toEqual(['b', 'a'])
    expect(r.needsEvidence.map((a) => a.id)).toEqual(['b'])
    expect(r.needsResult.map((a) => a.id)).toEqual(['b'])
  })

  it('computes evidence rate', () => {
    expect(evidenceRate(ws)).toBeCloseTo(1 / 3)
    expect(evidenceRate({ ...ws, accomplishments: [] })).toBeNull()
  })
})

import { ageLabel, nextStep, resurface } from './select'
import { isEmptyDraft, parseDraft } from './draft'

describe('next step and resurfacing', () => {
  const base = () => {
    const w = emptyWorkspace()
    return { ...w, ...sampleData() }
  }
  it('asks for evidence on the newest unsupported entry first', () => {
    const n = nextStep(base())!
    expect(n.label).toMatch(/Add evidence/)
    expect(n.to).toMatch(/accomplishments\//)
  })
  it('suggests capture when there are no entries', () => {
    const w = base()
    w.accomplishments = []
    expect(nextStep(w)!.to).toBe('capture')
  })
  it('returns null with no projects', () => {
    expect(nextStep(emptyWorkspace())).toBeNull()
  })
  it('resurfaces only entries older than 45 days, stable within a day', () => {
    const w = base()
    const now = new Date()
    const r1 = resurface(w, now)
    const r2 = resurface(w, new Date(now.getTime() + 3600_000 * 0.5))
    if (r1) {
      expect(r1.daysAgo).toBeGreaterThanOrEqual(45)
      expect(r2?.a.id).toBe(r1.a.id)
    }
    w.accomplishments.forEach((a) => (a.date = new Date(now.getTime() - 2 * 86400000).toISOString().slice(0, 10)))
    expect(resurface(w, now)).toBeNull()
  })
  it('labels ages', () => {
    expect(ageLabel(60)).toBe('2 months ago')
    expect(ageLabel(400)).toBe('1 year ago')
  })
})

describe('draft', () => {
  it('parses safely and detects empty drafts', () => {
    expect(isEmptyDraft(parseDraft(null))).toBe(true)
    expect(isEmptyDraft(parseDraft('not json'))).toBe(true)
    expect(parseDraft('{"title":"x","action":5}').title).toBe('x')
    expect(isEmptyDraft(parseDraft('{"projectId":"p"}'))).toBe(true)
  })
})

import { describeChange } from './change'
describe('describeChange', () => {
  it('separates percentage points from relative change', () => {
    const c = describeChange(4.1, 0.6, '%', 'lower')
    expect(c.absolute).toBe(-3.5)
    expect(c.relativePct).toBe(-85.4)
    expect(c.improved).toBe(true)
    expect(c.text).toBe('Down 3.5 percentage points (85.4% lower)')
  })
  it('handles minutes saved and direction', () => {
    expect(describeChange(10, 4, 'min', 'lower').text).toBe('Down 6 min (60% lower)')
    expect(describeChange(10, 4, 'users', 'higher').improved).toBe(false)
  })
  it('has no relative change from a zero baseline', () => {
    expect(describeChange(0, 5, 'users', 'higher').relativePct).toBeUndefined()
  })
  it('reports no change', () => {
    expect(describeChange(3, 3, 'ms', 'lower').improved).toBeNull()
  })
})

import { parseNotes } from '../components/ImportNotes'
describe('parseNotes', () => {
  it('splits lines, strips bullets, and attaches links', () => {
    const r = parseNotes('- Fix checkout retries https://github.com/a/b/pull/1\n\n2) Cut p95 load time\n* javascript:alert(1)')
    expect(r[0]).toEqual({ title: 'Fix checkout retries', url: 'https://github.com/a/b/pull/1' })
    expect(r[1].title).toBe('Cut p95 load time')
    expect(r[2].url).toBeUndefined()
  })
})
