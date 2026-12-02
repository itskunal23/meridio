import { useState } from 'react'
import { Layers } from 'lucide-react'
import type { Accomplishment, Evidence, Metric } from '../lib/types'
import { EVIDENCE_LABEL } from '../lib/labels'
import { fmtNum } from '../lib/format'
import { Verify } from './ui'

/**
 * A claim is built from layers that rest on each other: problem, approach, result, proof.
 * Flat, it reads as an ordinary list. "Separate the layers" pulls them apart in depth so the
 * dependency between a claim and its evidence is visible. Content is never hidden by the effect.
 */
export function ClaimStack({ a, evidence, metrics }: { a: Accomplishment; evidence: Evidence[]; metrics: Metric[] }) {
  const [apart, setApart] = useState(false)
  const none = <span className="muted">Not recorded</span>
  return (
    <div className="claim" data-apart={apart}>
      <div className="claim-bar">
        <p className="muted small">Each layer rests on the one before it. Evidence supports the result.</p>
        <button type="button" className="btn sm" aria-pressed={apart} onClick={() => setApart((v) => !v)}>
          <Layers aria-hidden /> {apart ? 'Flatten layers' : 'Separate layers'}
        </button>
      </div>
      <ol className="claim-stack">
        <li className="plane" style={{ ['--k' as string]: 0 }}>
          <h3>Problem</h3>
          <p>{a.problem || none}</p>
        </li>
        <li className="plane" style={{ ['--k' as string]: 1 }}>
          <h3>Approach</h3>
          <p>{a.action || none}</p>
          {a.why && (
            <p className="small muted">
              <span className="plane-sub">Why: </span>
              {a.why}
            </p>
          )}
        </li>
        <li className="plane" style={{ ['--k' as string]: 2 }}>
          <h3>Result</h3>
          <p>{a.result || none}</p>
          {metrics.length > 0 && (
            <ul className="plane-metrics">
              {metrics.map((m) => (
                <li key={m.id}>
                  <span className="plane-num">
                    {m.baseline !== undefined && <span className="muted">{fmtNum(m.baseline)} → </span>}
                    {fmtNum(m.value)} {m.unit}
                  </span>
                  <span className="small">{m.name}</span>
                  <Verify level={m.verification} short />
                </li>
              ))}
            </ul>
          )}
        </li>
        <li className="plane" style={{ ['--k' as string]: 3 }}>
          <h3>Proof</h3>
          <p>{a.how || none}</p>
          <EvidenceStack items={evidence} />
          {a.lessons && (
            <p className="small muted" style={{ marginTop: 10 }}>
              <span className="plane-sub">Lessons: </span>
              {a.lessons}
            </p>
          )}
        </li>
      </ol>
    </div>
  )
}

/** Attachments sit stacked in shallow depth and fan out on hover or keyboard focus. */
export function EvidenceStack({ items }: { items: Evidence[] }) {
  if (items.length === 0) return <p className="small muted">No evidence attached yet.</p>
  const shown = items.slice(0, 5)
  return (
    <ul className="ev-stack" aria-label="Evidence supporting this result" style={{ ['--n' as string]: shown.length }}>
      {shown.map((e, i) => {
        const body = (
          <>
            {e.dataUrl ? <img src={e.dataUrl} alt="" width={44} height={34} /> : <span className="ev-card-icon" aria-hidden />}
            <span className="ev-card-text">
              <span className="ev-card-title">{e.title}</span>
              <span className="small muted">{EVIDENCE_LABEL[e.kind]}</span>
            </span>
          </>
        )
        return (
          <li key={e.id} className="ev-card" style={{ ['--i' as string]: i }}>
            {e.url ? (
              <a href={e.url} target="_blank" rel="noopener noreferrer">
                {body}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span className="ev-card-static" tabIndex={0} aria-label={`${e.title}, ${EVIDENCE_LABEL[e.kind]}`}>
                {body}
              </span>
            )}
          </li>
        )
      })}
      {items.length > shown.length && <li className="small muted ev-more">+{items.length - shown.length} more below</li>}
    </ul>
  )
}
