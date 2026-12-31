/* Runs user code inside WebAssembly. One worker serves exactly one run, then it is destroyed. */
import { loadPyodide } from '/pyodide/pyodide.mjs'

const send = self.postMessage.bind(self)
let run = null

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      // jsglobals: {} means `import js` inside Python sees an empty object.
      const pyodide = await loadPyodide({ indexURL: '/pyodide/', jsglobals: {} })
      pyodide.runPython(data.tracer)
      run = pyodide.globals.get('run_trace_json')
      // Extra layer on top of the CSP header.
      for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel']) {
        try { Object.defineProperty(self, name, { value: undefined, configurable: false }) } catch { /* not present */ }
      }
      send({ type: 'ready' })
    } else if (data.type === 'run') {
      send({ type: 'result', result: run(data.code, JSON.stringify(data.inputs), JSON.stringify(data.limits)) })
    }
  } catch (error) {
    send({ type: 'failed', message: String(error && error.message || error).slice(0, 500) })
  }
}
