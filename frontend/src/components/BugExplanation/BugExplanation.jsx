const COLOR = { error: 'text-bad', warning: 'text-warn', info: 'text-muted' }

export default function BugExplanation({ analysis, error, help }) {
  const syntax = analysis?.syntax_error
  if (!analysis && !error) return <p className="p-3 text-sm text-muted">Run or analyze the code to see results.</p>
  return (
    <div className="space-y-3 p-3 text-sm">
      {syntax && (
        <div className="rounded-md border border-bad p-2">
          <p className="font-semibold text-bad">Line {syntax.line}: {syntax.type}: {syntax.message}</p>
          <p>{syntax.hint}</p>
        </div>
      )}
      {error && !syntax && (
        <div className="rounded-md border border-bad p-2">
          <p className="font-semibold text-bad">Line {error.line}: {error.type}: {error.message}</p>
          {help && <p>{help.explanation} {help.suggestion}</p>}
        </div>
      )}
      {analysis?.issues.map((issue, i) => (
        <div key={i} className="rounded-md border border-line p-2">
          <p className={`font-semibold ${COLOR[issue.severity]}`}>Line {issue.line} · {issue.severity}: {issue.message}</p>
          <p>{issue.suggestion}</p>
        </div>
      ))}
      {analysis?.security_notes.map((note, i) => <p key={`n${i}`} className="text-warn">Line {note.line}: {note.message}</p>)}
      {analysis?.valid && analysis.issues.length === 0 && !error && <p>No common problems found.</p>}
      {analysis && <p className="text-xs text-muted">{analysis.disclaimer}</p>}
    </div>
  )
}
