import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, CircleAlert, CircleDashed, Gauge, ShieldCheck, X } from 'lucide-react'
import type { Part } from '../lib/select'
import type { Verification } from '../lib/types'
import { VERIFICATION_LABEL, VERIFICATION_SHORT } from '../lib/labels'

/* Document title */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | meridio` : 'meridio'
  }, [title])
}

/* Toasts */
type Kind = 'ok' | 'error'
export interface ToastAction {
  label: string
  onClick: () => void
}
const ToastCtx = createContext<(msg: string, kind?: Kind, action?: ToastAction) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: Kind; action?: ToastAction }[]>([])
  const n = useRef(0)
  const push = useCallback((msg: string, kind: Kind = 'ok', action?: ToastAction) => {
    const id = ++n.current
    setItems((l) => [...l.slice(-2), { id, msg, kind, action }])
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : action ? 7000 : 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast" data-kind={t.kind}>
            {t.kind === 'error' ? <CircleAlert aria-hidden /> : <Check aria-hidden />}
            <span>{t.msg}</span>
            {t.action && (
              <button
                type="button"
                className="link-btn small"
                onClick={() => {
                  t.action?.onClick()
                  setItems((l) => l.filter((x) => x.id !== t.id))
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/* Remember where the user last pressed so dialogs can grow from that point. */
const lastPointer = { x: 0, y: 0 }
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPointer.x = e.clientX
      lastPointer.y = e.clientY
    },
    true,
  )
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      const r = d.getBoundingClientRect()
      d.style.setProperty('--ox', `${lastPointer.x - r.left}px`)
      d.style.setProperty('--oy', `${lastPointer.y - r.top}px`)
    } else if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="dlg"
      style={wide ? { width: 'min(760px, calc(100vw - 24px))' } : undefined}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <>
          <div className="dlg-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="btn ghost icon-btn" onClick={onClose} aria-label="Close">
              <X aria-hidden />
            </button>
          </div>
          <div className="dlg-body">{children}</div>
          {footer && <div className="dlg-foot">{footer}</div>}
        </>
      )}
    </dialog>
  )
}

const VERIFY_ICON = { 'self-reported': CircleDashed, measured: Gauge, verified: ShieldCheck }

export function Verify({ level, short }: { level: Verification; short?: boolean }) {
  const I = VERIFY_ICON[level]
  return (
    <span className="verify" data-level={level}>
      <I aria-hidden />
      {short ? VERIFICATION_SHORT[level] : VERIFICATION_LABEL[level]}
    </span>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span className="track" aria-hidden />
      {label}
    </button>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null
    if (next === null) return
    e.preventDefault()
    const t = tabs[(next + tabs.length) % tabs.length]
    onChange(t.id)
    requestAnimationFrame(() => document.getElementById(`tab-${t.id}`)?.focus())
  }
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          aria-controls={`panel-${t.id}`}
          tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => move(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function MissingEvidence() {
  return (
    <span className="flag">
      <CircleAlert aria-hidden />
      No evidence
    </span>
  )
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  const toast = useToast()
  return (
    <button
      type="button"
      className="btn sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 1600)
        } catch {
          toast('Copy was blocked by the browser. Select the text and copy it manually.', 'error')
        }
      }}
    >
      {done ? <Check aria-hidden /> : null}
      {done ? 'Copied' : label}
    </button>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirm,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  body: string
  confirm: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn" onClick={onClose} autoFocus>
            Cancel
          </button>
          <button
            className="btn primary"
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirm}
          </button>
        </>
      }
    >
      <p>{body}</p>
    </Dialog>
  )
}

/**
 * Checklist of which parts of a record exist. It names what is there and what could still be added.
 * There is no percentage and no bar: the record is useful at any stage.
 */
export function Completeness({ parts, onlyMissing }: { parts: Part[]; onlyMissing?: boolean }) {
  const done = parts.filter((p) => p.done).length
  const missing = parts.filter((p) => !p.done)
  if (onlyMissing) {
    return missing.length === 0 ? <span className="muted small">Fully documented</span> : <span className="muted small">Could add: {missing.map((m) => m.label.toLowerCase()).join(', ')}</span>
  }
  return (
    <div className="parts">
      <p className="small" style={{ color: 'var(--ink)', fontWeight: 500 }} aria-live="polite">
        {done} of {parts.length} parts documented
      </p>
      <ul>
        {parts.map((p) => (
          <li key={p.key} data-done={p.done}>
            {p.done ? <Check aria-hidden /> : <CircleDashed aria-hidden />}
            <span>{p.label}</span>
            <span className="sr-only">{p.done ? ', documented' : ', not yet added'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="err" id={id}>
      {message}
    </p>
  ) : null
}
