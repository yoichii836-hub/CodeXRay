const MAX_GRAPH_NODES = 500
const MAX_GRAPH_EDGES = 2000
const LANGUAGE_NAMES = {
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
  python: 'Python',
  typescript: 'TypeScript',
}
const SOURCE_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.c', '.h', '.cc', '.cpp', '.cxx', '.hh', '.hpp', '.hxx']

function normalizeRelativePath(path) {
  const parts = []
  for (const segment of path.replace(/\\/g, '/').split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      if (!parts.length) return null
      parts.pop()
    } else {
      parts.push(segment)
    }
  }
  return parts.join('/')
}

function sourceCandidates(file, dependency) {
  const path = dependency.replace(/\\/g, '/')
  if (!path || path.startsWith('/')) return []

  if (file.language === 'python') {
    const relative = /^(\.+)(.*)$/.exec(path)
    let base = ''
    let module = path
    if (relative) {
      const directory = file.path.split('/').slice(0, -1)
      for (let level = 1; level < relative[1].length; level += 1) {
        if (!directory.length) return []
        directory.pop()
      }
      base = directory.join('/')
      module = relative[2]
    }
    const modulePath = module.replace(/\./g, '/')
    const candidate = normalizeRelativePath([base, modulePath].filter(Boolean).join('/'))
    return candidate ? [candidate, `${candidate}.py`, `${candidate}/__init__.py`] : []
  }

  if (file.language === 'javascript' || file.language === 'typescript') {
    if (!path.startsWith('.') && !path.includes('/')) return []
    const directory = path.startsWith('.') ? file.path.split('/').slice(0, -1).join('/') : ''
    const candidate = normalizeRelativePath([directory, path].filter(Boolean).join('/'))
    if (!candidate) return []
    return [
      candidate,
      ...SOURCE_EXTENSIONS.map((extension) => `${candidate}${extension}`),
      ...SOURCE_EXTENSIONS.map((extension) => `${candidate}/index${extension}`),
    ]
  }

  const directory = file.path.split('/').slice(0, -1).join('/')
  const relative = normalizeRelativePath([directory, path].filter(Boolean).join('/'))
  const root = normalizeRelativePath(path)
  return [...new Set([relative, root].filter(Boolean))]
}

function resolveDependency(file, dependency, filesByPath) {
  for (const candidate of sourceCandidates(file, dependency)) {
    if (filesByPath.has(candidate)) return candidate
  }
  return null
}

export function deriveDashboardMetrics(scanResult) {
  const files = Array.isArray(scanResult?.files) ? scanResult.files : []
  const languages = files.reduce((counts, file) => {
    counts[file.language] = (counts[file.language] ?? 0) + 1
    return counts
  }, {})
  const severityCounts = files.reduce((counts, file) => {
    for (const item of file.findings ?? []) {
      if (Object.hasOwn(counts, item.severity)) counts[item.severity] += 1
    }
    return counts
  }, { high: 0, medium: 0, low: 0 })
  const totalLines = files.reduce((total, file) => total + file.lines, 0)
  const functionCount = files.reduce((total, file) => total + file.functions.length, 0)
  const branchCount = files.reduce((total, file) => total + file.branchCount, 0)
  const complexityPoints = files.reduce((total, file) => total + (file.estimatedComplexity ?? 1 + file.branchCount), 0)
  const averageComplexity = files.length ? complexityPoints / files.length : 0
  const penalty = severityCounts.high * 18
    + severityCounts.medium * 9
    + severityCounts.low * 3
    + Math.max(0, averageComplexity - 5) * 4
  const healthScore = Math.max(0, Math.min(100, Math.round(100 - penalty)))

  return {
    files,
    fileCount: files.length,
    totalLines,
    functionCount,
    branchCount,
    findingCount: Object.values(severityCounts).reduce((total, count) => total + count, 0),
    severityCounts,
    complexityPoints,
    averageComplexity,
    healthScore,
    languages: Object.entries(languages)
      .map(([id, count]) => ({ id, label: LANGUAGE_NAMES[id] ?? id, count, percentage: files.length ? count / files.length * 100 : 0 }))
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label)),
    complexityFiles: [...files]
      .sort((left, right) => (right.estimatedComplexity ?? 1 + right.branchCount) - (left.estimatedComplexity ?? 1 + left.branchCount) || left.path.localeCompare(right.path))
      .slice(0, 5),
  }
}

export function buildCodebaseGraph(scanResult) {
  const files = Array.isArray(scanResult?.files) ? scanResult.files : []
  const filesByPath = new Map(files.map((file) => [file.path, file]))
  const allFunctions = files.flatMap((file, fileIndex) => file.functions.map((fn, functionIndex) => ({
    ...fn,
    file,
    fileIndex,
    functionIndex,
    id: `function:${file.path}:${fn.line}:${fn.name}:${functionIndex}`,
  })))
  const functionNodesAllowed = Math.max(0, MAX_GRAPH_NODES - files.length)
  const visibleFunctions = allFunctions.slice(0, functionNodesAllowed)
  const nodes = files.map((file, index) => ({
    id: `file:${file.path}`,
    type: 'codebase',
    position: { x: 0, y: index * 190 },
    data: {
      entityId: `file:${file.path}`,
      kind: 'file',
      title: file.path,
      caption: `${LANGUAGE_NAMES[file.language] ?? file.language} · ${file.functions.length} function${file.functions.length === 1 ? '' : 's'}`,
      file,
    },
  }))
  const functionByName = new Map()
  for (const item of allFunctions) {
    const matches = functionByName.get(item.name) ?? []
    matches.push(item)
    functionByName.set(item.name, matches)
  }

  const functionNodes = visibleFunctions.map((item) => ({
    id: item.id,
    type: 'codebase',
    position: { x: 380, y: item.fileIndex * 190 + item.functionIndex * 108 },
    data: {
      entityId: item.id,
      kind: 'function',
      title: `${item.name}()`,
      caption: `${item.file.path}:${item.line}`,
      line: item.line,
      file: item.file,
    },
  }))
  nodes.push(...functionNodes)

  const edges = []
  const edgeIds = new Set()
  let omittedEdges = 0
  const addEdge = (kind, source, target) => {
    const id = `${kind}:${source}:${target}`
    if (edgeIds.has(id)) return
    edgeIds.add(id)
    if (edges.length >= MAX_GRAPH_EDGES) {
      omittedEdges += 1
      return
    }
    edges.push({ id, source, target, type: 'smoothstep', label: kind, data: { kind }, markerEnd: 'arrowclosed' })
  }

  for (const file of files) {
    const sourceId = `file:${file.path}`
    for (const dependency of file.dependencies ?? []) {
      const targetPath = resolveDependency(file, dependency, filesByPath)
      if (targetPath && targetPath !== file.path) addEdge('imports', sourceId, `file:${targetPath}`)
    }
  }

  const visibleFunctionIds = new Set(visibleFunctions.map((item) => item.id))
  for (const item of visibleFunctions) {
    const sameFileCall = (item.file.calls ?? []).includes(item.name) && functionByName.get(item.name)?.length === 1
    if (!sameFileCall) addEdge('contains', `file:${item.file.path}`, item.id)
  }
  for (const file of files) {
    for (const name of file.calls ?? []) {
      const matches = functionByName.get(name)
      if (matches?.length === 1) {
        const target = matches[0]
        if (visibleFunctionIds.has(target.id)) addEdge('calls', `file:${file.path}`, target.id)
      }
    }
  }

  return { nodes, edges, omittedFunctions: allFunctions.length - visibleFunctions.length, omittedEdges }
}
