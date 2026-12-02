import { useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { safeUrl, slugHandle } from '../lib/validate'
import { ConfirmDialog, useTitle, useToast } from '../components/ui'

export default function Settings() {
  useTitle('Settings')
  const { ws, setProfile, removeSample, importWorkspace, resetAll } = useStore()
  const toast = useToast()
  const { user, signOut } = useAuth()
  const p = ws.profile
  const [name, setName] = useState(p.name)
  const [handle, setHandle] = useState(p.handle)
  const [headline, setHeadline] = useState(p.headline)
  const [bio, setBio] = useState(p.bio)
  const [links, setLinks] = useState(p.links.map((l) => `${l.label} | ${l.url}`).join('\n'))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [reset, setReset] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const save = () => {
    const errs: Record<string, string> = {}
    const h = slugHandle(handle)
    if (handle && h !== handle) errs.handle = `Use lowercase letters, numbers, and hyphens only. Suggested: ${h || 'your-name'}`
    const parsed = links
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [a, ...r] = l.includes('|') ? l.split('|') : ['', l]
        return { label: a.trim(), url: safeUrl(r.join('|')) }
      })
    if (parsed.some((l) => !l.url)) errs.links = 'Every link must be a valid http or https address.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setProfile({
      ...p,
      name: name.trim(),
      handle: h,
      headline: headline.trim(),
      bio: bio.trim(),
      links: parsed.map((l) => ({ label: l.label, url: l.url! })),
      published: p.published && !!name.trim() && !!h,
    })
    toast('Profile saved')
  }

  const exportData = () => {
    const blob = new Blob([JSON.stringify(ws, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meridio-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const onImport = async (f?: File) => {
    if (!f) return
    if (f.size > 20 * 1024 * 1024) return toast('That file is too large to be a meridio export.', 'error')
    const err = importWorkspace(await f.text())
    if (err) toast(err, 'error')
    else toast('Import complete. Your workspace was replaced.')
    if (file.current) file.current.value = ''
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Settings</h1>
      </div>

      <section aria-labelledby="s-profile">
        <h2 id="s-profile">Profile</h2>
        <p className="muted small" style={{ margin: '6px 0 20px' }}>Shown on your public portfolio once you publish it.</p>
        <form
          className="fields"
          style={{ maxWidth: 560 }}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="fields two">
            <div className="field">
              <label htmlFor="s-name">Name</label>
              <input id="s-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="s-handle">Handle</label>
              <input id="s-handle" value={handle} onChange={(e) => setHandle(e.target.value)} aria-invalid={errors.handle ? true : undefined} autoComplete="off" />
              <p className="hint">Your public address will be /p/{slugHandle(handle) || 'handle'}</p>
              {errors.handle && <p className="err">{errors.handle}</p>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="s-headline">Headline</label>
            <input id="s-headline" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Full-stack developer building tools for home cooks" />
          </div>
          <div className="field">
            <label htmlFor="s-bio">About</label>
            <textarea id="s-bio" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s-links">Links</label>
            <textarea id="s-links" value={links} onChange={(e) => setLinks(e.target.value)} aria-invalid={errors.links ? true : undefined} />
            <p className="hint">One per line, as: Label | https://example.com</p>
            {errors.links && <p className="err">{errors.links}</p>}
          </div>
          <div>
            <button className="btn primary" type="submit">Save profile</button>
          </div>
        </form>
      </section>

      <section className="section" aria-labelledby="s-data">
        <h2 id="s-data">Your data</h2>
        <p className="muted small" style={{ margin: '6px 0 16px', maxWidth: '60ch' }}>
          Your workspace is saved to your account ({user?.email}) and available on any device you sign in from. Exporting a copy is still a good backup.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={exportData}>Export JSON</button>
          <button className="btn" onClick={() => file.current?.click()}>Import JSON</button>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Choose an export file" onChange={(e) => onImport(e.target.files?.[0])} />
          {ws.sample && <button className="btn" onClick={() => { removeSample(); toast('Sample data removed') }}>Remove sample data</button>}
          <button className="btn" onClick={() => void signOut()}>Sign out</button>
          <button className="btn danger" onClick={() => setReset(true)}>Delete everything</button>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>Importing replaces the current workspace.</p>
      </section>

      <section className="section" aria-labelledby="s-ai">
        <h2 id="s-ai">Writing</h2>
        <p className="muted small" style={{ marginTop: 6 }}>
          LinkedIn updates, resume bullets, and summaries are built from your records with templates. No AI provider is configured, and none is needed. Connecting one would happen on the server so the API key is never exposed in the browser.
        </p>
      </section>

      <ConfirmDialog
        open={reset}
        title="Delete everything?"
        body="All projects, accomplishments, evidence, measurements, and profile details in your account will be removed. Export first if you might want them back."
        confirm="Delete everything"
        onClose={() => setReset(false)}
        onConfirm={() => {
          resetAll()
          setName('')
          setHandle('')
          setHeadline('')
          setBio('')
          setLinks('')
          toast('Workspace cleared')
        }}
      />
    </div>
  )
}
