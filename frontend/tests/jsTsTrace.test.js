import { describe, expect, it } from 'vitest'
import { LANGUAGE_EXAMPLES } from '../src/features/execution-visualization/languagePresets'
import { runJsTsTrace } from '../src/services/jsTsTrace'

describe('JavaScript and TypeScript traces', () => {
  it('captures JavaScript line state, mutated arrays, and console output', async () => {
    const trace = await runJsTsTrace('var values = [1];\nvalues.push(2);\nconsole.log(values);')

    expect(trace.error).toBeNull()
    expect(trace.output).toBe('[1, 2]\n')
    expect(trace.steps.map((step) => step.line)).toEqual([1, 2, 3, 3])
    expect(trace.steps[2].heap[trace.steps[2].frames[0].locals.values.ref].items).toHaveLength(2)
  })

  it('maps TypeScript frames and lines back to the original source', async () => {
    const trace = await runJsTsTrace([
      'function add(a: number, b: number): number {',
      '  const result = a + b;',
      '  return result;',
      '}',
      'const total = add(2, 3);',
      'console.log(total);',
    ].join('\n'), [], 'typescript')

    const callStep = trace.steps.find((step) => step.line === 2)
    expect(trace.error).toBeNull()
    expect(trace.output).toBe('5\n')
    expect(callStep.frames.map((frame) => frame.name)).toEqual(['<module>', 'add'])
    expect(callStep.frames.at(-1).locals.a).toEqual({ type: 'number', v: '2' })
  })

  it('echoes provided input and reports a missing-input runtime error', async () => {
    const complete = await runJsTsTrace('var name = input("Name: ");\nconsole.log(name);', ['Ada'])
    const missing = await runJsTsTrace('var name = input("Name: ");')

    expect(complete.output).toBe('Name: Ada\nAda\n')
    expect(complete.error).toBeNull()
    expect(missing.error).toMatchObject({ type: 'Error', line: 1 })
  })

  it('returns a source-line syntax error for invalid TypeScript', async () => {
    const trace = await runJsTsTrace('const count: = 3;', [], 'typescript')

    expect(trace.steps).toHaveLength(0)
    expect(trace.error).toMatchObject({ type: 'SyntaxError', line: 1 })
  })

  it('transpiles modern JavaScript while preserving source lines', async () => {
    const trace = await runJsTsTrace('const values = [1, 2];\nconsole.log(values);')

    expect(trace.error).toBeNull()
    expect(trace.output).toBe('[1, 2]\n')
    expect(trace.steps.map((step) => step.line)).toEqual([1, 2, 2])
  })

  it('reports unsupported modules and asynchronous syntax instead of running partial code', async () => {
    const moduleTrace = await runJsTsTrace('import value from "library";')
    const asyncTrace = await runJsTsTrace('async function load() {}', [], 'typescript')

    expect(moduleTrace.error).toMatchObject({ type: 'UnsupportedSyntax', line: 1 })
    expect(asyncTrace.error).toMatchObject({ type: 'UnsupportedSyntax', line: 1 })
  })

  it.each(Object.entries(LANGUAGE_EXAMPLES).filter(([language]) => ['javascript', 'typescript'].includes(language)))('runs all built-in %s examples', async (language, examples) => {
    for (const example of examples) {
      const inputs = example.inputs ? example.inputs.split('\n') : []
      const trace = await runJsTsTrace(example.code, inputs, language)

      expect(trace.error, example.title).toBeNull()
      expect(trace.output, example.title).not.toBe('')
      expect(trace.steps.length, example.title).toBeGreaterThan(0)
    }
  })
})
