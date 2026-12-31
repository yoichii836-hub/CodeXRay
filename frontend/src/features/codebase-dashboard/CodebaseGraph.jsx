import { Background, Controls, Handle, MarkerType, Position, ReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { FileCode2, FunctionSquare } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import CodeExcerpt from '../../components/CodeExcerpt/CodeExcerpt'
import { sourceWindow } from '../../utils/sourceWindow'
import { buildCodebaseGraph } from './dashboardData'

function CodebaseNode({ data }) {
  const isFunction = data.kind === 'function'
  const Icon = isFunction ? FunctionSquare : FileCode2
  return (
    <div className={`code-graph-node${data.active ? ' is-selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <button type="button" className="code-graph-node-button" aria-pressed={data.active} onClick={() => data.onSelect(data.entityId)}>
        <Icon size={15} aria-hidden="true" />
        <span><strong>{data.title}</strong><small>{data.caption}</small></span>
      </button>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  )
}

const nodeTypes = { codebase: CodebaseNode }
const EDGE_STYLES = {
  calls: 'var(--accent)',
  contains: 'var(--line)',
  imports: 'var(--violet)',
}

export default function CodebaseGraph({ scanResult, theme }) {
  const graph = useMemo(() => buildCodebaseGraph(scanResult), [scanResult])
  const [selectedId, setSelectedId] = useState(() => graph.nodes[0]?.id ?? '')
  useEffect(() => {
    if (!graph.nodes.some((node) => node.id === selectedId)) setSelectedId(graph.nodes[0]?.id ?? '')
  }, [graph, selectedId])

  const selectNode = useCallback((id) => setSelectedId(id), [])
  const nodes = useMemo(() => graph.nodes.map((node) => ({
    ...node,
    data: { ...node.data, active: node.id === selectedId, onSelect: selectNode },
  })), [graph, selectNode, selectedId])
  const edges = useMemo(() => graph.edges.map((edge) => {
    const color = EDGE_STYLES[edge.data.kind]
    return {
      ...edge,
      labelStyle: { fill: 'var(--muted)', fontSize: 10 },
      labelBgStyle: { fill: 'var(--panel)', fillOpacity: 0.94 },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: edge.data.kind === 'contains' ? 1 : 1.6 },
    }
  }), [graph])
  const selectedNode = graph.nodes.find((node) => node.id === selectedId)
  const selectedEntity = selectedNode?.data
  const code = selectedEntity?.file?.source
  const excerpt = code === undefined ? null : sourceWindow(code, selectedEntity.line ?? 1)
  const limitNotes = [
    graph.omittedFunctions > 0 && `${graph.omittedFunctions} function node(s) not shown`,
    graph.omittedEdges > 0 && `${graph.omittedEdges} relationship(s) not shown`,
  ].filter(Boolean)

  return (
    <section className="codebase-graph-section" aria-labelledby="codebase-graph-heading">
      <header className="codebase-graph-heading">
        <div>
          <p className="eyebrow">02 / STRUCTURE</p>
          <h2 id="codebase-graph-heading">Dependency &amp; function map</h2>
          <p>Imports resolve only to files in this scan. Call links use unique static name matches.</p>
        </div>
        <div className="codebase-graph-legend" aria-label="Graph edge legend">
          <span><i className="graph-legend-import" /> Imports</span>
          <span><i className="graph-legend-call" /> Calls</span>
          <span><i className="graph-legend-contains" /> Defines</span>
        </div>
      </header>
      {limitNotes.length > 0 && (
        <p className="codebase-graph-limit" role="status">
          Graph display limits (500 nodes / 2,000 edges): {limitNotes.join(' · ')}.
        </p>
      )}
      {graph.nodes.length ? (
        <>
          <div className="codebase-graph-canvas" role="region" aria-label="Interactive dependency and function graph">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              colorMode={theme}
              fitView
              fitViewOptions={{ padding: 0.25, minZoom: 0.18, maxZoom: 1.1 }}
              nodesConnectable={false}
              nodesDraggable={false}
              onNodeClick={(_, node) => selectNode(node.id)}
            >
              <Background color="var(--line)" gap={24} size={1} />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          <section className="codebase-source-panel panel" aria-labelledby="codebase-source-heading">
            {selectedEntity && excerpt ? (
              <>
                <header className="codebase-source-heading">
                  <div>
                    <p className="eyebrow">{selectedEntity.kind === 'function' ? 'SELECTED FUNCTION' : 'SELECTED FILE'}</p>
                    <h3 id="codebase-source-heading">{selectedEntity.kind === 'function' ? selectedEntity.title : selectedEntity.file.path}</h3>
                    <p>{selectedEntity.kind === 'function' ? `${selectedEntity.file.path}:${selectedEntity.line}` : `${selectedEntity.file.language} · ${excerpt.totalLines} lines`}</p>
                  </div>
                  <span>Lines {excerpt.startLine}–{excerpt.endLine} of {excerpt.totalLines}</span>
                </header>
                <CodeExcerpt
                  source={code}
                  path={selectedEntity.file.path}
                  focusLine={selectedEntity.kind === 'function' ? selectedEntity.line : undefined}
                  excerpt={excerpt}
                />
              </>
            ) : <p className="codebase-source-empty">Select a file or function node to inspect its source.</p>}
          </section>
        </>
      ) : <p className="codebase-graph-empty">No source structure is available for this scan.</p>}
    </section>
  )
}
