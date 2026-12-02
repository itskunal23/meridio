import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { blankProject, useStore } from '../lib/store'
import { plural, uid } from '../lib/format'
import { STATUS_LABEL } from '../lib/labels'
import { Empty, useTitle } from '../components/ui'
import { FormDialog } from '../components/FormDialog'
import type { ProjectStatus } from '../lib/types'

export default function Projects() {
  useTitle('Projects')
  const { ws, saveProject, loadSample } = useStore()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const [open, setOpen] = useState(params.get('new') === '1')
  const close = () => {
    setOpen(false)
    if (params.has('new')) setParams({}, { replace: true })
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">Everything you build lives under a project: its milestones, decisions, evidence, and results.</p>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Plus aria-hidden /> New project
          </button>
        </div>
      </div>

      {ws.projects.length === 0 ? (
        <Empty
          title="No projects yet"
          action={
            <button className="link-btn small" onClick={loadSample}>
              Load a sample project
            </button>
          }
        >
          A project is anything you built or are building. Start with one.
        </Empty>
      ) : (
        <ul className="rows">
          {ws.projects.map((p) => {
            const n = ws.accomplishments.filter((a) => a.projectId === p.id).length
            return (
              <li key={p.id}>
                <Link to={`/app/projects/${p.id}`} className="row-link" viewTransition>
                  <div>
                    <div className="row-title">{p.name}</div>
                    {p.description && (
                      <p className="muted small" style={{ marginTop: 2 }}>
                        {p.description}
                      </p>
                    )}
                    <div className="row-meta">
                      <span>{STATUS_LABEL[p.status]}</span>
                      <span>{plural(n, 'accomplishment')}</span>
                      {p.public && <span>Public</span>}
                    </div>
                  </div>
                  <div className="stack" aria-label="Stack">
                    {p.stack.slice(0, 4).map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <FormDialog
        key={String(open)}
        open={open}
        onClose={close}
        title="New project"
        submitLabel="Create project"
        initial={{ name: '', description: '', status: 'building' }}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'description', label: 'One-line description', hint: 'What it is, in a sentence.' },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            options: (Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] })),
          },
        ]}
        onSubmit={(v) => {
          const now = new Date().toISOString()
          const id = uid()
          saveProject({ ...blankProject(id, now), name: v.name, description: v.description, status: v.status as ProjectStatus })
          nav(`/app/projects/${id}`)
        }}
      />
    </div>
  )
}
