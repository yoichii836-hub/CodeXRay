import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildGraph } from '../src/components/HeapMemory/layout'
import OutputPanel from '../src/components/OutputPanel/OutputPanel'
import StepControls from '../src/components/StepControls/StepControls'
import VariableInspector from '../src/components/VariableInspector/VariableInspector'
import { preview, variableRows } from '../src/utils/trace'

afterEach(cleanup)

const int = (v) => ({ type: 'int', v: String(v) })
const list = { type: 'list', ref: '1' }
const step = (locals, items = []) => ({ line: 1, event: 'line', frames: [{ id: 1, name: '<module>', line: 1, args: [], locals }], heap: { 1: { type: 'list', kind: 'sequence', items } } })

describe('trace utils', () => {
  it('marks new, changed (including mutation) and deleted variables', () => {
    const rows = variableRows(step({ a: list, b: int(1) }), step({ a: list, c: int(2) }, [['0', int(9)]]))
    expect(rows.map((r) => [r.name, r.status])).toEqual([['a', 'changed'], ['c', 'new'], ['b', 'deleted']])
  })
  it('handles self-referencing lists', () => {
    expect(preview(list, step({}, [['0', list]]).heap)).toBe('[…]')
  })
  it('gives two names to one object in the memory graph', () => {
    const graph = buildGraph(step({ a: list, b: list }))
    expect(graph.nodes).toHaveLength(2)
    expect(graph.edges.map((e) => e.target)).toEqual(['o1', 'o1'])
  })
})

describe('components', () => {
  it('shows variables', () => {
    render(<VariableInspector step={step({ total: int(5) })} />)
    expect(screen.getByText('total')).toBeTruthy()
    expect(screen.getByText('new')).toBeTruthy()
  })
  it('shows completed program output after a run', () => {
    const trace = { output: 'Hello World\n', steps: [{ outputLength: 0 }, { outputLength: 12 }] }
    render(<OutputPanel trace={trace} step={trace.steps.at(-1)} />)
    expect(screen.getByText('Hello World')).toBeTruthy()
  })
  it('shows output accumulated at an earlier trace step', () => {
    const trace = { output: 'Hello World\n', steps: [{ outputLength: 0 }, { outputLength: 6 }, { outputLength: 12 }] }
    const { container } = render(<OutputPanel trace={trace} step={trace.steps[1]} />)
    expect(container.querySelector('pre').textContent).toBe('Hello ')
  })
  it('controls steps', () => {
    const player = { playing: false, delay: 700, go: vi.fn(), toggle: vi.fn(), setDelay: vi.fn() }
    render(<StepControls count={3} index={0} player={player} />)
    expect(screen.getByLabelText('Previous step').disabled).toBe(true)
    fireEvent.click(screen.getByLabelText('Next step'))
    expect(player.go).toHaveBeenCalledWith(1)
  })
})
