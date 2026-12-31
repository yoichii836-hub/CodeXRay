import { AlertTriangle, FileCode2, Lightbulb, Search, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CodeExcerpt from '../components/CodeExcerpt/CodeExcerpt'
import { useApp } from '../context/AppContext'
import { sourceWindow } from '../utils/sourceWindow'
import {
  collectReviewFindings,
  explainFile,
  explainFunction,
  ISSUE_CATEGORY_LABELS,
  reviewFunctionKey,
} from '../features/codebase-review/reviewData'

const SEVERITIES = ['all', 'high', 'medium', 'low']
const CATEGORIES = ['all', ...Object.keys(ISSUE_CATEGORY_LABELS)]

function NoScanState() {
  return (
    <section className="codebase-review-empty panel">
      <span><FileCode2 size={20} /></span>
      <h2>Scan a codebase to start review</h2>
      <p>Issues and explanations are based on a local scan. Run one to see source-backed findings and structure summaries.</p>
      <Link className="btn btn-primary" to="/scan">Start a local scan</Link>
    </section>
  )
}

function IssueReview({ findings, filesByPath }) {
  const reduceMotion = useReducedMotion()
  const [severity, setSeverity] = useState('all')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(() => findings[0]?.id ?? '')
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return findings.filter((finding) => {
      if (severity !== 'all' && finding.severity !== severity) return false
      if (category !== 'all' && finding.category !== category) return false
      if (!needle) return true
      return [finding.message, finding.path, finding.suggestion].some((value) => value.toLocaleLowerCase().includes(needle))
    })
  }, [category, findings, query, severity])
  useEffect(() => {
    if (!filtered.some((finding) => finding.id === selectedId)) setSelectedId(filtered[0]?.id ?? '')
  }, [filtered, selectedId])
  const selected = filtered.find((finding) => finding.id === selectedId)
  const selectedFile = selected ? filesByPath.get(selected.path) : null
  const severityCount = (value) => findings.filter((finding) => value === 'all' || finding.severity === value).length
  const selectedExcerpt = selectedFile && selected ? sourceWindow(selectedFile.source, selected.line) : null

  return (
    <section className="review-tab-panel" aria-labelledby="review-tab-issues">
      <div className="review-severity-summary" aria-label="Finding counts by severity">
        {SEVERITIES.map((value) => (
          <div className={`review-severity-total${value !== 'all' ? ` severity-${value}` : ''}`} key={value}>
            <strong>{severityCount(value)}</strong><span>{value === 'all' ? 'All findings' : `${value} severity`}</span>
          </div>
        ))}
      </div>
      <div className="review-issues-layout">
        <section className="panel review-issue-browser" aria-label="Filter and select findings">
          <div className="review-filters">
            <label className="review-search">
              <Search size={15} aria-hidden="true" />
              <input className="field" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search findings or files" aria-label="Search findings or files" />
            </label>
            <label className="review-filter-field">
              <span>Severity</span>
              <select className="field" value={severity} onChange={(event) => setSeverity(event.target.value)} aria-label="Filter by severity">
                {SEVERITIES.map((value) => <option key={value} value={value}>{value === 'all' ? 'All severities' : value}</option>)}
              </select>
            </label>
            <label className="review-filter-field">
              <span>Type</span>
              <select className="field" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by finding type">
                {CATEGORIES.map((value) => <option key={value} value={value}>{value === 'all' ? 'All types' : ISSUE_CATEGORY_LABELS[value]}</option>)}
              </select>
            </label>
          </div>
          <p className="review-list-count" role="status">{filtered.length} of {findings.length} findings</p>
          {filtered.length ? (
            <ul className="review-issue-list">
              {filtered.map((finding) => (
                <li key={finding.id}>
                  <button type="button" className={`review-issue-item${finding.id === selectedId ? ' is-selected' : ''}`} aria-pressed={finding.id === selectedId} onClick={() => setSelectedId(finding.id)}>
                    <span className={`review-severity-badge severity-${finding.severity}`}>{finding.severity}</span>
                    <span className="review-issue-copy">
                      <strong>{finding.message}</strong>
                      <small>{finding.path}:{finding.line} · {ISSUE_CATEGORY_LABELS[finding.category]}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="review-no-findings">
              <ShieldCheck size={18} />
              <strong>{findings.length ? 'No findings match these filters.' : 'No findings from the enabled checks.'}</strong>
              <span>{findings.length ? 'Adjust or clear the search and filters to see other results.' : 'A clean report is not proof that code is safe or correct.'}</span>
              {(query || severity !== 'all' || category !== 'all') && (
                <button className="btn" type="button" onClick={() => { setQuery(''); setSeverity('all'); setCategory('all') }}>Clear filters</button>
              )}
            </div>
          )}
        </section>

        <section className="panel review-issue-detail" aria-label="Selected finding details">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selected?.id ?? 'empty'}
              initial={reduceMotion ? false : { opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
            >
              {selected && selectedFile && selectedExcerpt ? (
                <>
                  <header className="review-detail-heading">
                    <div>
                      <p className="eyebrow">{ISSUE_CATEGORY_LABELS[selected.category]}</p>
                      <h2>{selected.message}</h2>
                      <p>{selected.path}:{selected.line}</p>
                    </div>
                    <span className={`review-severity-badge severity-${selected.severity}`}>{selected.severity}</span>
                  </header>
                  <div className="review-suggestion">
                    <strong>Suggested next step</strong>
                    <p>{selected.suggestion}</p>
                  </div>
                  <p className="review-code-caption">Source context · {selected.path}</p>
                  <CodeExcerpt source={selectedFile.source} path={selected.path} focusLine={selected.line} excerpt={selectedExcerpt} />
                </>
              ) : (
                <div className="review-detail-empty"><AlertTriangle size={18} /><p>Select a finding to inspect its evidence and suggested next step.</p></div>
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </section>
  )
}

function ExplanationReview({ files }) {
  const reduceMotion = useReducedMotion()
  const [filePath, setFilePath] = useState(() => files[0]?.path ?? '')
  const file = files.find((item) => item.path === filePath) ?? files[0]
  const functions = file?.functions ?? []
  const [target, setTarget] = useState('file')
  useEffect(() => {
    if (target !== 'file' && !functions.some((fn, index) => reviewFunctionKey(fn, index) === target)) setTarget('file')
  }, [functions, target])
  const selectedFunction = functions.find((fn, index) => reviewFunctionKey(fn, index) === target)
  const explanation = file
    ? selectedFunction ? explainFunction(file, selectedFunction) : explainFile(file)
    : null
  const sourceLine = selectedFunction?.line
  const excerpt = file ? sourceWindow(file.source, sourceLine ?? 1) : null

  return (
    <section className="review-tab-panel" aria-labelledby="review-tab-explain">
      <div className="review-explain-controls panel">
        <label>
          <span>File</span>
          <select className="field" value={file?.path ?? ''} onChange={(event) => { setFilePath(event.target.value); setTarget('file') }} aria-label="Choose a file to explain">
            {files.map((item) => <option key={item.path} value={item.path}>{item.path}</option>)}
          </select>
        </label>
        <label>
          <span>Explain</span>
          <select className="field" value={target} onChange={(event) => setTarget(event.target.value)} aria-label="Choose a file or function to explain">
            <option value="file">File overview</option>
            {functions.map((fn, index) => <option key={reviewFunctionKey(fn, index)} value={reviewFunctionKey(fn, index)}>{fn.name}() · line {fn.line}</option>)}
          </select>
        </label>
      </div>
      {file && explanation && excerpt ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            className="review-explanation-layout"
            key={`${file.path}:${target}`}
            initial={reduceMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
          >
            <section className="panel review-explanation-card" aria-labelledby="review-explanation-heading">
              <div className="review-explanation-kicker"><Lightbulb size={15} /> LOCAL STRUCTURAL EXPLANATION</div>
              <h2 id="review-explanation-heading">{explanation.title}</h2>
              <p className="review-explanation-summary">{explanation.summary}</p>
              <ul>{explanation.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
              <p className="review-explanation-scope">{explanation.scope}</p>
            </section>
            <section className="panel review-explanation-source" aria-labelledby="review-explanation-source-heading">
              <header>
                <h2 id="review-explanation-source-heading">Source context</h2>
                <span>Lines {excerpt.startLine}–{excerpt.endLine} of {excerpt.totalLines}</span>
              </header>
              <CodeExcerpt source={file.source} path={file.path} focusLine={sourceLine} excerpt={excerpt} />
            </section>
          </motion.div>
        </AnimatePresence>
      ) : <p className="review-detail-empty">There is no source available to explain.</p>}
    </section>
  )
}

export default function CodebaseReview() {
  const { scanResult } = useApp()
  const [activeTab, setActiveTab] = useState('issues')
  const tabButtons = useRef([])
  const files = scanResult?.files ?? []
  const findings = useMemo(() => collectReviewFindings(scanResult), [scanResult])
  const filesByPath = useMemo(() => new Map(files.map((file) => [file.path, file])), [files])
  const tabOrder = ['issues', 'explain']
  const handleTabKeyDown = (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const index = tabOrder.indexOf(activeTab)
    const next = tabOrder[(index + direction + tabOrder.length) % tabOrder.length]
    setActiveTab(next)
    tabButtons.current[tabOrder.indexOf(next)]?.focus()
  }

  if (!scanResult) return <NoScanState />

  return (
    <div className="codebase-review">
      <header className="codebase-review-heading">
        <div>
          <p className="eyebrow"><ShieldCheck size={14} /> 03 / REVIEW</p>
          <h1>Issues &amp; explanations.</h1>
          <p>Inspect source-backed findings or get a plain-language structural summary. Everything stays local.</p>
        </div>
        <Link className="btn" to="/dashboard">Back to dashboard</Link>
      </header>
      <div className="review-tabs" role="tablist" aria-label="Code review sections" onKeyDown={handleTabKeyDown}>
        <button ref={(element) => { tabButtons.current[0] = element }} id="review-tab-issues" type="button" role="tab" tabIndex={activeTab === 'issues' ? 0 : -1} aria-selected={activeTab === 'issues'} aria-controls="review-panel-issues" onClick={() => setActiveTab('issues')}>
          Issues <span>{findings.length}</span>
        </button>
        <button ref={(element) => { tabButtons.current[1] = element }} id="review-tab-explain" type="button" role="tab" tabIndex={activeTab === 'explain' ? 0 : -1} aria-selected={activeTab === 'explain'} aria-controls="review-panel-explain" onClick={() => setActiveTab('explain')}>
          Explain <span>{files.length}</span>
        </button>
      </div>
      <div id="review-panel-issues" role="tabpanel" aria-labelledby="review-tab-issues" hidden={activeTab !== 'issues'}>
        <IssueReview findings={findings} filesByPath={filesByPath} />
      </div>
      <div id="review-panel-explain" role="tabpanel" aria-labelledby="review-tab-explain" hidden={activeTab !== 'explain'}>
        <ExplanationReview files={files} />
      </div>
      <p className="codebase-review-disclaimer">Static checks and explanations are heuristic. Review the code and validate any suggested change; this report is not a correctness or security certification.</p>
    </div>
  )
}
