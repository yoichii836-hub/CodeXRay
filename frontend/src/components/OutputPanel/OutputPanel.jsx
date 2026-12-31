export default function OutputPanel({ trace, step }) {
  const last = !step || step === trace.steps.at(-1)
  const text = trace ? (last ? trace.output : trace.output.slice(0, step.outputLength)) : ''
  return (
    <section className="panel">
      <h2 className="panel-title">Program output</h2>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap p-3 text-sm">{text || <span className="text-muted">{trace ? 'No output at this step.' : 'Run the code to see output.'}</span>}</pre>
      {trace?.truncated && <p className="border-t border-line px-3 py-2 text-sm text-warn">{trace.truncated}. The trace is incomplete.</p>}
    </section>
  )
}
