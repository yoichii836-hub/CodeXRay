import { AlertTriangle, ArrowRight, Check, FileArchive, FileCode2, ScanLine, ShieldCheck, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { createScanJob } from '../features/codebase-scan/scanClient'
import { formatFileSize, SCAN_LIMITS } from '../features/codebase-scan/scanUtils'

const LANGUAGE_EXTENSIONS = {
  python: 'py',
  javascript: 'js',
  typescript: 'ts',
  c: 'c',
  cpp: 'cpp',
}
const LANGUAGE_LABELS = {
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  c: 'C',
  cpp: 'C++',
}
const SCAN_STAGES = [
  { id: 'validate', label: 'Validate uploads' },
  { id: 'extract', label: 'Extract ZIP source files' },
  { id: 'analyze', label: 'Analyze structure and checks' },
]
const ACCEPTED_FILES = '.py,.js,.mjs,.cjs,.jsx,.ts,.tsx,.c,.h,.cc,.cpp,.cxx,.hh,.hpp,.hxx,.zip'
const ZIP_EXTENSION = /\.zip$/i

function mergeFiles(existing, incoming) {
  const keyOf = (file) => `${file.webkitRelativePath || file.name}:${file.size}:${file.lastModified}`
  const seen = new Set(existing.map(keyOf))
  return [...existing, ...incoming.filter((file) => {
    const key = keyOf(file)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })]
}

function progressPercent(progress) {
  if (!progress) return 0
  const ratio = progress.total ? progress.current / progress.total : 0
  if (progress.stage === 'validate') return 5 + ratio * 15
  if (progress.stage === 'extract') return 22 + ratio * 12
  if (progress.stage === 'analyze') return 35 + ratio * 60
  return 0
}

export default function CodebaseScan() {
  const { scanResult, setScanResult } = useApp()
  const [mode, setMode] = useState('paste')
  const [language, setLanguage] = useState('python')
  const [source, setSource] = useState('')
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const activeJob = useRef(null)

  useEffect(() => () => {
    const job = activeJob.current
    activeJob.current = null
    job?.cancel()
  }, [])

  const handleScan = async () => {
    setError('')
    setScanResult(null)
    setProgress({ stage: 'validate', current: 0, total: 1 })
    setScanning(true)
    const extension = LANGUAGE_EXTENSIONS[language]
    let job = null
    try {
      job = createScanJob(mode === 'paste'
        ? { mode, path: `pasted-source.${extension}`, source }
        : { mode, files }, setProgress)
      activeJob.current = job
      const result = await job.promise
      if (activeJob.current === job) setScanResult(result)
    } catch (scanError) {
      if (scanError.name !== 'AbortError') setError(scanError.message || 'The scan could not be completed.')
    } finally {
      if (!job || activeJob.current === job) {
        activeJob.current = null
        setScanning(false)
      }
    }
  }

  const handleFileSelection = (selected) => {
    if (selected.length) {
      setFiles((current) => mergeFiles(current, selected))
      setError('')
    }
  }

  const stageIndex = SCAN_STAGES.findIndex(({ id }) => id === progress?.stage)
  const percent = progressPercent(progress)

  return (
    <div className="scan-page">
      <header className="scan-page-heading">
        <div>
          <p className="eyebrow scan-page-kicker"><ScanLine size={14} /> LOCAL CODEBASE SCAN</p>
          <h1>Bring code into focus.</h1>
          <p className="scan-page-intro">Paste a source file or add a project folder of files and ZIPs. Code is inspected as text—it is never executed or uploaded.</p>
        </div>
        <div className="scan-safety-note"><ShieldCheck size={17} /><span>Runs in a local browser worker</span></div>
      </header>

      <div className="scan-workspace">
        <section className="scan-input-panel panel" aria-labelledby="scan-input-heading">
          <div className="scan-panel-heading">
            <div><p className="eyebrow">01 / INPUT</p><h2 id="scan-input-heading">Choose what to inspect</h2></div>
            <span className="scan-limit-note">Up to {SCAN_LIMITS.maxFiles} files</span>
          </div>

          <div className="scan-mode-switch" role="group" aria-label="Scan input type">
            <button type="button" className={mode === 'paste' ? 'is-selected' : ''} aria-pressed={mode === 'paste'} disabled={scanning} onClick={() => setMode('paste')}>
              <FileCode2 size={15} /> Paste code
            </button>
            <button type="button" className={mode === 'files' ? 'is-selected' : ''} aria-pressed={mode === 'files'} disabled={scanning} onClick={() => setMode('files')}>
              <FileArchive size={15} /> Files or ZIP
            </button>
          </div>

          {mode === 'paste' ? (
            <div className="scan-paste-input">
              <div className="scan-paste-toolbar">
                <label className="scan-field-label" htmlFor="scan-language">Language</label>
                <select id="scan-language" className="field" value={language} disabled={scanning} onChange={(event) => setLanguage(event.target.value)}>
                  {Object.entries(LANGUAGE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
                <span className="scan-char-limit">{source.length.toLocaleString()} / {SCAN_LIMITS.maxSourceChars.toLocaleString()}</span>
              </div>
              <textarea
                className="field scan-source-editor"
                aria-label="Paste source code"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                placeholder="Paste a Python, JavaScript, TypeScript, C or C++ source file…"
                value={source}
                maxLength={SCAN_LIMITS.maxSourceChars}
                disabled={scanning}
                onChange={(event) => setSource(event.target.value)}
              />
            </div>
          ) : (
            <div
              className={`scan-upload-area${dragging ? ' is-dragging' : ''}`}
              onDragEnter={(event) => { event.preventDefault(); setDragging(true) }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                handleFileSelection(Array.from(event.dataTransfer.files))
              }}
            >
              <label className="scan-dropzone">
                <input
                  type="file"
                  className="scan-file-input"
                  accept={ACCEPTED_FILES}
                  multiple
                  disabled={scanning}
                  onChange={(event) => {
                    handleFileSelection(Array.from(event.target.files ?? []))
                    event.target.value = ''
                  }}
                />
                <span className="scan-upload-icon"><Upload size={19} /></span>
                <strong>Drop source files or ZIP archives here</strong>
                <span>or choose files · .py .js .ts .c .cpp .zip</span>
              </label>
              {files.length > 0 && (
                <ul className="scan-file-list" aria-label="Selected files">
                  {files.map((file, index) => (
                    <li key={`${file.webkitRelativePath || file.name}:${file.size}:${file.lastModified}`}>
                      {ZIP_EXTENSION.test(file.name) ? <FileArchive size={15} /> : <FileCode2 size={15} />}
                      <span title={file.name}>{file.name}</span>
                      <small>{formatFileSize(file.size)}</small>
                      <button type="button" aria-label={`Remove ${file.name}`} disabled={scanning} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}>
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {error && <p className="scan-error" role="alert"><AlertTriangle size={16} />{error}</p>}
          <div className="scan-submit-row">
            <span className="scan-privacy-copy"><ShieldCheck size={14} /> Nothing is sent to the server.</span>
            <button type="button" className="btn btn-primary scan-submit" onClick={handleScan} disabled={scanning || (mode === 'paste' ? !source.trim() : files.length === 0)}>
              <ScanLine size={16} />{scanning ? 'Scanning…' : 'Scan source'}<ArrowRight size={15} />
            </button>
          </div>
        </section>

        <aside className="scan-process-panel panel" aria-label="Scan process">
          <p className="eyebrow">02 / PROCESS</p>
          <h2>Static analysis, not execution.</h2>
          <p className="scan-process-copy">The scanner reads source text in an isolated worker, identifies supported structure and runs lightweight checks. It does not import, build or execute your project.</p>
          <p className="scan-process-limit">{formatFileSize(SCAN_LIMITS.maxFileBytes)} per source · {formatFileSize(SCAN_LIMITS.maxArchiveBytes)} per ZIP · {formatFileSize(SCAN_LIMITS.maxTotalBytes)} total text</p>
          <ol className="scan-stage-list">
            {SCAN_STAGES.map(({ id, label }, index) => {
              const isComplete = scanning && stageIndex > index
              const isCurrent = scanning && progress?.stage === id
              const isSkipped = id === 'extract' && (mode === 'paste' || !files.some((file) => ZIP_EXTENSION.test(file.name)))
              return (
                <li className={isComplete && !isSkipped ? 'is-complete' : isCurrent ? 'is-current' : ''} key={id} aria-current={isCurrent ? 'step' : undefined}>
                  <span className="scan-stage-marker">{isComplete && !isSkipped ? <Check size={13} /> : String(index + 1).padStart(2, '0')}</span>
                  <span>{label}{isSkipped && <small> · no ZIP selected</small>}</span>
                </li>
              )
            })}
          </ol>
          {scanning && (
            <div className="scan-progress" role="status" aria-live="polite">
              <div className="scan-progress-heading"><span>{progress?.stage === 'extract' ? 'Extracting archive' : progress?.stage === 'analyze' ? 'Analyzing source' : 'Validating input'}</span><span>{Math.round(percent)}%</span></div>
              <div className="scan-progress-track"><span className="scan-progress-fill" style={{ transform: `scaleX(${percent / 100})` }} /></div>
              <p>{progress?.detail || 'Preparing local scan…'}{progress?.stage === 'analyze' && ` · ${progress.current} of ${progress.total}`}</p>
            </div>
          )}
        </aside>
      </div>

      {scanResult && (
        <section className="scan-result-section" aria-labelledby="scan-result-heading">
          <header className="scan-result-heading">
            <div><p className="eyebrow">03 / REPORT</p><h2 id="scan-result-heading">Scan complete</h2></div>
            <span className="scan-result-status"><Check size={14} /> Analysis ran locally</span>
          </header>
          <div className="scan-summary-grid">
            <div className="scan-summary-card"><strong>{scanResult.summary.fileCount}</strong><span>Source files</span></div>
            <div className="scan-summary-card"><strong>{scanResult.summary.totalLines.toLocaleString()}</strong><span>Lines inspected</span></div>
            <div className="scan-summary-card"><strong>{scanResult.summary.functionCount}</strong><span>Functions found</span></div>
            <div className="scan-summary-card"><strong>{scanResult.summary.findingCount}</strong><span>Static findings</span></div>
          </div>
          {scanResult.summary.skippedFiles > 0 && <p className="scan-skipped-note">{scanResult.summary.skippedFiles} unsupported or non-source archive entries were skipped.</p>}
          {scanResult.summary.truncatedFindingFiles > 0 && <p className="scan-skipped-note">Finding display was capped at 250 per file and 1,000 per scan for {scanResult.summary.truncatedFindingFiles} file(s).</p>}
          <div className="scan-report-grid">
            <section className="scan-report-panel panel" aria-labelledby="scan-files-heading">
              <div className="panel-title" id="scan-files-heading">PROJECT FILES <span>{scanResult.files.length}</span></div>
              <div className="scan-file-table-wrap">
                <table className="scan-file-table">
                  <thead><tr><th>Path</th><th>Language</th><th>Lines</th><th>Functions</th><th>Branches</th></tr></thead>
                  <tbody>
                    {scanResult.files.map((file) => (
                      <tr key={file.path}>
                        <td title={file.path}>{file.path}</td>
                        <td>{LANGUAGE_LABELS[file.language]}</td>
                        <td>{file.lines}</td>
                        <td>{file.functions.length}</td>
                        <td>{file.branchCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="scan-report-panel panel" aria-labelledby="scan-findings-heading">
              <div className="panel-title" id="scan-findings-heading">STATIC FINDINGS <span>{scanResult.summary.findingCount}</span></div>
              {scanResult.summary.findingCount ? (
                <ul className="scan-findings-list">
                  {scanResult.files.flatMap((file) => file.findings.map((item) => ({ ...item, path: file.path }))).map((item) => (
                    <li key={item.id}>
                      <span className={`scan-severity scan-severity-${item.severity}`} />
                      <div><strong>{item.message}</strong><span>{item.path}:{item.line} · {item.suggestion}</span></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="scan-empty-findings">No findings from the enabled static checks.</p>}
            </section>
          </div>
          <p className="scan-report-disclaimer">Checks are heuristic and language-aware structure is currently best-effort outside JavaScript and TypeScript syntax parsing. A clean report does not prove code is safe or correct.</p>
          <div className="scan-result-actions">
            <Link className="btn btn-primary" to="/review">Review issues &amp; explain <ArrowRight size={15} /></Link>
            <Link className="btn scan-next-link" to="/visualizer">Open execution visualizer <ArrowRight size={15} /></Link>
          </div>
        </section>
      )}
    </div>
  )
}
