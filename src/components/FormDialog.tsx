import { useState } from 'react'
import { Dialog } from './ui'

export interface FieldSpec {
  key: string
  label: string
  type?: 'text' | 'textarea' | 'date' | 'select'
  options?: { value: string; label: string }[]
  required?: boolean
  placeholder?: string
  hint?: string
  validate?: (v: string) => string | null
}

/** Small controlled form in a dialog. Remount (via key) to reset it with new initial values. */
export function FormDialog({
  open,
  onClose,
  title,
  fields,
  initial,
  submitLabel = 'Save',
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  title: string
  fields: FieldSpec[]
  initial: Record<string, string>
  submitLabel?: string
  onSubmit: (v: Record<string, string>) => void
}) {
  const [v, setV] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = () => {
    const errs: Record<string, string> = {}
    for (const f of fields) {
      const val = (v[f.key] ?? '').trim()
      if (f.required && !val) errs[f.key] = `${f.label} is required.`
      else if (val && f.validate) {
        const m = f.validate(val)
        if (m) errs[f.key] = m
      }
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSubmit(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])))
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={submit}>
            {submitLabel}
          </button>
        </>
      }
    >
      <form
        className="fields"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {fields.map((f, i) => {
          const id = `fd-${f.key}`
          const common = {
            id,
            value: v[f.key] ?? '',
            placeholder: f.placeholder,
            autoFocus: i === 0,
            'aria-invalid': errors[f.key] ? (true as const) : undefined,
            'aria-describedby': errors[f.key] ? `${id}-e` : f.hint ? `${id}-h` : undefined,
          }
          const set = (x: string) => setV((s) => ({ ...s, [f.key]: x }))
          return (
            <div className="field" key={f.key}>
              <label htmlFor={id}>{f.label}</label>
              {f.type === 'textarea' ? (
                <textarea {...common} rows={3} onChange={(e) => set(e.target.value)} />
              ) : f.type === 'select' ? (
                <select {...common} onChange={(e) => set(e.target.value)}>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input {...common} type={f.type === 'date' ? 'date' : 'text'} onChange={(e) => set(e.target.value)} />
              )}
              {f.hint && !errors[f.key] && (
                <p className="hint" id={`${id}-h`}>
                  {f.hint}
                </p>
              )}
              {errors[f.key] && (
                <p className="err" id={`${id}-e`}>
                  {errors[f.key]}
                </p>
              )}
            </div>
          )
        })}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
