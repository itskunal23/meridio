import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { blankProject, useStore } from '../lib/store'
import { today, uid } from '../lib/format'
import { clearDraft, loadDraft, saveDraft, type Draft } from '../lib/draft'
import { Dialog, FieldError, useToast } from './ui'

interface Ctx {
  open: (opts?: { projectId?: string }) => void
}
const QuickCtx = createContext<Ctx>({ open: () => {} })
export const useQuickCapture = () => useContext(QuickCtx)

export function QuickCaptureProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ projectId?: string } | null>(null)
  const open = useCallback((opts?: { projectId?: string }) => setState(opts ?? {}), [])
  return (
    <QuickCtx.Provider value={{ open }}>
      {children}
      <Dialog open={state !== null} onClose={() => setState(null)} title="Capture accomplishment">
        {state !== null && <QuickForm projectId={state.projectId} onDone={() => setState(null)} />}
      </Dialog>
    </QuickCtx.Provider>
  )
}

/** A button that opens quick capture. Used wherever the app says "Capture", so it always behaves the same. */
export function CaptureButton({ projectId, className = 'btn primary', children }: { projectId?: string; className?: string; children?: ReactNode }) {
  const { open } = useQuickCapture()
  return (
    <button type="button" className={className} onClick={() => open({ projectId })}>
      {children ?? (
        <>
          <Plus aria-hidden /> Capture
        </>
      )}
    </button>
  )
}

/** First sentence, trimmed to a readable title. The full text is kept as the description. */
function titleFrom(text: string) {
  const first = text.split(/(?<=[.!?])\s|\n/)[0].replace(/[.!?]+$/, '').trim()
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}...` : first
}

function QuickForm({ projectId, onDone }: { projectId?: string; onDone: () => void }) {
  const { ws, saveProject, saveAccomplishment, deleteAccomplishment } = useStore()
  const nav = useNavigate()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft>(() => {
    const d = loadDraft()
    const last = [...ws.accomplishments].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]?.projectId
    const pid = projectId ?? (ws.projects.some((p) => p.id === d.projectId) ? d.projectId : last)
    return { ...d, projectId: ws.projects.some((p) => p.id === pid) ? pid : (ws.projects[0]?.id ?? '') }
  })
  const [newProject, setNewProject] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const needsProject = ws.projects.length === 0
  const restored = useState(() => !!(draft.title || draft.action))[0]
  const [savedHint, setSavedHint] = useState(false)

  const set = (p: Partial<Draft>) => {
    const next = { ...draft, ...p }
    setDraft(next)
    saveDraft(next)
    setSavedHint(!!(next.title.trim() || next.action.trim()))
  }

  const submit = () => {
    const errs: Record<string, string> = {}
    const sentence = (draft.action.trim() || draft.title.trim())
    if (!sentence) errs.action = 'Write one sentence about what you accomplished.'
    if (needsProject && !newProject.trim()) errs.project = 'Name the project this belongs to.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const now = new Date().toISOString()
    let pid = draft.projectId
    if (needsProject) {
      pid = uid()
      saveProject({ ...blankProject(pid, now), name: newProject.trim() })
    }
    const id = uid()
    saveAccomplishment({
      id,
      projectId: pid,
      title: draft.title.trim() || titleFrom(sentence),
      date: today(),
      problem: draft.problem.trim(),
      action: sentence,
      why: draft.why.trim(),
      result: draft.result.trim(),
      how: draft.how.trim(),
      lessons: draft.lessons.trim(),
      public: false,
      createdAt: now,
      updatedAt: now,
    })
    clearDraft()
    toast('Added to your record. Add evidence and detail any time.', 'ok', { label: 'Undo', onClick: () => deleteAccomplishment(id) })
    onDone()
  }

  return (
    <form
      className="fields"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
      }}
    >
      {restored && <p className="hint">Restored your unsaved draft.</p>}
      {needsProject ? (
        <div className="field">
          <label htmlFor="qc-project">Project name</label>
          <input id="qc-project" value={newProject} onChange={(e) => setNewProject(e.target.value)} />
          <FieldError id="qc-project-e" message={errors.project} />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="qc-project">Project</label>
          <select id="qc-project" value={draft.projectId} onChange={(e) => set({ projectId: e.target.value })}>
            {ws.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="qc-action">What did you accomplish?</label>
        <textarea
          id="qc-action"
          rows={3}
          value={draft.action || draft.title}
          onChange={(e) => set({ action: e.target.value, title: '' })}
          placeholder="Reduced checkout failures by fixing how retries are handled."
          autoFocus
          aria-invalid={errors.action ? true : undefined}
          aria-describedby={errors.action ? 'qc-action-e' : 'qc-action-h'}
        />
        <FieldError id="qc-action-e" message={errors.action} />
      </div>
      <p className="hint" id="qc-action-h" aria-live="polite">{savedHint ? 'Draft saved. ' : ''}Private by default. Add the problem, result, evidence, and numbers next, whenever you are ready.</p>
      <div className="qc-actions">
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            onDone()
            nav(`/app/capture${draft.projectId ? `?project=${draft.projectId}` : ''}`)
          }}
        >
          Add detail now
        </button>
        <span className="qc-spacer" />
        <button type="submit" className="btn primary">
          Save
        </button>
      </div>
    </form>
  )
}
