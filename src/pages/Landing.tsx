import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'
import { CopyButton, Tabs, Verify, useTitle } from '../components/ui'
import { generate, type GenInput } from '../lib/generate'
import { VERIFICATION_HELP, VERIFICATION_LABEL } from '../lib/labels'
import type { Verification } from '../lib/types'
import { describeChange } from '../lib/change'

const EVIDENCE = [
  { id: 'sentry', title: 'Sentry error rate, 14 days', url: 'https://example.com/sentry-dashboard' },
  { id: 'pr', title: 'Retry queue pull request', url: 'https://example.com/pull/128' },
]

type Out = 'linkedin' | 'resume' | 'interview'

function Demo() {
  const [result, setResult] = useState('Fewer customers hit a failed checkout.')
  const [level, setLevel] = useState<Verification>('measured')
  const [included, setIncluded] = useState<string[]>(['sentry', 'pr'])
  const [tab, setTab] = useState<Out>('linkedin')

  const input: GenInput = useMemo(
    () => ({
      title: 'Cut checkout failures on slow connections',
      problem: 'Checkout failed for some customers on slow mobile connections',
      action: 'Replaced the polling loop with a retry queue that keeps order state on the server',
      why: 'retries are safe when the server owns the order state',
      result,
      how: 'compared error events per session for two weeks before and after',
      lessons: '',
      project: { name: 'Shopfront', stack: ['React', 'Node', 'Postgres'] },
      metrics: [
        {
          name: 'Checkout error rate',
          value: 0.6,
          unit: '%',
          baseline: 4.1,
          periodStart: '2026-03-01',
          periodEnd: '2026-03-14',
          method: 'Error events divided by sessions',
          source: level === 'self-reported' ? '' : 'Sentry',
          verification: level,
          verifiedBy: level === 'verified' ? 'the payments lead' : undefined,
        },
      ],
      evidence: EVIDENCE.filter((e) => included.includes(e.id)),
    }),
    [result, level, included],
  )
  const out = useMemo(() => generate(input, { labels: true }), [input])
  const text = tab === 'linkedin' ? out.linkedin : tab === 'resume' ? out.resume.join('\n\n') : out.interview.map((i) => `${i.label}: ${i.text}`).join('\n\n')

  return (
    <div className="demo" aria-label="Interactive example">
      <div className="demo-in">
        <p className="demo-tag">Example entry. Change it and watch the output.</p>
        <h2 className="demo-title">Cut checkout failures on slow connections</h2>
        <dl className="demo-kv">
          <dt>Problem</dt>
          <dd>Checkout failed for some customers on slow mobile connections.</dd>
          <dt>What I did</dt>
          <dd>Replaced the polling loop with a retry queue that keeps order state on the server.</dd>
        </dl>
        <div className="field">
          <label htmlFor="d-result">What changed</label>
          <textarea id="d-result" rows={2} value={result} onChange={(e) => setResult(e.target.value)} />
        </div>
        <fieldset className="demo-fs">
          <legend>Error rate fell from 4.1% to 0.6%. How sure are you?</legend>
          {(Object.keys(VERIFICATION_LABEL) as Verification[]).map((v) => (
            <label key={v} className="check">
              <input type="radio" name="d-level" checked={level === v} onChange={() => setLevel(v)} />
              <span>
                <Verify level={v} />
                <span className="muted small demo-help">{VERIFICATION_HELP[v]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="demo-fs">
          <legend>Evidence attached</legend>
          {EVIDENCE.map((e) => (
            <label key={e.id} className="check">
              <input type="checkbox" checked={included.includes(e.id)} onChange={(ev) => setIncluded((l) => (ev.target.checked ? [...l, e.id] : l.filter((x) => x !== e.id)))} />
              {e.title}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="demo-out">
        <div className="demo-metric" aria-live="polite">
          <div className="big-num">
            <span className="muted">4.1% → </span>0.6%
          </div>
          <div className="small muted">
            Checkout error rate{level === 'self-reported' ? '' : ' · Sentry'} · 14 days
          </div>
          <Verify level={level} />
          <div className="small muted">{included.length === 0 ? 'No evidence attached' : `${included.length} supporting ${included.length === 1 ? 'record' : 'records'} attached`}</div>
        </div>
        <div className="gen-bar">
          <Tabs
            label="Output format"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'linkedin', label: 'LinkedIn' },
              { id: 'resume', label: 'Resume' },
              { id: 'interview', label: 'Interview' },
            ]}
          />
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="demo-text" aria-live="polite">
          {text}
        </div>
        <div className="demo-foot">
          <ul className="gaps" aria-label="What the output is missing">
            {out.gaps.slice(0, 2).map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <CopyButton text={text} />
        </div>
      </div>
    </div>
  )
}

/**
 * Tilts its child a few degrees toward the pointer, to give the demo some physical presence.
 * Skipped for reduced motion and touch, and reset while someone is typing so text stays crisp.
 */
function Tilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const enabled = () => window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches
  const set = (rx: number, ry: number) => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      ref.current?.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
      ref.current?.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
    })
  }
  return (
    <div
      ref={ref}
      className="tilt"
      onPointerMove={(e) => {
        if (!enabled() || ref.current?.contains(document.activeElement) && document.activeElement !== document.body) return
        const r = e.currentTarget.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        set(-y * 6, x * 6)
      }}
      onPointerLeave={() => set(0, 0)}
      onFocusCapture={() => set(0, 0)}
    >
      {children}
    </div>
  )
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Fades sections in as they scroll into view. Content stays visible without JS or with reduced motion. */
function useReveal() {
  useEffect(() => {
    const root = document.querySelector('.lp')
    if (!root || reducedMotion() || !('IntersectionObserver' in window)) return
    const els = [...root.querySelectorAll<HTMLElement>('[data-reveal]')]
    root.classList.add('reveal-on')
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            io.unobserve(e.target)
          }
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      root.classList.remove('reveal-on')
    }
  }, [])
}

