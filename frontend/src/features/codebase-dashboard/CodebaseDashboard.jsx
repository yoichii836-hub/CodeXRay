import { Activity, ArrowRight, Braces, FileCode2, GitBranch, Layers, ShieldAlert } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useMemo } from 'react'
import CodebaseGraph from './CodebaseGraph'
import { deriveDashboardMetrics } from './dashboardData'

export default function CodebaseDashboard({ scanResult, theme }) {
  const metrics = useMemo(() => deriveDashboardMetrics(scanResult), [scanResult])
  const reduceMotion = useReducedMotion()
  const scoreTone = metrics.healthScore >= 80 ? 'good' : metrics.healthScore >= 55 ? 'warn' : 'bad'
  const languageCount = metrics.languages.length
  const cards = [
    { label: 'Source files', value: metrics.fileCount.toLocaleString(), detail: `${languageCount} language${languageCount === 1 ? '' : 's'} detected`, icon: FileCode2 },
    { label: 'Lines inspected', value: metrics.totalLines.toLocaleString(), detail: 'Across supported source files', icon: Layers },
    { label: 'Functions found', value: metrics.functionCount.toLocaleString(), detail: `${metrics.branchCount.toLocaleString()} decision point${metrics.branchCount === 1 ? '' : 's'} detected`, icon: Braces },
    { label: 'Complexity points', value: metrics.complexityPoints.toLocaleString(), detail: `${metrics.averageComplexity.toFixed(1)} estimated per file`, icon: GitBranch },
  ]

  return (
    <div className="codebase-dashboard">
      <header className="codebase-dashboard-heading">
        <div>
          <p className="eyebrow"><Activity size={14} /> CODEBASE OVERVIEW</p>
          <h1>Your code, in focus.</h1>
          <p>Structure and static checks from your latest local scan. This view stays in memory and is not uploaded.</p>
        </div>
        <Link className="btn btn-primary" to="/scan">Scan another codebase <ArrowRight size={15} /></Link>
      </header>

      <section className="codebase-metric-grid" aria-label="Codebase metrics">
        <motion.article
          className={`codebase-metric-card codebase-health-card score-${scoreTone}`}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
        >
          <div className="health-score-ring" style={{ '--score-fill': `${metrics.healthScore}%` }} role="img" aria-label={`Heuristic health score: ${metrics.healthScore} out of 100`}>
            <span>{metrics.healthScore}</span><small>/ 100</small>
          </div>
          <div className="health-score-copy">
            <span className="codebase-metric-label"><ShieldAlert size={14} /> Heuristic health</span>
            <strong>{metrics.findingCount} finding{metrics.findingCount === 1 ? '' : 's'}</strong>
            <small>{metrics.severityCounts.high} high · {metrics.severityCounts.medium} medium · {metrics.severityCounts.low} low</small>
          </div>
        </motion.article>
        {cards.map(({ label, value, detail, icon: Icon }, index) => (
          <motion.article
            className="codebase-metric-card"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : (index + 1) * 0.035 }}
            key={label}
          >
            <span className="codebase-metric-label"><Icon size={14} /> {label}</span>
            <strong className="codebase-metric-value">{value}</strong>
            <small>{detail}</small>
          </motion.article>
        ))}
      </section>

      <p className="codebase-score-note">
        Heuristic only, not a quality or security certification: -18 per high, -9 per medium, -3 per low finding, plus -4 for each average complexity point above 5. Score is capped at 0–100.
      </p>

      <div className="codebase-breakdown-grid">
        <section className="panel codebase-breakdown-panel" aria-labelledby="language-breakdown-heading">
          <div className="panel-title" id="language-breakdown-heading">LANGUAGE BREAKDOWN <span>{metrics.fileCount} file{metrics.fileCount === 1 ? '' : 's'}</span></div>
          {metrics.languages.length ? (
            <ul className="language-breakdown-list">
              {metrics.languages.map(({ id, label, count, percentage }) => (
                <li key={id}>
                  <div><span>{label}</span><strong>{count}</strong></div>
                  <progress max="100" value={percentage} aria-label={`${label}: ${count} file${count === 1 ? '' : 's'}, ${Math.round(percentage)} percent`} />
                </li>
              ))}
            </ul>
          ) : <p className="codebase-empty-note">No language data is available for this scan.</p>}
        </section>

        <section className="panel codebase-breakdown-panel" aria-labelledby="complexity-hotspots-heading">
          <div className="panel-title" id="complexity-hotspots-heading">COMPLEXITY HOTSPOTS <span>estimated</span></div>
          {metrics.complexityFiles.length ? (
            <ol className="complexity-hotspot-list">
              {metrics.complexityFiles.map((file) => (
                <li key={file.path}>
                  <span title={file.path}>{file.path}</span>
                  <strong>{file.estimatedComplexity} <small>point{file.estimatedComplexity === 1 ? '' : 's'}</small></strong>
                </li>
              ))}
            </ol>
          ) : <p className="codebase-empty-note">No files to rank.</p>}
          <p className="complexity-note">Per-file estimate: 1 + detected branch count.</p>
        </section>
      </div>

      <CodebaseGraph scanResult={scanResult} theme={theme} />
    </div>
  )
}
