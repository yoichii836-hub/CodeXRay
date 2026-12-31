import { parse } from '@babel/parser'
import { languageForPath } from './scanUtils'

const MAX_FINDINGS_PER_FILE = 250
const FUNCTION_NODE_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression',
  'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod', 'TSDeclareFunction'])
const BRANCH_NODE_TYPES = new Set(['IfStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement',
  'WhileStatement', 'DoWhileStatement', 'ConditionalExpression', 'CatchClause'])

function maskSource(source, language) {
  const code = source.split('')
  const comments = source.split('').map((character) => character === '\n' || character === '\r' ? character : ' ')
  const python = language === 'python'
  let index = 0

  const blank = (start, end, destination = code) => {
    for (let cursor = start; cursor < end; cursor += 1) {
      if (source[cursor] !== '\n' && source[cursor] !== '\r') destination[cursor] = ' '
    }
  }

  while (index < source.length) {
    const current = source[index]
    const next = source[index + 1]
    if ((python && current === '#') || (!python && current === '/' && next === '/')) {
      const start = index
      while (index < source.length && source[index] !== '\n') index += 1
      for (let cursor = start; cursor < index; cursor += 1) comments[cursor] = source[cursor]
      blank(start, index)
      continue
    }
    if (!python && current === '/' && next === '*') {
      const start = index
      index += 2
      while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) index += 1
      index = Math.min(source.length, index + 2)
      for (let cursor = start; cursor < index; cursor += 1) comments[cursor] = source[cursor]
      blank(start, index)
      continue
    }
    if (current === '"' || current === "'") {
      const start = index
      const triple = python && source.slice(index, index + 3) === current.repeat(3)
      const delimiter = triple ? current.repeat(3) : current
      index += delimiter.length
      while (index < source.length) {
        if (source[index] === '\\') {
          index += 2
          continue
        }
        if (source.startsWith(delimiter, index)) {
          index += delimiter.length
          break
        }
        if (!triple && (source[index] === '\n' || source[index] === '\r')) break
        index += 1
      }
      blank(start, Math.min(index, source.length))
      continue
    }
    index += 1
  }

  return { code: code.join(''), comments: comments.join('') }
}

function lineAt(source, offset) {
  return source.slice(0, offset).split('\n').length
}

function finding(path, ruleId, severity, line, message, suggestion, unique = '') {
  return { id: `${path}:${line}:${ruleId}${unique ? `:${unique}` : ''}`, ruleId, severity, line, message, suggestion }
}

function collectComments(comments, path) {
  const findings = []
  let truncated = false
  for (const [index, line] of comments.split('\n').entries()) {
    const marker = /\b(TODO|FIXME|XXX)\b\s*:?\s*(.*)/i.exec(line)
    if (marker) {
      if (findings.length >= MAX_FINDINGS_PER_FILE) {
        truncated = true
        break
      }
      findings.push(finding(path, 'comment.marker', 'low', index + 1,
        `${marker[1].toUpperCase()} marker${marker[2].trim() ? `: ${marker[2].trim().slice(0, 180)}` : ''}.`,
        'Resolve the note or remove the marker when it is no longer needed.'))
    }
  }
  return { findings, truncated }
}

