import { runJsTsTrace } from './jsTsTrace'

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ type: 'result', result: await runJsTsTrace(data.code, data.inputs, data.language) })
  } catch (error) {
    self.postMessage({ type: 'failed', message: error.message || 'The JavaScript sandbox failed.' })
  }
}
