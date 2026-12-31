import { originalPositionFor, TraceMap } from '@jridgewell/trace-mapping'
import Interpreter from 'js-interpreter'

const LIMITS = {
  maxCodeChars: 20000,
  maxSteps: 600,
  maxOutputChars: 10000,
  maxItems: 30,
  maxString: 200,
  maxHeapObjects: 80,
  maxStackDepth: 60,
  maxOperations: 500000,
}

const BUILTIN_NAMES = new Set(Object.keys(new Interpreter('').globalScope.object.properties))
const CUSTOM_GLOBALS = new Set(['console', 'input', 'readline', 'prompt'])
const FRAME_HIDDEN = new Set(['arguments', 'this'])

function lineFor(map, line) {
  if (!map || !line) return line || 1
  return originalPositionFor(map, { line, column: 0 }).line ?? line
}

function syntaxError(error, map) {
  const message = String(error?.message ?? error).slice(0, 500)
  const generatedLine = Number(message.match(/(?:code|main\.(?:js|ts)):(\d+):/)?.[1]) || 1
  return { type: error?.name || 'SyntaxError', message, line: lineFor(map, generatedLine) }
}

function isLine(stack, previousStack) {
  if (!stack.length) return false
  const state = stack[stack.length - 1]
  const node = state.node
  if (!node) return false
  const type = node.type
  if (type !== 'VariableDeclaration' && type.substr(-9) !== 'Statement') return false
  if (type === 'BlockStatement') return false
  if (type === 'VariableDeclaration' && stack[stack.length - 2]?.node?.type === 'ForStatement') return false
  if (previousStack[previousStack.length - 1] === state) return false
  if (previousStack.includes(state) && !['ForStatement', 'WhileStatement', 'DoWhileStatement'].includes(type)) return false
  previousStack.splice(0, previousStack.length, ...stack)
  return true
}

function describeValue(value, interpreter, depth = 0, seen = new Set()) {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value !== 'object') return typeof value === 'string' ? value : String(value)
  if (!(value instanceof Interpreter.Object)) return '[Object]'
  if (value.class === 'Function') return `function ${value.properties.name || 'anonymous'}()`
  if (['String', 'Number', 'Boolean'].includes(value.class)) return String(value.data)
  if (seen.has(value)) return '[Circular]'
  if (depth >= 3) return value.class === 'Array' ? '[…]' : '{…}'
  const nextSeen = new Set(seen).add(value)
  const properties = value.properties
  if (interpreter.isa(value, interpreter.ARRAY)) {
    const items = Object.keys(properties)
      .filter((key) => /^(0|[1-9]\d*)$/.test(key))
      .sort((a, b) => Number(a) - Number(b))
      .slice(0, 12)
      .map((key) => describeValue(properties[key], interpreter, depth + 1, nextSeen))
    if (Number(properties.length) > 12) items.push('…')
    return `[${items.join(', ')}]`
  }
  const entries = Object.keys(properties)
    .filter((key) => key !== 'prototype')
    .slice(0, 12)
    .map((key) => `${key}: ${describeValue(properties[key], interpreter, depth + 1, nextSeen)}`)
  if (Object.keys(properties).length > 12) entries.push('…')
  return `{${entries.join(', ')}}`
}