function collectDynamicExecution(source, language, path) {
  const checks = language === 'python'
    ? [
      [/\b(?:eval|exec)\s*\(/g, 'Dynamic Python evaluation can execute input as code.'],
      [/\bsubprocess\.\w+\s*\([^)]*\bshell\s*=\s*True\b/g, 'Shell-backed subprocess calls need careful input handling.'],
    ]
    : language === 'c' || language === 'cpp'
      ? [[/\b(?:system|popen)\s*\(/g, 'Shell process calls should not receive untrusted input.']]
      : [
        [/\beval\s*\(/g, 'Dynamic evaluation can execute input as code.'],
        [/\bnew\s+Function\s*\(/g, 'Dynamic function construction can execute input as code.'],
        [/\b(?:innerHTML|outerHTML)\s*=/g, 'HTML string assignment may require sanitization.'],
      ]

  const findings = []
  let truncated = false
  for (const [pattern, message] of checks) {
    for (const match of source.matchAll(pattern)) {
      if (findings.length >= MAX_FINDINGS_PER_FILE) {
        truncated = true
        break
      }
      findings.push(finding(path, 'security.dynamic-execution', 'medium', lineAt(source, match.index), message,
        'Review the data flow and prefer a non-executable or safely encoded alternative.', String(match.index)))
    }
    if (truncated) break
  }
  return { findings, truncated }
}

function branchCountForText(source, language) {
  const patterns = language === 'python'
    ? [/\b(?:if|elif|for|while|except)\b/g, /\b(?:and|or)\b/g]
    : [/\b(?:if|for|while|case|catch)\b/g, /&&|\|\||\?(?!=)/g]
  return patterns.reduce((total, pattern) => total + [...source.matchAll(pattern)].length, 0)
}

function textStructure(code, language) {
  const functions = []
  const dependencies = new Set()
  const calls = new Set()
  const pattern = language === 'python'
    ? /^[ \t]*(?:async[ \t]+)?def[ \t]+([A-Za-z_]\w*)[ \t]*\(/gm
    : /^[ \t]*(?:[A-Za-z_]\w*(?:::\w+)*(?:[ \t]*[*&])?[ \t]+)+([A-Za-z_]\w*)[ \t]*\([^;{}]*\)\s*(?:const\s*)?\{/gm

  let functionCursor = 0
  let functionLine = 1
  for (const match of code.matchAll(pattern)) {
    while (functionCursor < match.index) {
      if (code[functionCursor] === '\n') functionLine += 1
      functionCursor += 1
    }
    functions.push({ name: match[1], line: functionLine })
  }

  const declarations = new Set(functions.map((fn) => `${fn.line}:${fn.name}`))
  let callCursor = 0
  let callLine = 1
  for (const match of code.matchAll(/(^|[^\w.$])([A-Za-z_]\w*)\s*\(/g)) {
    const name = match[2]
    if (['if', 'elif', 'for', 'while', 'switch', 'catch', 'except', 'with', 'def', 'class', 'sizeof'].includes(name)) continue
    const offset = match.index + match[1].length
    while (callCursor < offset) {
      if (code[callCursor] === '\n') callLine += 1
      callCursor += 1
    }
    if (declarations.has(`${callLine}:${name}`)) continue
    calls.add(name)
  }

  if (language === 'python') {
    for (const match of code.matchAll(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
      dependencies.add(match[1] ?? match[2])
    }
  } else {
    for (const match of code.matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)) dependencies.add(match[1])
  }

  return { functions, dependencies: [...dependencies].sort(), calls: [...calls].sort(), branchCount: branchCountForText(code, language) }
}

function parameterLabel(parameter) {
  if (parameter.type === 'Identifier') return parameter.name
  if (parameter.type === 'AssignmentPattern') return parameterLabel(parameter.left)
  if (parameter.type === 'RestElement') return `...${parameterLabel(parameter.argument)}`
  if (parameter.type === 'ObjectPattern') return 'destructured object'
  if (parameter.type === 'ArrayPattern') return 'destructured array'
  if (parameter.type === 'TSParameterProperty') return parameterLabel(parameter.parameter)
  return 'input'
}

function summarizeFunction(node) {
  const calls = new Set()
  let branchCount = 0
  let returnCount = 0
  let hasAwait = false
  let hasThrow = false
  const visitBody = (current) => {
    if (!current || typeof current !== 'object') return
    if (FUNCTION_NODE_TYPES.has(current.type)) return
    if (BRANCH_NODE_TYPES.has(current.type) || (current.type === 'SwitchCase' && current.test)
      || (current.type === 'LogicalExpression' && ['&&', '||', '??'].includes(current.operator))) branchCount += 1
    if (current.type === 'ReturnStatement') returnCount += 1
    if (current.type === 'AwaitExpression') hasAwait = true
    if (current.type === 'ThrowStatement') hasThrow = true
    if (['CallExpression', 'OptionalCallExpression'].includes(current.type) && current.callee?.type === 'Identifier') {
      calls.add(current.callee.name)
    }
    for (const [key, value] of Object.entries(current)) {
      if (['loc', 'start', 'end', 'extra', 'comments', 'leadingComments', 'innerComments', 'trailingComments', 'tokens', 'errors'].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => visitBody(child))
      else if (value && typeof value === 'object') visitBody(value)
    }
  }
  visitBody(node.body)
  return {
    endLine: node.loc?.end.line ?? node.loc?.start.line ?? 1,
    parameters: (node.params ?? []).map(parameterLabel),
    calls: [...calls].sort(),
    branchCount,
    returnCount,
    async: Boolean(node.async),
    hasAwait,
    hasThrow,
    hasBody: Boolean(node.body),
    expressionBody: node.body?.type !== undefined && node.body.type !== 'BlockStatement',
  }
}

function parsedStructure(source, path, language) {
  const functions = []
  const dependencies = new Set()
  const calls = new Set()
  let branchCount = 0
  let functionIndex = 0
  const findings = []
  const plugins = []
  if (language === 'typescript') plugins.push('typescript')
  if (/\.(?:jsx|tsx)$/i.test(path)) plugins.push('jsx')
  let ast
  try {
    ast = parse(source, { sourceType: 'unambiguous', sourceFilename: path, plugins })
  } catch (error) {
    findings.push(finding(path, 'syntax.parse', 'high', error.loc?.line ?? 1,
      String(error.message ?? error).slice(0, 240), 'Fix the syntax error before relying on analysis results.'))
    return { functions, dependencies: [], calls: [], branchCount, findings }
  }

  const visit = (node, parent = null) => {
    if (!node || typeof node !== 'object') return
    const type = node.type
    if (FUNCTION_NODE_TYPES.has(type)) {
      functionIndex += 1
      const variableName = parent?.type === 'VariableDeclarator' && parent.id?.type === 'Identifier'
        ? parent.id.name
        : parent?.type === 'ObjectProperty' && (parent.key?.type === 'Identifier' || parent.key?.type === 'StringLiteral')
          ? parent.key.name ?? parent.key.value
          : null
      const name = node.id?.name ?? node.key?.name ?? node.key?.value ?? variableName ?? `anonymous-${functionIndex}`
      functions.push({ name, line: node.loc?.start.line ?? 1, ...summarizeFunction(node) })
    }

    if (BRANCH_NODE_TYPES.has(type)) branchCount += 1
    if (type === 'SwitchCase' && node.test) branchCount += 1
    if (type === 'LogicalExpression' && ['&&', '||', '??'].includes(node.operator)) {
      branchCount += 1
    }
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(type) && node.source?.value) {
      dependencies.add(node.source.value)
    }
    if (type === 'CallExpression' || type === 'OptionalCallExpression') {
      const callee = node.callee
      if (callee?.type === 'Identifier') calls.add(callee.name)
      else if (callee?.type === 'Import' && node.arguments[0]?.value) {
        dependencies.add(node.arguments[0].value)
      }
      if (callee?.type === 'Identifier' && callee.name === 'require' && node.arguments[0]?.value) {
        dependencies.add(node.arguments[0].value)
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'extra', 'comments', 'leadingComments', 'innerComments', 'trailingComments', 'tokens', 'errors'].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => visit(child, node))
      else if (value && typeof value === 'object') visit(value, node)
    }
  }
  visit(ast.program)
  return { functions, dependencies: [...dependencies].sort(), calls: [...calls].sort(), branchCount, findings }
}

export async function analyzeSource({ path, source }) {
  const language = languageForPath(path)
  if (!language) throw new Error(`${path} is not a supported source file.`)
  const normalizedSource = source.replace(/\r\n?/g, '\n')
  const masked = maskSource(normalizedSource, language)
  const structure = language === 'javascript' || language === 'typescript'
    ? parsedStructure(normalizedSource, path, language)
    : { ...textStructure(masked.code, language), findings: [] }
  const comments = collectComments(masked.comments, path)
  const dynamicChecks = collectDynamicExecution(masked.code, language, path)
  const allFindings = [
    ...structure.findings,
    ...comments.findings,
    ...dynamicChecks.findings,
  ]
  const lines = normalizedSource.length ? normalizedSource.split('\n').length : 0
  const branchCount = structure.branchCount

  return {
    path,
    language,
    source: normalizedSource,
    lines,
    bytes: new TextEncoder().encode(normalizedSource).byteLength,
    functions: structure.functions,
    dependencies: structure.dependencies,
    calls: structure.calls ?? [],
    branchCount,
    estimatedComplexity: 1 + branchCount,
    findings: allFindings,
    findingsTruncated: comments.truncated || dynamicChecks.truncated,
  }
}
