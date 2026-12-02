import { fmtNum, fmtPeriod } from './format'
import { safeUrl } from './validate'
import type { Verification } from './types'

/** Everything the generators are allowed to use. Nothing is added beyond what the user recorded. */
export interface GenInput {
  title: string
  problem: string
  action: string
  why: string
  result: string
  how: string
  lessons: string
  project: { name: string; stack: string[] }
  metrics: {
    name: string
    value: number
    unit: string
    baseline?: number
    periodStart: string
    periodEnd: string
    method: string
    source: string
    verification: Verification
    verifiedBy?: string
  }[]
  evidence: { title: string; url?: string }[]
}

export interface GenOptions {
  /** Append how each number was backed up, e.g. "(self-reported)". */
  labels: boolean
}

export interface Outputs {
  linkedin: string
  resume: string[]
  portfolio: string
  interview: { label: string; text: string }[]
  summary: string
  /** Things missing from the record that would make the outputs stronger or safer. */
  gaps: string[]
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

const stripEnd = (s: string) => clean(s).replace(/[.\s]+$/, '')

const upperFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Lowercase the first letter unless the first word looks like an acronym or proper noun (has another capital). */
function lowerFirst(s: string) {
  const first = s.split(/\s+/)[0] ?? ''
  if (/[A-Z].*[A-Z]/.test(first) || /^[A-Z][a-z]*[A-Z]/.test(first)) return s
  return s ? s[0].toLowerCase() + s.slice(1) : s
}

function sentence(s: string) {
  const t = clean(s)
  if (!t) return ''
  const u = upperFirst(t)
  return /[.!?]$/.test(u) ? u : `${u}.`
}

const RANK: Record<Verification, number> = { 'self-reported': 0, measured: 1, verified: 2 }

type M = GenInput['metrics'][number]

function qualifier(m: M, labels: boolean): string {
  if (!labels) return ''
  const period = fmtPeriod(m.periodStart, m.periodEnd)
  const hasPeriod = period && period !== 'Not recorded'
  if (m.verification === 'self-reported') return ' (self-reported)'
  if (m.verification === 'measured') {
    const bits = [`measured${m.source ? ` with ${clean(m.source)}` : ''}`, hasPeriod ? period : ''].filter(Boolean)
    return ` (${bits.join(', ')})`
  }
  const bits = [`verified by ${clean(m.verifiedBy ?? 'a third party')}`, hasPeriod ? period : ''].filter(Boolean)
  return ` (${bits.join(', ')})`
}

export function metricPhrase(m: M, labels = true): string {
  const unit = m.unit ? (clean(m.unit) === '%' ? '%' : ` ${clean(m.unit)}`) : ''
  const core =
    m.baseline !== undefined
      ? `${clean(m.name)} went from ${fmtNum(m.baseline)} to ${fmtNum(m.value)}${unit}`
      : `${clean(m.name)}: ${fmtNum(m.value)}${unit}`
  return core + qualifier(m, labels)
}

export function primaryMetric(metrics: M[]): M | undefined {
  return [...metrics].sort(
    (a, b) => RANK[b.verification] - RANK[a.verification] || Number(b.baseline !== undefined) - Number(a.baseline !== undefined),
  )[0]
}

function because(why: string) {
  const w = stripEnd(why)
  if (!w) return ''
  if (/^because\b/i.test(w)) return `I took this approach ${lowerFirst(w)}.`
  return `I took this approach because ${lowerFirst(w)}.`
}

function stackText(stack: string[], n = 4) {
  return stack.slice(0, n).join(', ')
}

export function generate(input: GenInput, opts: GenOptions = { labels: true }): Outputs {
  const { project, metrics } = input
  const urls = input.evidence.map((e) => safeUrl(e.url)).filter((u): u is string => !!u)
  const gaps: string[] = []

  if (!clean(input.result)) gaps.push('Add what changed as a result. Without it the outputs only describe effort.')
  if (!clean(input.problem)) gaps.push('Add the problem you were facing so readers know why the work mattered.')
  if (!clean(input.why)) gaps.push('Add why you chose this approach. Interviewers ask about it.')
  if (input.evidence.length === 0) gaps.push('No evidence is attached, so the outputs have less to substantiate them.')
  const unbacked = metrics.filter((m) => m.verification === 'self-reported')
  if (unbacked.length) gaps.push(`${unbacked.length === 1 ? 'One number is' : `${unbacked.length} numbers are`} self-reported. Outputs label them that way.`)

  // LinkedIn
  const li: string[] = [clean(input.title)]
  const body: string[] = []
  if (clean(input.problem)) body.push(sentence(input.problem))
  const doing = [sentence(input.action), because(input.why)].filter(Boolean).join(' ')
  if (doing) body.push(doing)
  if (clean(input.result)) body.push(sentence(input.result))
  if (clean(input.how)) body.push(`How I checked: ${lowerFirst(stripEnd(input.how))}.`)
  li.push(...body)
  if (metrics.length) li.push(metrics.map((m) => `- ${metricPhrase(m, opts.labels)}`).join('\n'))
  if (urls.length) li.push(`Evidence: ${urls.slice(0, 3).join(' ')}`)
  li.push(`${project.name}${project.stack.length ? ` (${stackText(project.stack)})` : ''}`)
  const linkedin = li.join('\n\n')

  // Resume bullets
  const act = stripEnd(input.action)
  const res = stripEnd(input.result)
  const resume: string[] = []
  const top = primaryMetric(metrics)
  if (act) {
    resume.push(`${upperFirst(act)}${res ? `; ${lowerFirst(res)}` : ''}.`)
    if (top) resume.push(`${upperFirst(act)}; ${lowerFirst(metricPhrase(top, opts.labels))}.`)
    if (project.stack.length) resume.push(`${upperFirst(act)} in ${project.name} (${stackText(project.stack)})${res ? `; ${lowerFirst(res)}` : ''}.`)
  }
  const resumeOut = [...new Set(resume)]

  // Portfolio description
  const port = [
    clean(input.problem) ? sentence(input.problem) : '',
    sentence(input.action),
    clean(input.result) ? sentence(input.result) : '',
    top ? `${upperFirst(metricPhrase(top, opts.labels))}.` : '',
    project.stack.length ? `Built with ${stackText(project.stack, 6)}.` : '',
  ]
    .filter(Boolean)
    .join(' ')

  // Interview points
  const interview: { label: string; text: string }[] = []
  const add = (label: string, text: string) => clean(text) && interview.push({ label, text: sentence(text) })
  add('The situation', input.problem)
  add('What I did', input.action)
  add('Why this approach', input.why)
  add('What changed', input.result)
  const proof = [input.how, input.evidence.length ? `Evidence on file: ${input.evidence.map((e) => e.title).join(', ')}` : ''].filter(Boolean).join('. ')
  add('How I know', proof)
  for (const m of metrics) {
    const how = m.method ? ` Method: ${stripEnd(m.method)}.` : ''
    interview.push({ label: 'A number I can explain', text: `${upperFirst(metricPhrase(m, true))}.${how}` })
  }
  add('What I would do differently', input.lessons)
  if (!clean(input.why)) interview.push({ label: 'Prepare for', text: 'What else did you consider, and why not that?' })

  const summary = [sentence(input.action), clean(input.result) ? sentence(input.result) : ''].filter(Boolean).join(' ')

  return { linkedin, resume: resumeOut, portfolio: port, interview, summary, gaps }
}

// Impact card

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function wrapText(text: string, max: number, maxLines: number): string[] {
  const words = clean(text).split(' ').filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      lines.push(cur)
      cur = w
    } else cur = (cur + ' ' + w).trim()
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = kept[maxLines - 1].replace(/[.,;:\s]+$/, '').slice(0, max - 1) + '…'
    return kept
  }
  return lines
}