function createSerializer(interpreter) {
  const refs = new WeakMap()
  let nextRef = 0
  let objectCount = 0

  function valueOf(value, heap, depth = 0, seen = new Set()) {
    if (value === undefined) return { type: 'undefined', v: 'undefined' }
    if (value === null) return { type: 'null', v: 'null' }
    if (typeof value === 'string') {
      const clipped = value.length > LIMITS.maxString ? `${value.slice(0, LIMITS.maxString)}…` : value
      return { type: 'string', v: JSON.stringify(clipped) }
    }
    if (typeof value === 'number' || typeof value === 'boolean') return { type: typeof value, v: String(value) }
    if (!(value instanceof Interpreter.Object)) return { type: 'object', v: '[unavailable]' }
    if (value.class === 'Function') return { type: 'function', v: `function ${value.properties.name || 'anonymous'}` }
    if (['String', 'Number', 'Boolean'].includes(value.class)) {
      return { type: value.class.toLowerCase(), v: String(value.data) }
    }
    if (depth >= 6) return { type: value.class === 'Array' ? 'Array' : 'Object', v: '<depth limit>' }

    let ref = refs.get(value)
    if (!ref) {
      if (objectCount >= LIMITS.maxHeapObjects) return { type: value.class === 'Array' ? 'Array' : 'Object', v: '<object limit>' }
      ref = String(++nextRef)
      refs.set(value, ref)
      objectCount += 1
    }
    const isArray = interpreter.isa(value, interpreter.ARRAY)
    const type = isArray ? 'Array' : 'Object'
    if (seen.has(value)) return { type, ref }
    if (!heap[ref]) heap[ref] = { type: isArray ? 'array' : 'object', kind: isArray ? 'sequence' : 'mapping', items: [] }

    const nextSeen = new Set(seen).add(value)
    const properties = value.properties
    let keys = Object.keys(properties).filter((key) => key !== 'prototype')
    if (isArray) {
      keys = keys.filter((key) => /^(0|[1-9]\d*)$/.test(key)).sort((a, b) => Number(a) - Number(b))
    }
    const shown = keys.slice(0, LIMITS.maxItems)
    heap[ref].items = shown.map((key) => [
      isArray ? key : key.slice(0, LIMITS.maxString),
      valueOf(properties[key], heap, depth + 1, nextSeen),
    ])
    heap[ref].more = Math.max(0, keys.length - shown.length)
    return { type, ref }
  }

  return valueOf
}

function snapshot(interpreter, currentLine, event, outputLength, valueOf, scopeLines, scopeIds) {
  const stack = interpreter.getStateStack()
  const scopes = []
  for (const state of stack) {
    if (!state.scope || scopes[scopes.length - 1] === state.scope) continue
    scopes.push(state.scope)
  }
  if (!scopes.includes(interpreter.globalScope)) scopes.unshift(interpreter.globalScope)

  const activeCalls = stack
    .filter((state) => state.node?.type === 'CallExpression' && state.func_?.node)
    .map((state) => state.func_)
  const functionScopes = scopes.filter((scope) => scope !== interpreter.globalScope
    && Object.prototype.hasOwnProperty.call(scope.object.properties, 'arguments'))
  const visibleScopes = [interpreter.globalScope, ...functionScopes]
  const heap = {}
  const frames = visibleScopes.map((scope, index) => {
    const func = scope === interpreter.globalScope ? null : activeCalls[index - 1]
    const properties = scope.object.properties
    const names = Object.keys(properties).filter((name) => {
      if (FRAME_HIDDEN.has(name)) return false
      if (scope === interpreter.globalScope) return !BUILTIN_NAMES.has(name) && !CUSTOM_GLOBALS.has(name)
      return true
    })
    const locals = {}
    for (const name of names) locals[name] = valueOf(properties[name], heap)
    const args = func?.node?.params?.map((param) => param.name).filter(Boolean) ?? []
    return {
      id: scope === interpreter.globalScope ? 0 : scopeIds.get(scope),
      name: scope === interpreter.globalScope ? '<module>' : String(func?.properties?.name || 'function'),
      line: scopeLines.get(scope) ?? currentLine,
      args,
      locals,
    }
  })

  return { line: currentLine, event, frames, heap, outputLength }
}

async function transpile(source, language) {
  if (language === 'javascript') {
    try {
      new Interpreter(source)
      return { code: source, sourceMap: null }
    } catch {
      // Modern JavaScript is lowered only when the ES5 interpreter needs it.
    }
  }

  const tsModule = await import('typescript')
  const ts = tsModule.default ?? tsModule
  const fileName = language === 'typescript' ? 'main.ts' : 'main.js'
  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true,
    language === 'typescript' ? ts.ScriptKind.TS : ts.ScriptKind.JS)
  let unsupported
  const inspect = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isExportAssignment(node)
      || (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword)) {
      unsupported = { message: 'Modules are not available in the local step debugger.', line: node.getStart(sourceFile) }
      return
    }
    if (ts.isAwaitExpression(node) || node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)) {
      unsupported = { message: 'Asynchronous code is not available in the local step debugger.', line: node.getStart(sourceFile) }
      return
    }
    ts.forEachChild(node, inspect)
  }
  inspect(sourceFile)
  if (unsupported) {
    return {
      error: {
        type: 'UnsupportedSyntax',
        message: unsupported.message,
        line: sourceFile.getLineAndCharacterOfPosition(unsupported.line).line + 1,
      },
    }
  }

  const result = ts.transpileModule(source, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: {
      allowJs: true,
      downlevelIteration: false,
      module: ts.ModuleKind.CommonJS,
      sourceMap: true,
      target: ts.ScriptTarget.ES5,
    },
  })
  const diagnostics = (result.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
  if (diagnostics.length) {
    const diagnostic = diagnostics[0]
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    const line = diagnostic.file && diagnostic.start !== undefined
      ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1
      : 1
    return { error: { type: 'SyntaxError', message, line } }
  }
  return { code: result.outputText, sourceMap: result.sourceMapText ? new TraceMap(result.sourceMapText) : null }
}

