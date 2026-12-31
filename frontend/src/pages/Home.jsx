import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Braces, Code2, Layers3, ScanLine, ShieldCheck, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'

const runtimes = [
  { icon: Terminal, name: 'Python' },
  { icon: Code2, name: 'JavaScript' },
  { icon: Braces, name: 'TypeScript' },
  { icon: Code2, name: 'C' },
  { icon: Braces, name: 'C++' },
]

const capabilities = [
  {
    icon: ScanLine,
    index: '01',
    label: 'EXECUTION',
    title: 'Follow every step',
    detail: 'Move through a run line by line, replay it, and keep the active source in view.',
  },
  {
    icon: Layers3,
    index: '02',
    label: 'PROGRAM STATE',
    title: 'See what changes',
    detail: 'Inspect variables, call frames, references, memory and output as execution unfolds.',
  },
  {
    icon: ShieldCheck,
    index: '03',
    label: 'LOCAL BY DESIGN',
    title: 'Keep code in your browser',
    detail: 'Supported programs run locally. Your saved traces stay in this browser.',
  },
]

const reveal = (reduceMotion, delay = 0) => ({
  initial: reduceMotion ? false : { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: reduceMotion ? 0 : 0.56, delay: reduceMotion ? 0 : delay, ease: 'easeOut' },
})

export default function Home() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="home-page">
      <motion.section
        className="home-hero"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.56, ease: 'easeOut' }}
      >
        <div className="home-copy">
          <p className="eyebrow home-kicker"><span className="home-kicker-mark"><ScanLine size={14} /></span> CODE EXECUTION, IN FOCUS</p>
          <h1>Put your code<br />under the <span className="home-title-accent">X-ray.</span></h1>
          <p className="home-intro">
            Trace a program one step at a time. See its source, variables and call stack change as it runs—not just the final output.
          </p>
          <div className="home-actions">
            <Link className="btn btn-primary home-primary-cta" to="/scan">Scan your code <ArrowRight size={16} /></Link>
            <Link className="home-text-link" to="/visualizer">Try the visualizer <ArrowRight size={14} /></Link>
          </div>
          <div className="home-proof" aria-label="Product details">
            <span><strong>{String(runtimes.length).padStart(2, '0')}</strong> languages</span>
            <span className="home-proof-divider" aria-hidden="true" />
            <span>Runs locally in your browser</span>
          </div>
        </div>

        <figure className="scan-preview" aria-labelledby="scan-preview-caption">
          <div className="scan-preview-topbar">
            <span className="scan-window-controls" aria-hidden="true"><i /><i /><i /></span>
            <span className="scan-preview-label">TRACE WORKSPACE <span>/</span> ILLUSTRATION</span>
            <span className="scan-live"><i /> LOCAL</span>
          </div>
          <div className="scan-preview-body">
            <div className="scan-code-panel" aria-label="Example Python source">
              <div className="scan-code-heading"><span>source.py</span><span>PYTHON</span></div>
              <div className="scan-code-lines" aria-hidden="true">
                <div><span className="scan-line-number">01</span><code><span className="syntax-keyword">def</span> <span className="syntax-function">total</span>(values):</code></div>
                <div><span className="scan-line-number">02</span><code>    result = <span className="syntax-number">0</span></code></div>
                <div className="scan-code-active"><span className="scan-line-number">03</span><code>    <span className="syntax-keyword">for</span> value <span className="syntax-keyword">in</span> values:</code></div>
                <div><span className="scan-line-number">04</span><code>        result += value</code></div>
                <div><span className="scan-line-number">05</span><code>    <span className="syntax-keyword">return</span> result</code></div>
              </div>
            </div>
            <div className="scan-inspect-panel" aria-hidden="true">
              <p className="scan-inspect-heading">TRACE LAYERS</p>
              <div className="scan-layer scan-layer-source"><span className="scan-layer-icon"><Code2 size={14} /></span><span><small>01 / SOURCE</small><strong>Active line</strong></span></div>
              <div className="scan-connector"><i /></div>
              <div className="scan-layer scan-layer-flow"><span className="scan-layer-icon"><Layers3 size={14} /></span><span><small>02 / FLOW</small><strong>Call stack</strong></span></div>
              <div className="scan-connector"><i /></div>
              <div className="scan-layer scan-layer-state"><span className="scan-layer-icon"><Braces size={14} /></span><span><small>03 / STATE</small><strong>Variables</strong></span></div>
            </div>
            <motion.div
              className="scan-beam"
              aria-hidden="true"
              animate={reduceMotion ? { opacity: 0.24 } : { y: [0, 260, 0], opacity: [0.2, 0.8, 0.2] }}
              transition={reduceMotion ? { duration: 0 } : { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
          <figcaption className="scan-preview-caption" id="scan-preview-caption">
            <span className="scan-caption-mark" aria-hidden="true" />
            An illustrative view of the execution trace workspace.
          </figcaption>
        </figure>
      </motion.section>

      <section className="capability-section" aria-labelledby="capability-heading">
        <motion.div className="capability-heading" {...reveal(reduceMotion)}>
          <div>
            <p className="eyebrow">A CLEARER DEBUGGING WORKFLOW</p>
            <h2 id="capability-heading">Understand the run, not just the result.</h2>
          </div>
          <Link className="section-link" to="/visualizer">Open the visualizer <ArrowRight size={14} /></Link>
        </motion.div>
        <div className="capability-grid">
          {capabilities.map(({ icon: Icon, index, label, title, detail }, position) => (
            <motion.article
              className="capability-card"
              key={title}
              {...reveal(reduceMotion, position * 0.07)}
            >
              <div className="capability-card-top">
                <span className="capability-icon"><Icon size={17} /></span>
                <span className="capability-index">{index} <i>/</i> {label}</span>
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="runtime-section" aria-labelledby="runtime-heading">
        <div className="runtime-section-copy">
          <p className="eyebrow">ONE WORKSPACE, FIVE LANGUAGES</p>
          <h2 id="runtime-heading">Start with the code you already write.</h2>
        </div>
        <ul className="runtime-strip" aria-label="Supported languages">
          {runtimes.map(({ icon: Icon, name }) => (
            <li key={name}><Icon size={16} /><span>{name}</span></li>
          ))}
        </ul>
      </section>
    </div>
  )
}
