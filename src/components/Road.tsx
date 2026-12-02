import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { fmtDate } from '../lib/format'

export interface RoadItem {
  id: string
  kind: 'milestone' | 'accomplishment'
  title: string
  date: string
  note: string
  to?: string
}

const ROW = 84
const XS = [12, 32]

/**
 * Project history drawn as one path with a node per entry. The path draws once on first render.
 * An entry passed as `freshId` settles into place after the path arrives, so a newly saved
 * accomplishment visibly joins the history. The list is the real content; the SVG is decoration.
 */
export function Road({
  items,
  freshId,
  onEdit,
  onDelete,
}: {
  items: RoadItem[]
  freshId?: string | null
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const sorted = [...items].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.kind === 'milestone' ? -1 : 1))
  const ageOf = (i: number) => (sorted.length > 1 ? (sorted.length - 1 - i) / (sorted.length - 1) : 0)
  const pts = sorted.map((_, i) => ({ x: XS[i % 2], y: i * ROW + 14 }))
  let d = pts.length ? `M${pts[0].x} ${pts[0].y}` : ''
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    d += ` C${a.x} ${a.y + ROW / 2} ${b.x} ${b.y - ROW / 2} ${b.x} ${b.y}`
  }
  return (
    <div className="road" style={{ ['--road-row' as string]: `${ROW}px` }}>
      <svg className="road-svg" viewBox={`0 0 48 ${Math.max(pts.length, 1) * ROW}`} preserveAspectRatio="xMinYMin meet" aria-hidden>
        {pts.length > 1 && <path className="road-path" d={d} pathLength={1} />}
        {pts.map((p, i) => (
          <circle
            key={sorted[i].id}
            className={`road-node${i === pts.length - 1 ? ' last' : ''}${sorted[i].kind === 'accomplishment' ? ' acc' : ''}${sorted[i].id === freshId ? ' fresh' : ''}`}
            style={{ ['--i' as string]: i }}
            cx={p.x}
            cy={p.y}
            r={(sorted[i].kind === 'accomplishment' ? 7 : 5.5) - ageOf(i) * 1.5}
          />
        ))}
      </svg>
      <ol>
        {sorted.map((m, i) => (
          <li key={m.id} className={m.id === freshId ? 'fresh' : undefined} style={{ height: ROW, overflow: 'hidden', ['--age' as string]: ageOf(i) }}>
            <div className="small muted">
              {fmtDate(m.date)}
              {m.kind === 'accomplishment' && ' · Accomplishment'}
            </div>
            <div className="m-title">
              {m.to ? <Link to={m.to}>{m.title}</Link> : m.title}
              {m.kind === 'milestone' && (
                <span className="road-actions">
                  <button className="btn ghost sm icon-btn" onClick={() => onEdit(m.id)} aria-label={`Edit ${m.title}`}>
                    <Pencil size={14} aria-hidden />
                  </button>
                  <button className="btn ghost sm icon-btn" onClick={() => onDelete(m.id)} aria-label={`Delete ${m.title}`}>
                    <Trash2 size={14} aria-hidden />
                  </button>
                </span>
              )}
            </div>
            {m.note && (
              <p className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {m.note}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
