import { useEffect, useRef } from 'react'
import { describeStep } from '../../utils/trace'

export default function ExecutionTimeline({ steps, index, onSelect }) {
  const active = useRef(null)
  useEffect(() => { active.current?.scrollIntoView?.({ block: 'nearest' }) }, [index])
  return (
    <div className="space-y-2 p-3">
      <input type="range" className="w-full accent-(--accent)" aria-label="Timeline" min={0} max={steps.length - 1} value={index} onChange={(e) => onSelect(Number(e.target.value))} />
      <ol className="max-h-72 overflow-auto text-sm">
        {steps.map((step, i) => (
          <li key={i}>
            <button ref={i === index ? active : null} onClick={() => onSelect(i)} className={`w-full cursor-pointer rounded px-2 py-1 text-left ${i === index ? 'bg-accent text-accent-ink' : 'hover:bg-bg'}`}>
              {i + 1}. {describeStep(step)}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
