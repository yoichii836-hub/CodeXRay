import { describe, expect, it } from 'vitest'
import { C_FAMILY_EXAMPLES, C_FAMILY_STARTERS } from '../src/features/execution-visualization/cFamilyPresets'
import { runCFamilyTrace } from '../src/services/cFamilyTrace'

describe('C and C++ educational traces', () => {
  it('traces C functions, loops, array state, and printf output', () => {
    const trace = runCFamilyTrace([
      '#include <stdio.h>',
      'int sum(int values[], int size) {',
      '  int total = 0;',
      '  for (int index = 0; index < size; index++) {',
      '    total += values[index];',
      '  }',
      '  return total;',
      '}',
      'int main(void) {',
      '  int values[3] = {2, 4, 6};',
      '  int result = sum(values, 3);',
      '  printf("Total: %d\\n", result);',
      '  return 0;',
      '}',
    ].join('\n'), [], 'c')

    expect(trace.error).toBeNull()
    expect(trace.output).toBe('Total: 12\n')
    expect(trace.steps.at(-1).frames.at(-1).name).toBe('main')
    expect(trace.steps.at(-1).programEnded).toBe(true)
    expect(trace.steps.some((step) => step.frames.some((frame) => frame.name === 'sum'))).toBe(true)
    expect(trace.steps.some((step) => step.line === 5)).toBe(true)
    const total = trace.steps.flatMap((step) => step.frames).find((frame) => frame.locals.total)
    expect(total.locals.total).toEqual({ type: 'int', v: '0' })
  })

  it.each(Object.entries(C_FAMILY_STARTERS))('runs the %s starter program', (language, starter) => {
    const trace = runCFamilyTrace(starter.code, [], language)

    expect(trace.error).toBeNull()
    expect(trace.output).toBe('Total: 15\n')
    expect(trace.steps.length).toBeGreaterThan(0)
  })

  it('traces C++ stream input and output', () => {
    const trace = runCFamilyTrace([
      '#include <iostream>',
      'int main() {',
      '  int score = 0;',
      '  std::cin >> score;',
      '  if (score >= 80) {',
      '    std::cout << "Grade: B" << std::endl;',
      '  } else {',
      '    std::cout << "Keep practicing" << std::endl;',
      '  }',
      '  return 0;',
      '}',
    ].join('\n'), ['86'], 'cpp')

    expect(trace.error).toBeNull()
    expect(trace.output).toBe('Grade: B\n')
    expect(trace.steps.some((step) => step.frames.some((frame) => frame.locals.score?.v === '86'))).toBe(true)
  })

  it('supports C scanf input and reports missing input', () => {
    const code = '#include <stdio.h>\nint main() { int score = 0; scanf("%d", &score); printf("%d\\n", score); }'
    const complete = runCFamilyTrace(code, ['42'], 'c')
    const missing = runCFamilyTrace(code, [], 'c')

    expect(complete.error).toBeNull()
    expect(complete.output).toBe('42\n')
    expect(missing.error).toMatchObject({ type: 'RuntimeError', line: 2 })
  })

  it('keeps the active call frame when a function raises a runtime error', () => {
    const trace = runCFamilyTrace([
      'int divide(int value) {',
      '  return value / 0;',
      '}',
      'int main() {',
      '  int result = divide(4);',
      '}',
    ].join('\n'), [], 'c')

    expect(trace.error).toMatchObject({ type: 'RuntimeError', line: 2 })
    expect(trace.steps.at(-1).frames.map((frame) => frame.name)).toEqual(['<module>', 'main', 'divide'])
  })

  it('preserves integer division, floating-point division, and const variables', () => {
    const arithmetic = runCFamilyTrace([
      '#include <stdio.h>',
      'int main() {',
      '  int whole = 5 / 2;',
      '  double fraction = 5 / 2.0;',
      '  printf("%d %.1f\\n", whole, fraction);',
      '}',
    ].join('\n'), [], 'c')
    const constant = runCFamilyTrace('int main() { const int value = 3; value = 4; }', [], 'cpp')

    expect(arithmetic.error).toBeNull()
    expect(arithmetic.output).toBe('2 2.5\n')
    expect(constant.error).toMatchObject({ type: 'RuntimeError', message: "Cannot modify constant 'value'." })
  })

  it('returns an explicit error for unsupported C++ classes', () => {
    const trace = runCFamilyTrace('class Box {};\nint main() { return 0; }', [], 'cpp')

    expect(trace.steps).toHaveLength(0)
    expect(trace.error).toMatchObject({ type: 'UnsupportedSyntax', line: 1 })
  })

  it('bounds loops and reports array index errors', () => {
    const loop = runCFamilyTrace('int main() { while (1) { } }', [], 'c')
    const bounds = runCFamilyTrace('int main() { int values[2] = {1, 2}; printf("%d", values[2]); }', [], 'c')

    expect(loop.truncated).toBe('Step limit reached')
    expect(loop.steps.length).toBeLessThanOrEqual(600)
    expect(bounds.error).toMatchObject({ type: 'RuntimeError', line: 1 })
  })

  it.each(Object.entries(C_FAMILY_EXAMPLES))('runs all built-in %s examples', (language, examples) => {
    const expectedOutput = {
      c: ['Average: 82.67\n', 'Grade: B\n', 'Updated value: 9\nArray: 1, 9, 3\n', 'Sorted: 1 2 4 5 \n', '5! = 120\n', 'Maximum: 9\n'],
      cpp: ['Average: 82.66666666666667\n', 'Grade: B\n', 'Updated value: 9\nArray: 1, 9, 3\n', 'Sorted: 1 2 4 5 \n', '5! = 120\n', 'Maximum: 9\n'],
    }[language]
    for (const [index, example] of examples.entries()) {
      const inputs = example.inputs ? example.inputs.split('\n') : []
      const trace = runCFamilyTrace(example.code, inputs, language)

      expect(trace.error, example.title).toBeNull()
      expect(trace.output, example.title).toBe(expectedOutput[index])
      expect(trace.steps.length, example.title).toBeGreaterThan(0)
    }
  })
})
