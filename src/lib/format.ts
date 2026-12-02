export const uid = () => crypto.randomUUID()

export const today = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!iso) return ''
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', opts)
}

export const fmtMonth = (iso: string) => fmtDate(iso, { month: 'long', year: 'numeric' })

export const fmtNum = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)

export function fmtPeriod(a: string, b: string) {
  if (!a && !b) return 'Not recorded'
  if (a && b && a !== b) return `${fmtDate(a)} to ${fmtDate(b)}`
  return fmtDate(a || b)
}

export function relative(iso: string) {
  const t = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const days = Math.round((startOfToday.getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days} days ago`
  return fmtDate(iso)
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
