import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { SUPPORTED_LANGUAGES } from '../features/execution-visualization/languagePresets'
import { api } from '../services/api'

export default function ExecutionHistory() {
  const [sessions, setSessions] = useState([])
  const [error, setError] = useState('')
  const app = useApp()
  const navigate = useNavigate()
  const attempt = (action) => async () => { try { await action(); setError('') } catch (e) { setError(e.message) } }
  const refresh = async () => setSessions(await api.history())
  useEffect(() => { attempt(refresh)() }, [])

  const open = (id) => attempt(async () => {
    const s = await api.session(id)
    const isPython = s.language === 'python' || !s.language
    app.load(s)
    app.setTrace({ steps: s.steps, output: s.output, error: s.error, truncated: s.truncated, help: isPython && s.error ? await api.explain(s.error.type) : null })
    app.setAnalysis(isPython ? await api.analyze(s.code) : null)
    navigate('/visualizer')
  })
  const remove = (id) => attempt(async () => { await api.remove(id); await refresh() })
  const clear = attempt(async () => { if (window.confirm('Delete all saved sessions?')) { await api.clear(); await refresh() } })

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Execution history</h1><button className="btn" disabled={!sessions.length} onClick={clear}>Clear history</button></div>
      {error && <p role="alert" className="text-warn">{error}</p>}
      {!sessions.length && !error && <p className="text-muted">No saved sessions yet.</p>}
      <ul className="space-y-2">
        {sessions.map((s) => (
          <li key={s.id} className="panel flex flex-wrap items-center gap-3 p-3">
            <div className="mr-auto"><p className="font-semibold">{s.title}</p><p className="text-sm text-muted">{SUPPORTED_LANGUAGES.find(({ id }) => id === s.language)?.label ?? 'Python'} · {new Date(s.created_at).toLocaleString()} · {s.step_count} steps{s.has_error ? ' · ended with an error' : ''}</p></div>
            <button className="btn" onClick={open(s.id)}>Open</button>
            <button className="btn" onClick={remove(s.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