export interface CardInput {
  projectName: string
  title: string
  result: string
  metric?: M
  evidenceCount: number
  author?: string
}

export function buildCardSvg(c: CardInput): string {
  const W = 1200
  const H = 630
  const font = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
  const title = wrapText(c.title, 34, 3)
  const result = wrapText(c.result, 62, 3)
  let y = 190
  const out: string[] = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}">`)
  out.push(`<rect width="${W}" height="${H}" fill="#f6f4ef"/>`)
  out.push(`<text x="72" y="96" font-family="${font}" font-size="26" font-weight="600" fill="#6b675d">${esc(c.projectName)}</text>`)
  for (const line of title) {
    out.push(`<text x="72" y="${y}" font-family="${font}" font-size="56" font-weight="650" fill="#17160f">${esc(line)}</text>`)
    y += 68
  }
  y += 8
  for (const line of result) {
    out.push(`<text x="72" y="${y}" font-family="${font}" font-size="28" fill="#3d3b33">${esc(line)}</text>`)
    y += 40
  }
  if (c.metric) {
    const m = c.metric
    const unit = m.unit ? (m.unit === '%' ? '%' : ` ${m.unit}`) : ''
    const big = m.baseline !== undefined ? `${fmtNum(m.baseline)} → ${fmtNum(m.value)}${unit}` : `${fmtNum(m.value)}${unit}`
    out.push(`<line x1="72" y1="470" x2="1128" y2="470" stroke="#d9d5c9" stroke-width="2"/>`)
    out.push(`<text x="72" y="540" font-family="${font}" font-size="52" font-weight="650" fill="#17160f">${esc(big)}</text>`)
    const label = `${m.name} · ${m.verification === 'verified' ? 'Independently verified' : m.verification === 'measured' ? 'Measured' : 'Self-reported'}`
    out.push(`<text x="72" y="578" font-family="${font}" font-size="22" fill="#6b675d">${esc(label.slice(0, 80))}</text>`)
  }
  const foot = `${c.evidenceCount} evidence ${c.evidenceCount === 1 ? 'item' : 'items'}${c.author ? ` · ${c.author}` : ''}`
  out.push(`<text x="1128" y="578" text-anchor="end" font-family="${font}" font-size="22" fill="#6b675d">${esc(foot.slice(0, 60))}</text>`)
  out.push(`<text x="1128" y="96" text-anchor="end" font-family="${font}" font-size="26" font-weight="650" fill="#17160f">meridio</text>`)
  out.push('</svg>')
  return out.join('')
}
