const LANGUAGE_NAMES = {
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
  python: 'Python',
  typescript: 'TypeScript',
}
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }

export const ISSUE_CATEGORY_LABELS = {
  bug: 'Syntax issue',
  'code-smell': 'Code smell',
  other: 'Other',
  security: 'Security risk',
}

export function findingCategory(finding) {
  if (finding.ruleId?.startsWith('security.')) return 'security'
  if (finding.ruleId === 'syntax.parse') return 'bug'
  if (finding.ruleId === 'comment.marker') return 'code-smell'
  return 'other'
}

export function collectReviewFindings(scanResult) {
  return (scanResult?.files ?? [])
    .flatMap((file) => (file.findings ?? []).map((finding) => ({ ...finding, path: file.path, category: findingCategory(finding) })))
    .sort((left, right) => (SEVERITY_ORDER[left.severity] ?? 3) - (SEVERITY_ORDER[right.severity] ?? 3)
      || left.path.localeCompare(right.path)
      || left.line - right.line)
}

export function reviewFunctionKey(fn, index) {
  return `${fn.name}:${fn.line}:${index}`
}

function countLabel(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

function boundedList(items, limit = 6) {
  const shown = items.slice(0, limit)
  const suffix = items.length > limit ? ` and ${items.length - limit} more` : ''
  return `${shown.join(', ')}${suffix}`
}

export function explainFile(file) {
  const language = LANGUAGE_NAMES[file.language] ?? file.language
  const functions = file.functions ?? []
  const dependencies = file.dependencies ?? []
  const calls = file.calls ?? []
  const findingCount = (file.findings ?? []).length
  const bullets = [
    `The scan recognized ${countLabel(functions.length, 'function')} and ${countLabel(file.branchCount, 'decision point')} in this file.`,
    dependencies.length
      ? `Import or include references: ${boundedList(dependencies)}.`
      : 'No import or include references were detected.',
    calls.length
      ? `Static call names found across the file: ${boundedList(calls)}. These are not assigned to a specific function.`
      : 'No direct function-call names were recognized by the enabled checks.',
    findingCount
      ? `${countLabel(findingCount, 'finding')} matched the enabled static checks.`
      : 'No finding matched the enabled static checks.',
    'This is a structure-based summary. The scan does not execute the file or infer runtime values.',
  ]
  return {
    title: file.path,
    summary: `${language} source file, ${countLabel(file.lines, 'line')}.`,
    bullets,
    scope: file.language === 'javascript' || file.language === 'typescript'
      ? 'JavaScript and TypeScript structure is parser-backed; enabled findings remain static checks.'
      : 'Python and C/C++ structure is best-effort heuristic analysis.',
  }
}

export function explainFunction(file, fn) {
  const language = LANGUAGE_NAMES[file.language] ?? file.language
  if (!Array.isArray(fn.parameters)) {
    return {
      title: `${fn.name}()`,
      summary: `The text analyzer recognized ${fn.name} at ${file.path}:${fn.line}.`,
      bullets: [
        `This ${language} function signature was found at line ${fn.line}.`,
        'The current text-based analyzer does not derive function-specific parameters, calls, or control flow.',
        'This summary describes recognized structure only; it does not predict runtime behavior.',
      ],
      scope: 'Function-body analysis is heuristic for Python and C/C++.',
    }
  }

  const bullets = [
    fn.parameters.length
      ? `Recognized parameters: ${boundedList(fn.parameters)}.`
      : 'No parameters were recognized.',
  ]
  if (!fn.hasBody) {
    bullets.push('This is a declaration without a function body.')
  } else {
    bullets.push(fn.calls.length
      ? `Direct identifier calls in this function: ${boundedList(fn.calls)}.`
      : 'No direct identifier calls were recognized in this function.')
    bullets.push(fn.branchCount
      ? `The parsed body contains ${countLabel(fn.branchCount, 'decision point')}.`
      : 'No decision points were recognized in the parsed body.')
    if (fn.expressionBody) bullets.push('This expression-bodied function returns the expression value implicitly.')
    else if (fn.returnCount) bullets.push(`${countLabel(fn.returnCount, 'explicit return statement')} found in the parsed body.`)
    else bullets.push('No explicit return statement was recognized in the parsed body.')
    if (fn.async) bullets.push(fn.hasAwait ? 'The function is async and contains an await expression.' : 'The function is marked async; no await expression was recognized.')
    if (fn.hasThrow) bullets.push('The parsed body contains a throw statement.')
  }
  bullets.push('The explanation is generated from parsed syntax. It does not execute the function or establish what values it returns.')
  return {
    title: `${fn.name}()`,
    summary: `${language} function declared in ${file.path} at line ${fn.line}.`,
    bullets,
    scope: 'Nested functions are summarized separately; member-method calls are not treated as local function calls.',
  }
}
