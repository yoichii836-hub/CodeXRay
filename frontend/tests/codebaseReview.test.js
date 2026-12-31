import { describe, expect, it } from 'vitest'
import { collectReviewFindings, explainFile, explainFunction, findingCategory } from '../src/features/codebase-review/reviewData'

describe('codebase review helpers', () => {
  it('categorizes and orders findings by severity with their file locations', () => {
    const scanResult = {
      files: [
        { path: 'src/a.js', findings: [{ id: 'todo', ruleId: 'comment.marker', severity: 'low', line: 2 }] },
        { path: 'src/b.js', findings: [{ id: 'eval', ruleId: 'security.dynamic-execution', severity: 'medium', line: 4 }] },
        { path: 'src/c.js', findings: [{ id: 'parse', ruleId: 'syntax.parse', severity: 'high', line: 1 }] },
      ],
    }

    expect(collectReviewFindings(scanResult).map(({ id, path, category }) => [id, path, category])).toEqual([
      ['parse', 'src/c.js', 'bug'],
      ['eval', 'src/b.js', 'security'],
      ['todo', 'src/a.js', 'code-smell'],
    ])
    expect(findingCategory({ ruleId: 'unknown.rule' })).toBe('other')
  })

  it('explains file-wide evidence without attributing calls to a specific function', () => {
    const explanation = explainFile({
      path: 'src/main.py',
      language: 'python',
      lines: 12,
      branchCount: 2,
      functions: [{ name: 'main' }],
      dependencies: ['json'],
      calls: ['parse'],
      findings: [{ id: 'todo' }],
    })

    expect(explanation.summary).toBe('Python source file, 12 lines.')
    expect(explanation.bullets).toContain('Static call names found across the file: parse. These are not assigned to a specific function.')
    expect(explanation.scope).toContain('best-effort heuristic')
  })

  it('uses parsed per-function evidence and clearly limits text-only explanations', () => {
    const file = { path: 'src/tasks.ts', language: 'typescript' }
    const parsed = explainFunction(file, {
      name: 'loadTasks',
      line: 8,
      parameters: ['source'],
      calls: ['fetchTasks'],
      branchCount: 1,
      returnCount: 1,
      async: true,
      hasAwait: true,
      hasThrow: false,
      hasBody: true,
      expressionBody: false,
    })
    const heuristic = explainFunction({ ...file, language: 'c' }, { name: 'main', line: 1 })

    expect(parsed.summary).toBe('TypeScript function declared in src/tasks.ts at line 8.')
    expect(parsed.bullets).toContain('Direct identifier calls in this function: fetchTasks.')
    expect(parsed.bullets).toContain('The function is async and contains an await expression.')
    expect(parsed.bullets.at(-1)).toContain('does not execute')
    expect(heuristic.bullets[1]).toContain('does not derive function-specific parameters')
    expect(heuristic.scope).toContain('heuristic')
  })
})
