import { preview } from '../../utils/trace'

export default function CallStack({ step }) {
  const frames = [...step.frames].reverse()
  return (
    <ol className="space-y-2 p-3 text-sm">
      {frames.map((frame, i) => (
        <li key={frame.id} className={`rounded-md border p-2 ${i === 0 ? 'border-accent' : 'border-line opacity-80'}`}>
          <div className="flex justify-between gap-2 font-semibold">
            <span>{frame.name === '<module>' ? 'Main program' : `${frame.name}()`}</span>
            <span className="text-muted">{i === 0 ? 'active · ' : ''}line {frame.line}</span>
          </div>
          {frame.args.length > 0 && (
            <p className="font-mono">Arguments: {frame.args.filter((a) => a in frame.locals).map((a) => `${a} = ${preview(frame.locals[a], step.heap)}`).join(', ')}</p>
          )}
          {i === 0 && step.event === 'return' && frame.name !== '<module>' && (
            <p className="font-mono text-good">Returns: {preview(step.returnValue, step.heap)}</p>
          )}
        </li>
      ))}
    </ol>
  )
}
