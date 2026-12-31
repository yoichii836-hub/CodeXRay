const SCAN_TIMEOUT_MS = 30000

export function createScanJob(input, onProgress) {
  const worker = new Worker(new URL('./scanWorker.js', import.meta.url), { type: 'module' })
  let settled = false
  let timeout
  let resolveJob
  let rejectJob

  const promise = new Promise((resolve, reject) => {
    resolveJob = resolve
    rejectJob = reject
  })

  const finish = (callback, value) => {
    if (settled) return
    settled = true
    clearTimeout(timeout)
    worker.terminate()
    callback(value)
  }

  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') {
      onProgress(data)
      return
    }
    if (data.type === 'complete') finish(resolveJob, data.result)
    else if (data.type === 'error') finish(rejectJob, new Error(data.message))
  }
  worker.onerror = () => finish(rejectJob, new Error('The local scan worker stopped unexpectedly.'))
  timeout = setTimeout(() => finish(rejectJob, new Error('The scan exceeded 30 seconds. Try fewer or smaller files.')), SCAN_TIMEOUT_MS)
  try {
    worker.postMessage({ ...input, type: 'scan' })
  } catch (error) {
    finish(rejectJob, error instanceof Error ? error : new Error('The scan input could not be sent to the local worker.'))
  }

  return {
    promise,
    cancel() {
      finish(rejectJob, new DOMException('Scan cancelled.', 'AbortError'))
    },
  }
}
