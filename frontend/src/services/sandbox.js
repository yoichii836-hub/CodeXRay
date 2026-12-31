import tracer from '../../../backend/app/core/execution/execution_tracer.py?raw'
import { runCFamilyInSandbox } from './cFamilySandbox'
import { runJsTsInSandbox } from './jsTsSandbox'

// Mirrors backend/app/core/execution/execution_limits.py (used so runs work if the API is down).
export const LIMITS = { max_code_chars: 20000, max_steps: 600, max_output_chars: 10000, max_items: 30, max_string: 200, max_heap_objects: 80, max_stack_depth: 60, timeout_ms: 5000 }
const LOAD_TIMEOUT = 60000

let spare = null

function createWorker() {
  const worker = new Worker('/sandbox/worker.js', { type: 'module' })
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The Python sandbox took too long to load.')), LOAD_TIMEOUT)
    worker.onmessage = ({ data }) => { clearTimeout(timer); data.type === 'ready' ? resolve() : reject(new Error(data.message)) }
    worker.onerror = () => { clearTimeout(timer); reject(new Error('Could not load the Python sandbox. Check your connection and reload the page.')) }
    worker.postMessage({ type: 'init', tracer })
  })
  ready.catch(() => {})
  return { worker, ready }
}

export function warmUp() {
  spare ??= createWorker()
}

export async function runInSandbox(code, inputs = [], language = 'python') {
  if (language === 'javascript' || language === 'typescript') {
    return runJsTsInSandbox(code, inputs, language)
  }
  if (language === 'c' || language === 'cpp') {
    return runCFamilyInSandbox(code, inputs, language)
  }
  if (language !== 'python') throw new Error(`Unsupported language: ${language}`)
  if (code.length > LIMITS.max_code_chars) throw new Error('Code is too long (20,000 characters maximum).')
  warmUp()
  const { worker, ready } = spare
  spare = null
  try {
    await ready
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Stopped: execution exceeded ${LIMITS.timeout_ms / 1000} seconds.`)), LIMITS.timeout_ms)
      worker.onmessage = ({ data }) => {
        clearTimeout(timer)
        if (data.type !== 'result') return reject(new Error(data.message || 'The sandbox failed (possibly out of memory).'))
        try { resolve(JSON.parse(data.result)) } catch { reject(new Error('The sandbox returned an invalid result.')) }
      }
      worker.onerror = () => { clearTimeout(timer); reject(new Error('The sandbox crashed (possibly out of memory).')) }
      worker.postMessage({ type: 'run', code, inputs, limits: LIMITS })
    })
  } finally {
    worker.terminate()
    warmUp()
  }
}
