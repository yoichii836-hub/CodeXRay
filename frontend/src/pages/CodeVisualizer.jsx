import { Bug, Eraser, Play, RotateCcw, Save, Wand2 } from 'lucide-react'
import { useState } from 'react'
import BugExplanation from '../components/BugExplanation/BugExplanation'
import CallStack from '../components/CallStack/CallStack'
import CodeEditor from '../components/CodeEditor/CodeEditor'
import ExecutionTimeline from '../components/ExecutionTimeline/ExecutionTimeline'
import HeapMemory from '../components/HeapMemory/HeapMemory'
import OutputPanel from '../components/OutputPanel/OutputPanel'
import StepControls from '../components/StepControls/StepControls'
import VariableInspector from '../components/VariableInspector/VariableInspector'
import { useApp } from '../context/AppContext'
import { useRun } from '../features/execution-visualization/useRun'
import { LANGUAGE_EXAMPLES, SUPPORTED_LANGUAGES } from '../features/execution-visualization/languagePresets'
import { examples } from '../features/learning/examples'
import { usePlayer } from '../hooks/usePlayer'
import { api } from '../services/api'
import { describeStep } from '../utils/trace'

const TABS = ['Variables', 'Call stack', 'Memory', 'Timeline', 'Debug']
const RUNTIME_NOTES = {
  javascript: 'Runs in a local interpreter. Modern syntax is transpiled when needed; browser APIs, Node.js modules and asynchronous code are not available.',
  typescript: 'Runs in a local interpreter. TypeScript is transpiled locally; browser APIs, Node.js modules and asynchronous code are not available.',
  c: 'Runs in a local educational C tracer: basic types, fixed arrays, functions, loops, and basic printf/scanf are supported. Pointers (except &variable for scanf), structs, macros and other libraries are not supported; integer width and overflow are simplified.',
  cpp: 'Runs in a local educational C++ tracer: basic types, std::string, fixed arrays, functions, loops, cin and cout are supported. Pointers, classes, templates, STL and other libraries are not supported; integer width and overflow are simplified.',
}

export default function CodeVisualizer() {
  const app = useApp()
  const { run, busy, message, setMessage } = useRun()
  const [tab, setTab] = useState('Variables')
  const steps = app.trace?.steps ?? []
  const step = steps[app.index]
  const player = usePlayer(steps.length, app.index, app.setIndex)
  const error = app.trace?.error
  const languageExamples = app.language === 'python' ? examples : LANGUAGE_EXAMPLES[app.language] ?? []
  const inputHint = app.language === 'c' || app.language === 'cpp'
    ? 'space-separated values for scanf/cin'
    : 'one line per input call'

  const attempt = (action) => async () => {
    setMessage('')
    try { await action() } catch (e) { setMessage(e.message) }
  }
  const analyze = attempt(async () => { app.setAnalysis(await api.analyze(app.code)); setTab('Debug') })
  const format = attempt(async () => app.setCode((await api.format(app.code)).code))
  const save = attempt(async () => {
    const { steps: traced, output, error: failure, truncated } = app.trace
    await api.save({ title: app.title, language: app.language, code: app.code, inputs: app.inputs, output, error: failure, truncated, steps: traced })
    setMessage('Saved to history.')
  })

  return (
    <div className="visualizer-page space-y-4">
      <header className="workspace-toolbar">
        <div className="workspace-file">
          <select className="field" aria-label="Language" value={app.language} onChange={(e) => app.setLanguage(e.target.value)}>
            {SUPPORTED_LANGUAGES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input className="field workspace-title" aria-label="Title" maxLength={100} value={app.title} onChange={(e) => app.setTitle(e.target.value)} />
        </div>
        <div className="workspace-actions">
          <select className="field" aria-label="Load example" value="" disabled={!languageExamples.length} onChange={(e) => {
            const example = languageExamples[Number(e.target.value)]
            if (example) app.load(example)
          }}>
            <option value="" disabled>Load example…</option>
            {languageExamples.map((x, i) => <option key={x.title} value={i}>{x.level}: {x.title}</option>)}
          </select>
          <button className="btn btn-primary" disabled={busy || !app.code.trim()} onClick={run}><Play size={15} />{busy ? 'Running…' : 'Run'}</button>
          <button className="btn" disabled={app.language !== 'python'} title={app.language !== 'python' ? 'Analysis is currently available for Python.' : undefined} onClick={analyze}><Bug size={15} />Analyze</button>
          <button className="btn" disabled={app.language !== 'python'} title={app.language !== 'python' ? 'Formatting is currently available for Python.' : undefined} onClick={format}><Wand2 size={15} />Format</button>
          <button className="btn" onClick={() => app.setCode(app.baseline)}><RotateCcw size={15} />Reset code</button>
          <button className="btn" onClick={() => app.setCode('')}><Eraser size={15} />Clear</button>
          <button className="btn" disabled={!steps.length} onClick={save}><Save size={15} />Save</button>
        </div>
      </header>
      {RUNTIME_NOTES[app.language] && <p className="runtime-note">{RUNTIME_NOTES[app.language]}</p>}
      {message && <p role="alert" className="panel px-3 py-2 text-sm text-warn">{message}</p>}
      {error && <p role="alert" className="panel px-3 py-2 text-sm text-bad">Line {error.line}: {error.type}: {error.message} (see the Debug tab)</p>}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="editor-column min-w-0 space-y-3">
          <div className="panel overflow-hidden">
            <CodeEditor value={app.code} onChange={app.setCode} theme={app.theme} language={app.language} line={step?.line} errorLine={app.analysis?.syntax_error?.line ?? error?.line} />
          </div>
          <label className="block text-sm text-muted">Program input ({inputHint})
            <textarea className="field mt-1 block w-full font-mono text-text" rows={2} value={app.inputs} onChange={(e) => app.setInputs(e.target.value)} />
          </label>
          <OutputPanel trace={app.trace} step={step} />
        </div>
        <div className="inspector-column min-w-0 space-y-3">
          <StepControls count={steps.length} index={app.index} player={player} />
          {step && <p className="text-sm">{describeStep(step)}</p>}
          <section className="panel">
            <div role="tablist" className="flex flex-wrap gap-1 border-b border-line p-1">
              {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`cursor-pointer rounded px-3 py-1 text-sm ${tab === t ? 'bg-accent text-accent-ink' : 'text-muted'}`}>{t}</button>)}
            </div>
            {tab === 'Debug' ? app.language === 'python' ? <BugExplanation analysis={app.analysis} error={error} help={app.trace?.help} />
              : error ? <BugExplanation error={error} /> : <p className="p-3 text-sm text-muted">Static analysis is currently available for Python.</p>
              : !step ? <p className="p-3 text-sm text-muted">Press Run to trace your program.</p>
              : tab === 'Variables' ? <VariableInspector previous={steps[app.index - 1]} step={step} />
              : tab === 'Call stack' ? <CallStack step={step} />
              : tab === 'Memory' ? <HeapMemory step={step} theme={app.theme} />
              : <ExecutionTimeline steps={steps} index={app.index} onSelect={player.go} />}
          </section>
        </div>
      </div>
    </div>
  )
}
