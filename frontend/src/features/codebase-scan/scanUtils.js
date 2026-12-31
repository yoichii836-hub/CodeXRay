export const SCAN_LIMITS = {
  maxFiles: 300,
  maxFileBytes: 2 * 1024 * 1024,
  maxTotalBytes: 20 * 1024 * 1024,
  maxArchiveBytes: 10 * 1024 * 1024,
  maxArchiveEntries: 2000,
  maxSourceChars: 100000,
}

const LANGUAGE_BY_EXTENSION = new Map([
  ['.py', 'python'],
  ['.js', 'javascript'],
  ['.mjs', 'javascript'],
  ['.cjs', 'javascript'],
  ['.jsx', 'javascript'],
  ['.ts', 'typescript'],
  ['.tsx', 'typescript'],
  ['.c', 'c'],
  ['.h', 'c'],
  ['.cc', 'cpp'],
  ['.cpp', 'cpp'],
  ['.cxx', 'cpp'],
  ['.hh', 'cpp'],
  ['.hpp', 'cpp'],
  ['.hxx', 'cpp'],
])

export function normalizeScanPath(value) {
  const path = String(value).replace(/\\/g, '/')
  if (!path || path.startsWith('/') || /^[a-z]:/i.test(path) || path.split('/').includes('..')) {
    throw new Error(`Unsafe file path in upload: ${value}`)
  }
  const normalized = path.split('/').filter((part) => part && part !== '.').join('/')
  if (!normalized) throw new Error('An uploaded file has an empty path.')
  return normalized
}

export function languageForPath(path) {
  const filename = path.split(/[\\/]/).pop() ?? ''
  const extension = /\.[^.]+$/.exec(filename)?.[0]?.toLowerCase()
  return extension ? LANGUAGE_BY_EXTENSION.get(extension) ?? null : null
}

export function isSupportedSourcePath(path) {
  return languageForPath(path) !== null
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
