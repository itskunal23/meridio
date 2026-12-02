const ALLOWED_IMAGE = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
export const MAX_IMAGE_BYTES = 600 * 1024

/** Returns a normalised http(s) URL or null. Rejects javascript:, data:, and anything unparsable. */
export function safeUrl(input: string | undefined | null): string | null {
  if (!input) return null
  const raw = input.trim()
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  try {
    const u = new URL(withScheme)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (!u.hostname.includes('.') && u.hostname !== 'localhost') return null
    return u.toString()
  } catch {
    return null
  }
}

export function isSafeImageDataUrl(v: unknown): v is string {
  return typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)
}

function sniff(bytes: Uint8Array): string | null {
  const eq = (sig: number[], off = 0) => sig.every((b, i) => bytes[off + i] === b)
  if (eq([0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  if (eq([0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (eq([0x47, 0x49, 0x46, 0x38])) return 'image/gif'
  if (eq([0x52, 0x49, 0x46, 0x46]) && eq([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp'
  return null
}

export type ImageResult = { ok: true; dataUrl: string } | { ok: false; error: string }

/** Checks declared type, size, and the file's real magic bytes before anything is stored. */
export async function readImage(file: File): Promise<ImageResult> {
  if (!ALLOWED_IMAGE.has(file.type)) return { ok: false, error: 'Use a PNG, JPEG, WebP, or GIF image.' }
  if (file.size > MAX_IMAGE_BYTES)
    return {
      ok: false,
      error: `Images must be under ${Math.round(MAX_IMAGE_BYTES / 1024)} KB. This one is ${Math.round(file.size / 1024)} KB.`,
    }
  const buf = new Uint8Array(await file.arrayBuffer())
  const real = sniff(buf)
  if (!real || real !== file.type) return { ok: false, error: 'The file contents do not match an image of that type.' }
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return { ok: true, dataUrl: `data:${real};base64,${btoa(bin)}` }
}

export function slugHandle(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

/** What is still missing before a metric can claim its verification level. */
export function metricProblems(m: {
  verification: string
  method: string
  source: string
  sourceUrl?: string
  verifiedBy?: string
  periodStart: string
  periodEnd: string
}): string[] {
  const out: string[] = []
  if (m.periodStart && m.periodEnd && m.periodStart > m.periodEnd) out.push('The period ends before it starts.')
  if (m.verification === 'measured' || m.verification === 'verified') {
    if (!m.method.trim()) out.push('Describe how you measured it.')
    if (!m.source.trim() && !m.sourceUrl?.trim()) out.push('Name the tool, log, or report the number came from.')
  }
  if (m.verification === 'verified' && !m.verifiedBy?.trim()) out.push('Say who confirmed it.')
  return out
}
