import type { Accomplishment, Evidence, Metric, Profile, Project, Workspace } from './types'
import { isSafeImageDataUrl, safeUrl } from './validate'

export const emptyProfile: Profile = { name: '', handle: '', headline: '', bio: '', links: [], published: false }

export const emptyWorkspace = (): Workspace => ({
  version: 1,
  profile: { ...emptyProfile },
  projects: [],
  accomplishments: [],
  evidence: [],
  metrics: [],
  sample: false,
})

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Rebuilds a workspace from untrusted JSON (storage or import) and drops anything unsafe. */
export function sanitizeWorkspace(raw: unknown): Workspace | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.version !== 1) return null
  const p = (r.profile ?? {}) as Partial<Profile>
  const cleanLinks = (l: unknown) =>
    arr<{ label?: unknown; url?: unknown }>(l)
      .map((x) => ({ label: str(x?.label), url: safeUrl(str(x?.url)) ?? '' }))
      .filter((x) => x.url)
  const projects = arr<Project>(r.projects)
    .filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string')
    .map((x) => ({
      ...x,
      stack: arr<string>(x.stack).filter((s) => typeof s === 'string'),
      links: cleanLinks(x.links),
      milestones: arr<Project['milestones'][number]>(x.milestones),
      decisions: arr<Project['decisions'][number]>(x.decisions),
      records: arr<Project['records'][number]>(x.records).map((rec) => ({ ...rec, url: safeUrl(rec.url) ?? undefined })),
      limitations: arr<Project['limitations'][number]>(x.limitations),
    }))
  const ids = new Set(projects.map((x) => x.id))
  const accomplishments = arr<Accomplishment>(r.accomplishments).filter((x) => x && ids.has(x.projectId) && typeof x.id === 'string')
  const evidence = arr<Evidence>(r.evidence)
    .filter((x) => x && ids.has(x.projectId) && typeof x.id === 'string')
    .map((x) => ({
      ...x,
      url: safeUrl(x.url) ?? undefined,
      dataUrl: isSafeImageDataUrl(x.dataUrl) ? x.dataUrl : undefined,
    }))
  const metrics = arr<Metric>(r.metrics)
    .filter((x) => x && ids.has(x.projectId) && typeof x.id === 'string' && Number.isFinite(x.value))
    .map((x) => ({ ...x, sourceUrl: safeUrl(x.sourceUrl) ?? undefined }))
  return {
    version: 1,
    profile: {
      name: str(p.name),
      handle: str(p.handle),
      headline: str(p.headline),
      bio: str(p.bio),
      links: cleanLinks(p.links),
      published: p.published === true,
    },
    projects,
    accomplishments,
    evidence,
    metrics,
    sample: r.sample === true,
  }
}
