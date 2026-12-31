import { describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { analyzeSource } from '../src/features/codebase-scan/analyzeSource'
import { extractSourceArchive } from '../src/features/codebase-scan/archive'
import { languageForPath, normalizeScanPath } from '../src/features/codebase-scan/scanUtils'

describe('client-side source analysis', () => {
  it('extracts JavaScript structure and reports source-backed static findings', async () => {
    const result = await analyzeSource({
      path: 'src/worker.js',
      source: `import { map } from './map.js'\n// TODO: review this path\nexport function scan(items) {\n  if (items.length) return eval(items[0])\n  return map(items)\n}`,
    })

    expect(result.functions).toMatchObject([{
      name: 'scan',
      line: 3,
      endLine: 6,
      parameters: ['items'],
      calls: ['eval', 'map'],
      branchCount: 1,
      returnCount: 2,
    }])
    expect(result.dependencies).toEqual(['./map.js'])
    expect(result.branchCount).toBe(1)
    expect(result.findings.map(({ ruleId }) => ruleId)).toEqual(['comment.marker', 'security.dynamic-execution'])
    expect(result.findings[0].line).toBe(2)
  })

  it('does not treat strings as comments and never executes scanned JavaScript', async () => {
    const marker = '__codexray_scan_test__'
    delete globalThis[marker]
    const result = await analyzeSource({
      path: 'main.ts',
      source: `const note = "eval(0); // TODO: text only";\nglobalThis.${marker} = true`,
    })

    expect(result.findings).toEqual([])
    expect(globalThis[marker]).toBeUndefined()
  })

  it('keeps comment line numbers stable after Unicode source text', async () => {
    const result = await analyzeSource({ path: 'unicode.js', source: 'const face = "😀"\n// FIXME: check this\n' })

    expect(result.findings[0].line).toBe(2)
  })

  it('records direct function calls without treating object methods as local call edges', async () => {
    const javascript = await analyzeSource({
      path: 'main.js',
      source: 'function run() { normalize(); model.normalize(); }',
    })
    const python = await analyzeSource({
      path: 'main.py',
      source: 'def run():\n    normalize()\n    model.normalize()\n',
    })

    expect(javascript.calls).toEqual(['normalize'])
    expect(python.calls).toEqual(['normalize'])
  })

  it('summarizes only the selected function body and skips nested callbacks', async () => {
    const result = await analyzeSource({
      path: 'async.js',
      source: 'async function loadItems(source) {\n  if (source) await fetchItems(source).then(() => { if (ready) return; })\n  throw new Error("failed")\n}',
    })

    expect(result.functions[0]).toMatchObject({
      name: 'loadItems',
      parameters: ['source'],
      calls: ['fetchItems'],
      branchCount: 1,
      returnCount: 0,
      async: true,
      hasAwait: true,
      hasThrow: true,
      hasBody: true,
    })
  })

  it('parses TSX syntax and reports malformed JavaScript as a finding', async () => {
    const component = await analyzeSource({
      path: 'Panel.tsx',
      source: 'type Props = { active: boolean }\nexport const Panel = ({ active }: Props) => active ? <div /> : null',
    })
    const invalid = await analyzeSource({ path: 'broken.js', source: 'function broken( {' })

    expect(component.functions).toMatchObject([{
      name: 'Panel',
      line: 2,
      parameters: ['destructured object'],
      branchCount: 1,
      returnCount: 0,
      expressionBody: true,
    }])
    expect(component.branchCount).toBe(1)
    expect(component.findings).toEqual([])
    expect(invalid.findings[0].ruleId).toBe('syntax.parse')
  })

  it('extracts Python functions, imports, and branch counts without running code', async () => {
    const result = await analyzeSource({
      path: 'app.py',
      source: 'import os\n\ndef run(items):\n    # FIXME: handle empty input\n    if items:\n        for item in items:\n            pass\n',
    })

    expect(result.functions).toEqual([{ name: 'run', line: 3 }])
    expect(result.dependencies).toEqual(['os'])
    expect(result.branchCount).toBe(2)
    expect(result.findings[0].ruleId).toBe('comment.marker')
  })

  it('recognizes C and C++ source structure and risky shell calls', async () => {
    const c = await analyzeSource({
      path: 'main.c',
      source: '#include <stdio.h>\nint main(void) {\n  if (ready) system(command);\n  return 0;\n}',
    })
    const cpp = await analyzeSource({
      path: 'hello.cpp',
      source: '#include <string>\nstd::string greet() {\n  return "hello";\n}',
    })

    expect(c.functions).toEqual([{ name: 'main', line: 2 }])
    expect(c.dependencies).toEqual(['stdio.h'])
    expect(c.findings[0].ruleId).toBe('security.dynamic-execution')
    expect(cpp.functions).toEqual([{ name: 'greet', line: 2 }])
    expect(cpp.dependencies).toEqual(['string'])
  })
})

describe('ZIP source intake', () => {
  it('extracts supported source files and skips unrelated archive entries', () => {
    const archive = zipSync({
      'project/main.py': strToU8('def main():\n    return 0\n'),
      'project/readme.md': strToU8('# not source'),
    })

    expect(extractSourceArchive(archive)).toEqual({
      sources: [{ path: 'project/main.py', source: 'def main():\n    return 0\n' }],
      skipped: 1,
    })
  })

  it('rejects unsafe archive paths and unsupported source encodings', () => {
    const traversal = zipSync({ '../outside.py': strToU8('print("no")') })
    const invalidText = zipSync({ 'bad.py': new Uint8Array([0xff, 0xfe]) })

    expect(() => extractSourceArchive(traversal)).toThrow('Unsafe file path')
    expect(() => extractSourceArchive(invalidText)).toThrow('not valid UTF-8')
  })

  it('rejects archives with an oversized source entry before extracting it', () => {
    const oversized = zipSync({ 'large.py': strToU8('x'.repeat(2 * 1024 * 1024 + 1)) })

    expect(() => extractSourceArchive(oversized)).toThrow('per-file limit')
  })

  it('normalizes safe relative paths and detects languages by extension', () => {
    expect(normalizeScanPath('src\\main.CPP')).toBe('src/main.CPP')
    expect(languageForPath('src/main.CPP')).toBe('cpp')
    expect(() => normalizeScanPath('C:\\private\\main.py')).toThrow('Unsafe file path')
  })
})
