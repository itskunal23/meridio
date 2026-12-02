import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Accomplishment, Evidence, Metric, Profile, Project, Workspace } from './types'
import { emptyWorkspace, sanitizeWorkspace } from './workspace'
import { sampleData } from './sample'
import { api } from './api'
import { useAuth } from './auth'

const KEY = 'shipproof.workspace.v1'

export { emptyProfile, emptyWorkspace, sanitizeWorkspace } from './workspace'

/** Pre-account data from this browser, offered to a brand-new server workspace once. */
function loadLocal(): Workspace | null {
  try {
    const s = localStorage.getItem(KEY)
    return s ? sanitizeWorkspace(JSON.parse(s)) : null
  } catch {
    return null
  }
}

const isEmpty = (w: Workspace) => !w.projects.length && !w.accomplishments.length && !w.profile.name

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]
}

interface Store {
  ws: Workspace
  loaded: boolean
  saveError: string | null
  setProfile: (p: Profile) => void
  saveProject: (p: Project) => void
  deleteProject: (id: string) => void
  saveAccomplishment: (a: Accomplishment) => void
  deleteAccomplishment: (id: string) => void
  saveEvidence: (e: Evidence) => void
  deleteEvidence: (id: string) => void
  saveMetric: (m: Metric) => void
  deleteMetric: (id: string) => void
  loadSample: () => void
  removeSample: () => void
  importWorkspace: (json: string) => string | null
  resetAll: () => void
}

const Ctx = createContext<Store | null>(null)

/** Remounts per account so one user's workspace state can never carry over to the next. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const email = useAuth().user?.email
  return <WorkspaceProvider key={email ?? ''} email={email}>{children}</WorkspaceProvider>
}

function WorkspaceProvider({ email, children }: { email?: string; children: ReactNode }) {
  const [ws, setWs] = useState<Workspace>(emptyWorkspace)
  const [loaded, setLoaded] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const rev = useRef(0)
  const skipSave = useRef(true) // the state that was just loaded needs no write-back
  const failed = useRef(false)

  useEffect(() => {
    if (!email) return
    let cancelled = false
    api<{ rev: number; workspace: Workspace }>('/workspace')
      .then((r) => {
        if (cancelled) return
        rev.current = r.rev
        const local = r.rev === 0 && isEmpty(r.workspace) ? loadLocal() : null
        if (local && !isEmpty(local)) skipSave.current = false // push the migrated data up
        setWs(local && !isEmpty(local) ? local : r.workspace)
        setSaveError(null)
        setLoaded(true)
      })
      .catch((e: Error) => !cancelled && setSaveError(`Could not load your workspace. ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [email])

  // Debounced write-through. Stops after a failure so a stale view never overwrites newer server data.
  useEffect(() => {
    if (!loaded) return
    if (skipSave.current) {
      skipSave.current = false
      return
    }
    if (failed.current) return
    const t = setTimeout(() => {
      api<{ rev: number }>('/workspace', { method: 'PUT', body: { rev: rev.current, workspace: ws } })
        .then((r) => {
          rev.current = r.rev
          setSaveError(null)
        })
        .catch((e: Error) => {
          failed.current = (e as { status?: number }).status === 409 && !/address/.test(e.message)
          setSaveError(`Recent changes are not saved. ${e.message}`)
        })
    }, 400)
    return () => clearTimeout(t)
  }, [ws, loaded])

  const touch = <K extends keyof Workspace>(k: K, fn: (v: Workspace[K]) => Workspace[K]) =>
    setWs((w) => ({ ...w, [k]: fn(w[k]) }))

  const saveProject = useCallback((p: Project) => touch('projects', (l) => upsert(l, p)), [])
  const store = useMemo<Store>(
    () => ({
      ws,
      loaded,
      saveError,
      setProfile: (p) => setWs((w) => ({ ...w, profile: p })),
      saveProject,
      deleteProject: (id) =>
        setWs((w) => ({
          ...w,
          projects: w.projects.filter((x) => x.id !== id),
          accomplishments: w.accomplishments.filter((x) => x.projectId !== id),
          evidence: w.evidence.filter((x) => x.projectId !== id),
          metrics: w.metrics.filter((x) => x.projectId !== id),
        })),
      saveAccomplishment: (a) => touch('accomplishments', (l) => upsert(l, a)),
      deleteAccomplishment: (id) =>
        setWs((w) => ({
          ...w,
          accomplishments: w.accomplishments.filter((x) => x.id !== id),
          evidence: w.evidence.filter((x) => x.accomplishmentId !== id),
          metrics: w.metrics.map((m) => (m.accomplishmentId === id ? { ...m, accomplishmentId: undefined } : m)),
        })),
      saveEvidence: (e) => touch('evidence', (l) => upsert(l, e)),
      deleteEvidence: (id) => touch('evidence', (l) => l.filter((x) => x.id !== id)),
      saveMetric: (m) => touch('metrics', (l) => upsert(l, m)),
      deleteMetric: (id) => touch('metrics', (l) => l.filter((x) => x.id !== id)),
      loadSample: () =>
        setWs((w) => {
          if (w.projects.some((p) => p.id.startsWith('sample-'))) return w
          const s = sampleData()
          return {
            ...w,
            sample: true,
            projects: [...s.projects, ...w.projects],
            accomplishments: [...s.accomplishments, ...w.accomplishments],
            evidence: [...s.evidence, ...w.evidence],
            metrics: [...s.metrics, ...w.metrics],
          }
        }),
      removeSample: () =>
        setWs((w) => {
          const keep = <T extends { id: string }>(l: T[]) => l.filter((x) => !x.id.startsWith('sample-'))
          const projects = keep(w.projects)
          const ids = new Set(projects.map((p) => p.id))
          return {
            ...w,
            sample: false,
            projects,
            accomplishments: keep(w.accomplishments).filter((a) => ids.has(a.projectId)),
            evidence: keep(w.evidence).filter((e) => ids.has(e.projectId)),
            metrics: keep(w.metrics).filter((m) => ids.has(m.projectId)),
          }
        }),
      importWorkspace: (json) => {
        try {
          const next = sanitizeWorkspace(JSON.parse(json))
          if (!next) return 'This file is not a meridio export.'
          setWs(next)
          return null
        } catch {
          return 'This file is not valid JSON.'
        }
      },
      resetAll: () => setWs(emptyWorkspace()),
    }),
    [ws, loaded, saveError, saveProject],
  )

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}

export const blankProject = (id: string, now: string): Project => ({
  id,
  name: '',
  description: '',
  problem: '',
  users: '',
  status: 'building',
  stack: [],
  links: [],
  milestones: [],
  decisions: [],
  records: [],
  limitations: [],
  public: false,
  createdAt: now,
  updatedAt: now,
})