export async function runJsTsTrace(source, inputs = [], language = 'javascript') {
  if (!['javascript', 'typescript'].includes(language)) throw new Error(`Unsupported language: ${language}`)
  if (source.length > LIMITS.maxCodeChars) throw new Error('Code is too long (20,000 characters maximum).')

  const compiled = await transpile(source, language)
  if (compiled.error) return { steps: [], output: '', error: compiled.error, truncated: null }

  const result = { steps: [], output: '', error: null, truncated: null }
  const feed = [...inputs]
  let outputLength = 0
  const writeOutput = (text) => {
    if (result.truncated) return
    const remaining = LIMITS.maxOutputChars - outputLength
    result.output += text.slice(0, Math.max(0, remaining))
    outputLength = result.output.length
    if (text.length > remaining) result.truncated = 'Output limit reached'
  }
  let interpreter
  try {
    interpreter = new Interpreter(compiled.code, (vm, globalObject) => {
      const consoleObject = vm.nativeToPseudo({})
      const log = vm.createNativeFunction((...args) => {
        writeOutput(`${args.map((arg) => describeValue(arg, vm)).join(' ')}\n`)
      })
      vm.setProperty(consoleObject, 'log', log)
      vm.setProperty(consoleObject, 'error', log)
      vm.setProperty(globalObject, 'console', consoleObject)
      const readInput = vm.createNativeFunction((prompt = '') => {
        if (prompt) writeOutput(describeValue(prompt, vm))
        if (!feed.length) throw new Error('No more input lines. Add them in the Program input box.')
        const answer = feed.shift()
        writeOutput(`${answer}\n`)
        return answer
      })
      for (const name of ['input', 'readline', 'prompt']) vm.setProperty(globalObject, name, readInput)
    })
  } catch (error) {
    return { ...result, error: syntaxError(error, compiled.sourceMap) }
  }

  const valueOf = createSerializer(interpreter)
  const oldStack = []
  const scopeLines = new WeakMap()
  const scopeIds = new WeakMap()
  let nextScopeId = 0
  let currentLine = 1
  let operations = 0
  let complete = false

  try {
    while (!complete) {
      const stateStack = interpreter.getStateStack()
      const currentState = stateStack[stateStack.length - 1]
      const generatedLine = currentState?.node?.loc?.start?.line ?? currentLine
      currentLine = lineFor(compiled.sourceMap, generatedLine)
      const lineBreak = isLine(stateStack, oldStack)
      if (lineBreak) {
        if (result.steps.length >= LIMITS.maxSteps) {
          result.truncated = 'Step limit reached'
          break
        }
        const activeScope = interpreter.getScope()
        scopeLines.set(activeScope, currentLine)
        for (const state of stateStack) {
          if (state.scope && state.scope !== interpreter.globalScope && !scopeIds.has(state.scope)) {
            scopeIds.set(state.scope, ++nextScopeId)
          }
        }
        const step = snapshot(interpreter, currentLine, 'line', outputLength, valueOf, scopeLines, scopeIds)
        result.steps.push(step)
        if (step.frames.length > LIMITS.maxStackDepth) {
          result.truncated = 'Call depth limit reached'
          break
        }
      }
      if (operations >= LIMITS.maxOperations) {
        result.truncated = 'Instruction limit reached'
        break
      }
      operations += 1
      complete = !interpreter.step()
      if (result.truncated === 'Output limit reached') break
    }
  } catch (error) {
    const issue = syntaxError(error, compiled.sourceMap)
    result.error = issue
    if (result.steps.length < LIMITS.maxSteps) {
      const step = snapshot(interpreter, issue.line, 'exception', outputLength, valueOf, scopeLines, scopeIds)
      step.exception = issue.type
      result.steps.push(step)
    }
  }

  if (complete && result.steps.length < LIMITS.maxSteps) {
    const finalLine = result.steps.at(-1)?.line ?? currentLine
    result.steps.push(snapshot(interpreter, finalLine, 'return', outputLength, valueOf, scopeLines, scopeIds))
  }
  return result
}
