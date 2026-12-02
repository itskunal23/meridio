const KEY = 'shipproof.draft.v1'

/** Text fields of an in-progress capture. Evidence files are not stored in drafts. */
export interface Draft {
  projectId: string
  title: string
  problem: string
  action: string
  why: string
  result: string
  how: string
  lessons: string
}

export const emptyDraft = (): Draft => ({ projectId: '', title: '', problem: '', action: '', why: '', result: '', how: '', lessons: '' })

const TEXT_KEYS: (keyof Draft)[] = ['title', 'problem', 'action', 'why', 'result', 'how', 'lessons']

export const isEmptyDraft = (d: Draft) => TEXT_KEYS.every((k) => !d[k].trim())

export function parseDraft(raw: string | null): Draft {
  const base = emptyDraft()
  if (!raw) return base
  try {
    const v = JSON.parse(raw) as Record<string, unknown>
    for (const k of Object.keys(base) as (keyof Draft)[]) if (typeof v[k] === 'string') base[k] = (v[k] as string).slice(0, 5000)
  } catch {
    /* a corrupt draft is not worth keeping */
  }
  return base
}

export function loadDraft(): Draft {
  try {
    return parseDraft(localStorage.getItem(KEY))
  } catch {
    return emptyDraft()
  }
}

/** Saves the draft, or removes it when there is nothing worth keeping. */
export function saveDraft(d: Draft) {
  try {
    if (isEmptyDraft(d)) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    /* storage full or blocked: the draft is a convenience, so fail quietly */
  }
}

export const clearDraft = () => saveDraft(emptyDraft())
