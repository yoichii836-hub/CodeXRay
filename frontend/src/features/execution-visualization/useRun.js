import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { api } from '../../services/api'
import { runInSandbox } from '../../services/sandbox'

export function useRun() {
  const { code, inputs, language, setTrace, setAnalysis, setIndex, reset } = useApp()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const run = async () => {
    setBusy(true); setMessage(''); reset()
    const analysis = language === 'python'
      ? api.analyze(code).then(setAnalysis).catch((e) => setMessage(e.message))
      : Promise.resolve(setAnalysis(null))
    try {
      const result = await runInSandbox(code, inputs ? inputs.split('\n') : [], language)
      if (result.error && language === 'python') result.help = await api.explain(result.error.type).catch(() => null)
      setTrace(result); setIndex(Math.max(0, result.steps.length - 1))
    } catch (error) {
      setMessage(error.message)
    }
    await analysis
    setBusy(false)
  }
  return { run, busy, message, setMessage }
}
