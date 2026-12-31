import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { lessons } from '../features/learning/lessons'
import { api } from '../services/api'

const CodebaseDashboard = lazy(() => import('../features/codebase-dashboard/CodebaseDashboard'))

export default function Dashboard() {
  const { scanResult, theme } = useApp()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (scanResult) return undefined
    let active = true
    Promise.all([api.history(), api.progress()])
      .then(([history, progress]) => { if (active) setData({ history, progress }) })
      .catch((e) => { if (active) setError(e.message) })
    return () => { active = false }
  }, [scanResult])

  if (scanResult) {
    return <Suspense fallback={<p className="text-muted" role="status">Preparing codebase dashboard…</p>}><CodebaseDashboard scanResult={scanResult} theme={theme} /></Suspense>
  }
  if (error) return <p role="alert" className="text-warn">{error}</p>
  if (!data) return <p className="text-muted">Loading…</p>
  const stats = [['Saved sessions', data.history.length], ['Sessions with errors', data.history.filter((s) => s.has_error).length], ['Lessons completed', `${data.progress.length} / ${lessons.length}`]]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link className="btn btn-primary" to="/scan">Analyze a codebase</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">{stats.map(([label, value]) => <div key={label} className="panel p-4"><p className="text-3xl font-bold">{value}</p><p className="text-sm text-muted">{label}</p></div>)}</div>
      <section className="panel p-4">
        <h2 className="font-semibold">Recent sessions</h2>
        {data.history.length === 0 ? <p className="text-sm text-muted">Nothing saved yet. <Link className="text-accent" to="/visualizer">Run some code</Link> and press Save.</p>
          : <ul className="mt-2 text-sm">{data.history.slice(0, 5).map((s) => <li key={s.id}>{s.title} · {s.step_count} steps · {new Date(s.created_at).toLocaleString()}</li>)}</ul>}
      </section>
    </div>
  )
}
