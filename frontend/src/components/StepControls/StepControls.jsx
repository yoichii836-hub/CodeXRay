import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'

export default function StepControls({ count, index, player }) {
  const off = count === 0
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn" aria-label="Restart" disabled={off} onClick={() => player.go(0)}><RotateCcw size={15} /></button>
      <button className="btn" aria-label="Previous step" disabled={off || index === 0} onClick={() => player.go(index - 1)}><ChevronLeft size={15} /></button>
      <button className="btn" aria-label={player.playing ? 'Pause' : 'Play'} disabled={off} onClick={player.toggle}>{player.playing ? <Pause size={15} /> : <Play size={15} />}</button>
      <button className="btn" aria-label="Next step" disabled={off || index >= count - 1} onClick={() => player.go(index + 1)}><ChevronRight size={15} /></button>
      <select className="field" aria-label="Speed" value={player.delay} onChange={(e) => player.setDelay(Number(e.target.value))}>
        <option value={1400}>Slow</option><option value={700}>Normal</option><option value={250}>Fast</option>
      </select>
      <span className="text-sm text-muted">{off ? 'No steps' : `Step ${index + 1} of ${count}`}</span>
    </div>
  )
}
