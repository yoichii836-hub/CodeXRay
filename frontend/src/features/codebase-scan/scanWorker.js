import { analyzeSource } from './analyzeSource'
import { extractSourceArchive } from './archive'
import { isSupportedSourcePath, normalizeScanPath, SCAN_LIMITS } from './scanUtils'

const ZIP_EXTENSION = /\.zip$/i
const MAX_PROJECT_FINDINGS = 1000

function sendProgress(stage, current, total, detail = '') {
  self.postMessage({ type: 'progress', stage, current, total, detail })
}

function readUtf8(bytes, path) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error(`${path} is not valid UTF-8 text.`)
  }
}

function summarize(files, skippedFiles) {
  const languages = {}
  let totalLines = 0
  let functionCount = 0
  let branchCount = 0
  let findingCount = 0
  let truncatedFindingFiles = 0
  for (const file of files) {
    languages[file.language] = (languages[file.language] ?? 0) + 1
    totalLines += file.lines
    functionCount += file.functions.length
    branchCount += file.branchCount
    findingCount += file.findings.length
    truncatedFindingFiles += Number(file.findingsTruncated)
  }
  return {
    fileCount: files.length,
    totalLines,
    functionCount,
    branchCount,
    findingCount,
    truncatedFindingFiles,
    languages,
    skippedFiles,
  }
}

async function collectSources(message) {
  if (message.mode === 'paste') {
    const path = normalizeScanPath(message.path)
    sendProgress('validate', 1, 1, path)
    if (!isSupportedSourcePath(path)) throw new Error('Choose a supported source language before scanning.')
    if (message.source.length > SCAN_LIMITS.maxSourceChars) {
      throw new Error(`Pasted code is limited to ${SCAN_LIMITS.maxSourceChars.toLocaleString()} characters.`)
    }
    const bytes = new TextEncoder().encode(message.source)
    if (bytes.byteLength > SCAN_LIMITS.maxFileBytes) {
      throw new Error('Pasted code exceeds the 2 MB per-file limit.')
    }
    return { sources: [{ path, source: message.source }], skipped: 0 }
  }

  if (!Array.isArray(message.files) || !message.files.length) throw new Error('Add one or more source files or ZIP archives first.')
  if (message.files.length > SCAN_LIMITS.maxFiles) throw new Error(`Scans are limited to ${SCAN_LIMITS.maxFiles} uploaded files.`)

  const sources = []
  const sourcePaths = new Set()
  const addSource = (source) => {
    if (sourcePaths.has(source.path)) {
      throw new Error(`More than one upload contains ${source.path}. Use distinct paths or combine files into one ZIP.`)
    }
    sourcePaths.add(source.path)
    sources.push(source)
  }
  let totalBytes = 0
  let skipped = 0
  for (let index = 0; index < message.files.length; index += 1) {
    const file = message.files[index]
    sendProgress('validate', index + 1, message.files.length, file.name)
    if (ZIP_EXTENSION.test(file.name)) {
      if (file.size > SCAN_LIMITS.maxArchiveBytes) {
        throw new Error(`${file.name} exceeds the 10 MB ZIP limit.`)
      }
      sendProgress('extract', index + 1, message.files.length, file.name)
      const archive = new Uint8Array(await file.arrayBuffer())
      const extracted = extractSourceArchive(archive)
      for (const source of extracted.sources) {
        totalBytes += new TextEncoder().encode(source.source).byteLength
        if (totalBytes > SCAN_LIMITS.maxTotalBytes) throw new Error('Scans are limited to 20 MB of source text.')
        addSource(source)
      }
      skipped += extracted.skipped
      continue
    }

    const path = normalizeScanPath(file.webkitRelativePath || file.name)
    if (!isSupportedSourcePath(path)) {
      skipped += 1
      continue
    }
    if (file.size > SCAN_LIMITS.maxFileBytes) {
      throw new Error(`${path} exceeds the 2 MB per-file limit.`)
    }
    const source = readUtf8(new Uint8Array(await file.arrayBuffer()), path)
    totalBytes += new TextEncoder().encode(source).byteLength
    if (totalBytes > SCAN_LIMITS.maxTotalBytes) throw new Error('Scans are limited to 20 MB of source text.')
    addSource({ path, source })
  }

  if (!sources.length) throw new Error('No supported source files were found in the upload.')
  if (sources.length > SCAN_LIMITS.maxFiles) throw new Error(`Scans are limited to ${SCAN_LIMITS.maxFiles} source files.`)
  return { sources, skipped }
}

self.onmessage = async ({ data }) => {
  if (data.type !== 'scan') return
  try {
    const { sources, skipped } = await collectSources(data)
    const files = []
    let remainingFindings = MAX_PROJECT_FINDINGS
    for (let index = 0; index < sources.length; index += 1) {
      const current = sources[index]
      sendProgress('analyze', index + 1, sources.length, current.path)
      const file = await analyzeSource(current)
      if (file.findings.length > remainingFindings) {
        file.findings = file.findings.slice(0, remainingFindings)
        file.findingsTruncated = true
      }
      remainingFindings = Math.max(0, remainingFindings - file.findings.length)
      files.push(file)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    self.postMessage({
      type: 'complete',
      result: { files, summary: summarize(files, skipped), completedAt: new Date().toISOString() },
    })
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'The scan could not be completed.' })
  }
}