/** Counts from one number to another once it is on screen. The final value is always the one in the markup for assistive tech. */
function CountUp({ from, to, decimals = 1, suffix = '' }: { from: number; to: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [v, setV] = useState(reducedMotion() ? to : from)
  useEffect(() => {
    if (reducedMotion() || !ref.current || !('IntersectionObserver' in window)) {
      setV(to)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100)
        setV(from + (to - from) * (1 - (1 - k) ** 3))
        if (k < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    })
    io.observe(ref.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [from, to])
  return (
    <span ref={ref} aria-label={`${to.toFixed(decimals)}${suffix}`}>
      <span aria-hidden="true">
        {v.toFixed(decimals)}
        {suffix}
      </span>
    </span>
  )
}

export default function Landing() {
  useTitle('')
  useReveal()
  const change = describeChange(4.1, 0.6, '%', 'lower')
  return (
    <div className="lp">
      <SiteHeader />

      <main id="main">
        <section className="hero" aria-labelledby="hero-h">
          <div className="hero-copy">
            <h1 id="hero-h">Make your work count.</h1>
            <p className="hero-lede">
              Keep proof of what you build as you go, then turn it into a promotion or review packet you can defend in an afternoon.
            </p>
            <p className="hero-verbs" aria-label="Capture, measure, remember">
              <span>Capture</span>
              <span>Measure</span>
              <span>Remember</span>
            </p>
            <div className="hero-cta">
              <Link to="/app" className="btn primary lg">
                Start documenting
              </Link>
              <p className="small muted">No account required. Your data stays in this browser.</p>
            </div>
          </div>
          <div className="hero-stage">
            <div className="hero-glow" aria-hidden="true" />
            <Tilt>
              <Demo />
            </Tilt>
          </div>
        </section>

        <section className="lp-sec" aria-labelledby="s-rec" data-reveal>
          <h2 id="s-rec">From a memory to something you can prove</h2>
          <dl className="lp-dl lp-flow">
            <dt>Capture</dt>
            <dd>
              Write down what happened while the details are fresh: the problem, your approach, and why you chose it.
              <span className="spec">Fixed a checkout reliability issue</span>
            </dd>
            <dt>Substantiate</dt>
            <dd>
              Attach what supports the claim: a pull request, a test run, a dashboard, a screenshot, or a measurement with its method.
              <span className="spec">Pull request · Sentry dashboard · Measurement</span>
            </dd>
            <dt>Build your record</dt>
            <dd>
              Entries collect under the project they belong to, with its milestones, decisions, and known limits, and stay searchable.
              <span className="spec">Shopfront · 3 accomplishments · Reliability, Checkout</span>
            </dd>
            <dt>Put it to work</dt>
            <dd>
              Reuse the same entry for a LinkedIn update, resume bullets, interview preparation, or a portfolio page, without losing the evidence behind it.
              <span className="spec">LinkedIn · Resume · Interview · Portfolio</span>
            </dd>
          </dl>
        </section>

        <section className="lp-stat" aria-labelledby="s-num" data-reveal>
          <p className="lp-stat-tag" id="s-num">
            A number you can defend
          </p>
          <p className="lp-stat-big">
            <span className="lp-stat-from">
              <CountUp from={0} to={4.1} suffix="%" />
            </span>
            <span aria-hidden="true" className="lp-stat-arrow">
              →
            </span>
            <span className="sr-only"> to </span>
            <CountUp from={4.1} to={0.6} suffix="%" />
          </p>
          <p className="lp-stat-line">Checkout error rate. {change.text}.</p>
          <p className="lp-stat-sub">Measured with Sentry over 14 days. meridio keeps the method, the source and the label with the number, so you can explain it in an interview.</p>
        </section>

        <section className="lp-sec" aria-labelledby="s-conf" data-reveal>
          <h2 id="s-conf">Numbers say how much to trust them</h2>
          <p className="lp-p">
            Every measurement carries one of three labels. The label travels with the number into every post, bullet, and portfolio page, so a figure you typed from memory never reads like one a third party confirmed.
          </p>
          <div className="table-wrap">
            <table className="table lp-table">
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">What it means</th>
                  <th scope="col">What meridio requires</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><Verify level="self-reported" /></td>
                  <td>You entered the number.</td>
                  <td>The value and unit.</td>
                </tr>
                <tr>
                  <td><Verify level="measured" /></td>
                  <td>It came from a tool, log, or test you ran.</td>
                  <td>The method and the source.</td>
                </tr>
                <tr>
                  <td><Verify level="verified" /></td>
                  <td>Someone else confirmed it.</td>
                  <td>The method, the source, and who confirmed it.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="lp-sec" aria-labelledby="s-out" data-reveal>
          <h2 id="s-out">Turn an entry into what you need next</h2>
          <ul className="lp-list">
            <li><strong>LinkedIn update</strong> with the problem, your approach, the result, and links to the evidence.</li>
            <li><strong>Resume bullets</strong> in a few lengths, with numbers labeled by how they were backed up.</li>
            <li><strong>Interview talking points</strong> that include the questions your record cannot yet answer.</li>
            <li><strong>Portfolio description</strong> and a downloadable impact card.</li>
          </ul>
          <p className="lp-p">
            These are written from the fields you filled in, using templates. meridio does not invent results, and it tells you what is missing instead of filling the gap.
          </p>
        </section>

        <section className="lp-sec" aria-labelledby="s-priv" data-reveal>
          <h2 id="s-priv">Private until you say otherwise</h2>
          <p className="lp-p">
            Projects, entries, measurements, and evidence are private by default. A public portfolio shows only the items you switch on, one at a time.
          </p>
          <p className="lp-p muted">
            This version stores everything in your browser and has no sign-in. Export your data from Settings to keep a copy. Publishing for other people to visit needs a server, which is not part of this release.
          </p>
        </section>

        <section className="lp-end" aria-labelledby="s-end" data-reveal>
          <h2 id="s-end">Write down the last thing you finished</h2>
          <Link to="/app" className="btn on-dark lg">
            Start documenting
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
