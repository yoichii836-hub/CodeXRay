import { Background, Controls, Handle, Position, ReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo } from 'react'
import { buildGraph } from './layout'

function Box({ data }) {
  return (
    <div className={`w-52 rounded-md border bg-panel text-xs text-text ${data.frame ? 'border-accent' : 'border-line'}`}>
      {!data.frame && <Handle type="target" position={Position.Left} />}
      <div className="border-b border-line px-2 py-1 font-semibold">{data.title}</div>
      {data.rows.map(([name, value], i) => (
        <div key={i} className="relative flex justify-between gap-2 px-2 py-1 font-mono">
          <span className="truncate text-muted">{name}</span>
          <span className="truncate">{value.ref ? `→ ${value.type}` : value.v}</span>
          {value.ref && <Handle id={String(i)} type="source" position={Position.Right} />}
        </div>
      ))}
      {data.more > 0 && <div className="px-2 py-1 text-muted">… {data.more} more</div>}
    </div>
  )
}

const nodeTypes = { box: Box }

export default function HeapMemory({ step, theme }) {
  const { nodes, edges } = useMemo(() => buildGraph(step), [step])
  return (
    <div>
      <div className="h-80">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} colorMode={theme} fitView fitViewOptions={{ maxZoom: 1 }} nodesConnectable={false} key={nodes.map((n) => n.id).join()}>
          <Background /><Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p className="border-t border-line px-3 py-2 text-xs text-muted">Simplified model of names and references. It does not show real RAM addresses.</p>
    </div>
  )
}
