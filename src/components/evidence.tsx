import { useRef, useState } from 'react'
import { ExternalLink, ImagePlus, Link2, Trash2 } from 'lucide-react'
import type { Evidence, EvidenceKind } from '../lib/types'
import { EVIDENCE_LABEL } from '../lib/labels'
import { MAX_IMAGE_BYTES, readImage, safeUrl } from '../lib/validate'
import { uid } from '../lib/format'
import { Switch, useToast } from './ui'

export type EvidenceDraft = Omit<Evidence, 'projectId' | 'accomplishmentId' | 'createdAt'>

export function EvidenceList({
  items,
  onRemove,
  onTogglePublic,
}: {
  items: EvidenceDraft[]
  onRemove: (id: string) => void
  onTogglePublic?: (id: string, v: boolean) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  if (!items.length) return null
  return (
    <ul className="rows" aria-label="Attached evidence">
      {items.map((e) => (
        <li key={e.id} className="ev-item">
         <div className="ev-row">
          {e.dataUrl ? (
            <button type="button" className="ev-thumb-btn" aria-expanded={open === e.id} aria-label={`${open === e.id ? 'Collapse' : 'Expand'} image: ${e.title}`} onClick={() => setOpen(open === e.id ? null : e.id)}>
              <img className="ev-thumb" src={e.dataUrl} alt="" width={56} height={42} />
            </button>
          ) : (
            <span className="ev-thumb ev-icon" aria-hidden><Link2 size={18} /></span>
          )}
          <div className="ev-main">
            <div className="ev-title">
              {e.url ? (
                <a href={e.url} target="_blank" rel="noopener noreferrer">
                  {e.title}
                  <ExternalLink size={12} aria-hidden style={{ marginLeft: 4, verticalAlign: '-1px' }} />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                e.title
              )}
            </div>
            <div className="muted small">
              {EVIDENCE_LABEL[e.kind]}
              {e.note ? `. ${e.note}` : ''}
            </div>
          </div>
          {onTogglePublic && <Switch checked={e.public} onChange={(v) => onTogglePublic(e.id, v)} label={e.public ? 'Public' : 'Private'} />}
          <button type="button" className="btn ghost icon-btn" onClick={() => onRemove(e.id)} aria-label={`Remove ${e.title}`}>
            <Trash2 size={16} aria-hidden />
          </button>
         </div>
         {e.dataUrl && (
           <div className="ev-expand" data-open={open === e.id}>
             <div>
               <img src={e.dataUrl} alt={e.title} />
             </div>
           </div>
         )}
        </li>
      ))}
    </ul>
  )
}

export function EvidenceAdder({ onAdd }: { onAdd: (e: EvidenceDraft) => void }) {
  const [kind, setKind] = useState<EvidenceKind>('link')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [image, setImage] = useState<{ dataUrl: string; name: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const toast = useToast()

  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    const r = await readImage(f)
    setBusy(false)
    if (!r.ok) {
      setError(r.error)
      if (file.current) file.current.value = ''
      return
    }
    setError('')
    setImage({ dataUrl: r.dataUrl, name: f.name })
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''))
    setKind('screenshot')
  }

  const add = () => {
    const safe = url.trim() ? safeUrl(url) : null
    if (url.trim() && !safe) return setError('Enter a valid http or https link.')
    if (!safe && !image && !note.trim()) return setError('Add a link, attach an image, or describe the evidence in the note.')
    const t = title.trim() || (safe ? new URL(safe).hostname : image?.name ?? '')
    if (!t) return setError('Give the evidence a short title.')
    onAdd({ id: uid(), kind, title: t, url: safe ?? undefined, dataUrl: image?.dataUrl, note: note.trim(), public: false })
    setTitle('')
    setUrl('')
    setNote('')
    setImage(null)
    setError('')
    if (file.current) file.current.value = ''
    toast('Evidence added')
  }

  return (
    <div className="ev-add" role="group" aria-label="Add evidence">
      <div className="fields two">
        <div className="field">
          <label htmlFor="ev-url">Link</label>
          <input
            id="ev-url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value)
              setError('')
            }}
            placeholder="Pull request, deploy log, dashboard"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="ev-kind">Type</label>
          <select id="ev-kind" value={kind} onChange={(e) => setKind(e.target.value as EvidenceKind)}>
            {Object.entries(EVIDENCE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="fields two">
        <div className="field">
          <label htmlFor="ev-title">Title (optional)</label>
          <input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sentry error rate, last 14 days" />
        </div>
        <div className="field">
          <label htmlFor="ev-note">Note (optional)</label>
          <input id="ev-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="ev-actions">
        <button type="button" className="btn" onClick={() => file.current?.click()} disabled={busy}>
          <ImagePlus aria-hidden />
          {image ? 'Replace image' : 'Attach image'}
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => pick(e.target.files?.[0])}
          aria-label="Choose an image file"
        />
        {image && (
          <span className="small muted ev-picked">
            <img src={image.dataUrl} alt="" width={32} height={24} />
            {image.name}
          </span>
        )}
        <button type="button" className="btn primary" onClick={add}>
          Add evidence
        </button>
      </div>
      <p className="hint">PNG, JPEG, WebP, or GIF up to {Math.round(MAX_IMAGE_BYTES / 1024)} KB. Images stay in this browser.</p>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
