const TIMEOUT = 5000

export function runJsTsInSandbox(code, inputs, language) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./jsTsWorker.js', import.meta.url), { type: 'module' })
    const timer = setTimeout(() => {
      worker.terminate()
      reject(new Error(`Stopped: execution exceeded ${TIMEOUT / 1000} seconds.`))
    }, TIMEOUT)
    worker.onmessage = ({ data }) => {
      clearTimeout(timer)
      worker.terminate()
      if (data.type === 'result') resolve(data.result)
      else reject(new Error(data.message || 'The JavaScript sandbox failed.'))
    }
    worker.onerror = (error) => {
      clearTimeout(timer)
      worker.terminate()
      reject(new Error(error.message || 'Could not load the JavaScript sandbox worker.'))
    }
    worker.postMessage({ type: 'run', code, inputs, language })
  })
}
