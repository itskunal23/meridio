import { useState } from 'react'
import { useStore } from '../lib/store'
import { today, uid } from '../lib/format'
import { safeUrl } from '../lib/validate'
import { Dialog, useToast } from './ui'

export interface ParsedLine {
  title: string
  url?: string
}

/** One accomplishment per line. Bullets are stripped, and the first http(s) link on a line becomes its evidence. */
export function parseNotes(text: string): ParsedLine[] {
  const out: ParsedLine[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()
    if (!line) continue
    const m = line.match(/https?:\/\/\S+/)
    const url = m ? (safeUrl(m[0].replace(/[),.;]+$/, '')) ?? undefined) : undefined
    const title = (m ? line.replace(m[0], '') : line).replace(/\s+/g, ' ').replace(/[\s:()-]+$/, '').trim()
    if (title) out.push({ title: title.length > 120 ? `${title.slice(0, 117).trimEnd()}...` : title, url })
  }
  return out.slice(0, 100)
}

/** Turns pasted notes, pull request titles, or commit messages into private draft entries to refine later. */
export function ImportNotes({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ws, saveAccomplishment, saveEvidence } = useStore()
  const toast = useToast()
  const [text, setText] = useState('')
  const [pid, setPid] = useState(ws.projects[0]?.id ?? '')
  const lines = parseNotes(text)

  const submit = () => {
    if (!lines.length || !pid) return
    const now = new Date().toISOString()
    for (const l of lines) {
      const id = uid()
      saveAccomplishment({ id, projectId: pid, title: l.title, date: today(), problem: '', action: l.title, why: '', result: '', how: '', lessons: '', public: false, createdAt: now, updatedAt: now })
      if (l.url) saveEvidence({ id: uid(), projectId: pid, accomplishmentId: id, kind: 'link', title: 'Source link', url: l.url, note: '', public: false, createdAt: now })
    }
    toast(`Added ${lines.length} private ${lines.length === 1 ? 'entry' : 'entries'}. Add the result and numbers to each one.`)
    setText('')
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Import from your notes"
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit} disabled={!lines.length || !pid}>
            Add {lines.length || ''} {lines.length === 1 ? 'entry' : 'entries'}
          </button>
        </>
      }
    >
      <div className="fields">
        <p className="hint">Paste one accomplishment per line: pull request titles, commit messages, or your own notes. A link on a line is attached as evidence. Nothing leaves this browser.</p>
        <div className="field">
          <label htmlFor="im-text">Your notes</label>
          <textarea id="im-text" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Fix checkout retries https://github.com/acme/shop/pull/128\nCut p95 page load from 3.1s to 1.8s'} />
        </div>
        <div className="field">
          <label htmlFor="im-proj">Project</label>
          <select id="im-proj" value={pid} onChange={(e) => setPid(e.target.value)}>
            {ws.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {lines.length > 0 && <p className="hint">{lines.length} {lines.length === 1 ? 'entry' : 'entries'} found. They are saved as private drafts.</p>}
      </div>
    </Dialog>
  )
}
