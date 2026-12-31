import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CodeEditor from '../components/CodeEditor/CodeEditor'
import { useApp } from '../context/AppContext'
import { lessons } from '../features/learning/lessons'
import { api } from '../services/api'
import { runInSandbox } from '../services/sandbox'

const LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced']

export default function Learn() {
  const app = useApp()
  const navigate = useNavigate()
  const [level, setLevel] = useState('All')
  const [lesson, setLesson] = useState(lessons[0])
  const [answer, setAnswer] = useState(lessons[0].starter)
  const [result, setResult] = useState('')
  const [done, setDone] = useState([])
  const [busy, setBusy] = useState(false)
  useEffect(() => { api.progress().then(setDone).catch(() => {}) }, [])

  const select = (next) => { setLesson(next); setAnswer(next.starter); setResult('') }
  const visualize = () => { app.load({ title: lesson.title, code: lesson.example }); navigate('/visualizer') }
  const check = async () => {
    setBusy(true)
    try {
      const run = await runInSandbox(answer)
      if (run.error) setResult(`Line ${run.error.line}: ${run.error.type}: ${run.error.message}`)
      else if (run.output.trim() === lesson.expected) {
        setResult('Correct output.')
        setDone((d) => [...new Set([...d, lesson.id])])
        await api.complete(lesson.id)
      } else setResult(`Not yet. Expected ${lesson.expected}, got ${run.output.trim() || 'no output'}.`)
    } catch (e) { setResult(e.message) }
    setBusy(false)
  }

  return (
    <div className="grid gap-3 md:grid-cols-[16rem_1fr]">
      <aside className="panel h-fit p-2">
        <select className="field mb-2 w-full" aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        {lessons.filter((l) => level === 'All' || l.level === level).map((l) => (
          <button key={l.id} onClick={() => select(l)} className={`block w-full cursor-pointer rounded px-2 py-1.5 text-left text-sm ${l.id === lesson.id ? 'bg-accent text-accent-ink' : ''}`}>
            {done.includes(l.id) ? '✓ ' : ''}{l.title}<span className="block text-xs opacity-70">{l.level}</span>
          </button>
        ))}
      </aside>
      <article className="panel space-y-4 p-4">
        <h1 className="text-2xl font-bold">{lesson.title}</h1>
        <p>{lesson.explain}</p>
        <ol className="list-decimal pl-5 text-sm">{lesson.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <pre className="rounded-md border border-line bg-bg p-3 text-sm">{lesson.example}</pre>
        <button className="btn" onClick={visualize}>Open example in visualizer</button>
        <p className="text-sm"><strong className="text-warn">Common mistake: </strong>{lesson.mistake}</p>
        <h2 className="font-semibold">Exercise</h2>
        <p className="text-sm">{lesson.task}</p>
        <div className="overflow-hidden rounded-md border border-line"><CodeEditor value={answer} onChange={setAnswer} theme={app.theme} height="200px" /></div>
        <button className="btn btn-primary" disabled={busy} onClick={check}>{busy ? 'Checking…' : 'Check answer'}</button>
        {result && <p role="status" className="text-sm">{result}</p>}
        <p className="text-xs text-muted">The check compares printed output only.</p>
      </article>
    </div>
  )
}
