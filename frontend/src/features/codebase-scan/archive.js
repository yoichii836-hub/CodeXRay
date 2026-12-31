import { unzipSync } from 'fflate'
import { isSupportedSourcePath, normalizeScanPath, SCAN_LIMITS } from './scanUtils'

export function extractSourceArchive(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('ZIP data must be provided as bytes.')
  if (bytes.byteLength > SCAN_LIMITS.maxArchiveBytes) {
    throw new Error(`ZIP files must be smaller than ${formatLimit(SCAN_LIMITS.maxArchiveBytes)}.`)
  }

  let entries = 0
  let accepted = 0
  let skipped = 0
  let declaredSourceBytes = 0
  const paths = new Set()
  const files = unzipSync(bytes, {
    filter(file) {
      entries += 1
      if (entries > SCAN_LIMITS.maxArchiveEntries) {
        throw new Error(`ZIP archives are limited to ${SCAN_LIMITS.maxArchiveEntries} entries.`)
      }

      const isDirectory = file.name.endsWith('/') || Boolean(file.attrs & 0x10)
      if (isDirectory) {
        skipped += 1
        return false
      }

      const path = normalizeScanPath(file.name)
      const fileType = (file.attrs >>> 16) & 0xf000
      if (fileType === 0xa000 || !isSupportedSourcePath(path)) {
        skipped += 1
        return false
      }
      if (file.compression !== 0 && file.compression !== 8) {
        throw new Error(`ZIP compression for ${path} is not supported.`)
      }
      if (file.originalSize > SCAN_LIMITS.maxFileBytes) {
        throw new Error(`${path} exceeds the ${formatLimit(SCAN_LIMITS.maxFileBytes)} per-file limit.`)
      }
      if (file.size > SCAN_LIMITS.maxArchiveBytes) {
        throw new Error(`${path} is too large to extract safely.`)
      }
      if (accepted >= SCAN_LIMITS.maxFiles) {
        throw new Error(`Scans are limited to ${SCAN_LIMITS.maxFiles} source files.`)
      }
      declaredSourceBytes += file.originalSize
      if (declaredSourceBytes > SCAN_LIMITS.maxTotalBytes) {
        throw new Error(`Extracted source is limited to ${formatLimit(SCAN_LIMITS.maxTotalBytes)} in total.`)
      }
      if (paths.has(path)) throw new Error(`The ZIP archive contains duplicate paths: ${path}`)
      paths.add(path)
      accepted += 1
      return true
    },
  })

  const decoder = new TextDecoder('utf-8', { fatal: true })
  const sources = Object.entries(files).map(([name, content]) => {
    const path = normalizeScanPath(name)
    if (content.byteLength > SCAN_LIMITS.maxFileBytes) {
      throw new Error(`${path} exceeds the ${formatLimit(SCAN_LIMITS.maxFileBytes)} per-file limit.`)
    }
    try {
      return { path, source: decoder.decode(content) }
    } catch {
      throw new Error(`${path} is not valid UTF-8 text.`)
    }
  })

  if (!sources.length) throw new Error('The ZIP contains no supported source files.')
  return { sources, skipped }
}

function formatLimit(bytes) {
  return `${Math.round(bytes / (1024 * 1024))} MB`
}
