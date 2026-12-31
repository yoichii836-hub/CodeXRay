import { describe, expect, it } from 'vitest'
import { buildCodebaseGraph, deriveDashboardMetrics } from '../src/features/codebase-dashboard/dashboardData'
import { sourceWindow } from '../src/utils/sourceWindow'

const file = (path, overrides = {}) => ({
  path,
  language: path.endsWith('.py') ? 'python' : 'javascript',
  source: 'line 1\nline 2\nline 3\n',
  lines: 4,
  functions: [],
  dependencies: [],
  calls: [],
  branchCount: 0,
  estimatedComplexity: 1,
  findings: [],
  ...overrides,
})

describe('codebase dashboard metrics', () => {
  it('derives language, complexity and capped heuristic health from scan results', () => {
    const scanResult = {
      files: [
        file('src/main.js', {
          lines: 20,
          functions: [{ name: 'main', line: 1 }],
          branchCount: 4,
          estimatedComplexity: 5,
          findings: [{ severity: 'high' }, { severity: 'low' }],
        }),
        file('src/helper.py', {
          language: 'python',
          lines: 10,
          functions: [{ name: 'helper', line: 1 }],
          branchCount: 2,
          estimatedComplexity: 3,
        }),
      ],
    }

    expect(deriveDashboardMetrics(scanResult)).toMatchObject({
      fileCount: 2,
      totalLines: 30,
      functionCount: 2,
      branchCount: 6,
      findingCount: 2,
      complexityPoints: 8,
      averageComplexity: 4,
      healthScore: 79,
      severityCounts: { high: 1, medium: 0, low: 1 },
      languages: [
        { id: 'javascript', label: 'JavaScript', count: 1, percentage: 50 },
        { id: 'python', label: 'Python', count: 1, percentage: 50 },
      ],
    })
  })

  it('links only resolved project imports and unique static function-name matches', () => {
    const main = file('src/main.js', {
      functions: [{ name: 'run', line: 1 }],
      dependencies: ['./util.js'],
      calls: ['helper'],
    })
    const util = file('src/util.js', { functions: [{ name: 'helper', line: 1 }] })
    const graph = buildCodebaseGraph({ files: [main, util] })

    expect(graph.edges.map(({ data }) => data.kind).sort()).toEqual(['calls', 'contains', 'contains', 'imports'])
    expect(graph.edges.find(({ data }) => data.kind === 'imports')).toMatchObject({
      source: 'file:src/main.js',
      target: 'file:src/util.js',
    })
    expect(graph.edges.find(({ data }) => data.kind === 'calls')).toMatchObject({
      source: 'file:src/main.js',
      target: 'function:src/util.js:1:helper:0',
    })

    const ambiguous = buildCodebaseGraph({
      files: [main, util, file('src/other.js', { functions: [{ name: 'helper', line: 1 }] })],
    })
    expect(ambiguous.edges.some(({ data }) => data.kind === 'calls')).toBe(false)
  })

  it('caps graph nodes and builds a bounded source excerpt around the selected function', () => {
    const functions = Array.from({ length: 510 }, (_, index) => ({ name: `fn${index}`, line: index + 1 }))
    const graph = buildCodebaseGraph({ files: [file('large.js', { functions })] })
    const excerpt = sourceWindow(Array.from({ length: 200 }, (_, index) => `line ${index + 1}`).join('\n'), 100, 8)

    expect(graph.nodes).toHaveLength(500)
    expect(graph.omittedFunctions).toBe(11)
    expect(excerpt).toMatchObject({ startLine: 98, endLine: 105, totalLines: 200, focusLine: 100 })
    expect(excerpt.lines[0]).toEqual({ number: 98, text: 'line 98' })
    expect(excerpt.lines.at(-1)).toEqual({ number: 105, text: 'line 105' })
  })

  it('caps relationship edges for dense projects and reports omitted relationships', () => {
    const names = Array.from({ length: 500 }, (_, index) => `fn${index}`)
    const files = Array.from({ length: 10 }, (_, fileIndex) => {
      const start = fileIndex * 50
      return file(`file${fileIndex}.js`, {
        functions: names.slice(start, start + 50).map((name, index) => ({ name, line: index + 1 })),
        calls: names,
      })
    })
    const graph = buildCodebaseGraph({ files })

    expect(graph.edges).toHaveLength(2000)
    expect(graph.omittedFunctions).toBe(10)
    expect(graph.omittedEdges).toBe(2900)
  })
})
