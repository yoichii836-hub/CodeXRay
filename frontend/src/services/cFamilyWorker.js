import { runCFamilyTrace } from './cFamilyTrace'

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ type: 'result', result: runCFamilyTrace(data.code, data.inputs, data.language) })
  } catch (error) {
    self.postMessage({ type: 'failed', message: error.message || 'The C/C++ tracer failed.' })
  }
}
