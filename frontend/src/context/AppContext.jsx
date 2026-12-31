import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'
import { warmUp } from '../services/sandbox'
import { examples } from '../features/learning/examples'
import { STARTERS } from '../features/execution-visualization/languagePresets'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

const initial = examples[0]?.code ?? 'print("Hello")\n'

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState('dark')
  const [code, setCodeState] = useState(initial)
  const [baseline, setBaseline] = useState(initial)
  const [title, setTitle] = useState(examples[0]?.title ?? 'Untitled')
  const [inputs, setInputs] = useState('')
  const [trace, setTrace] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [scanResult, setScanResult] = useState(null)
  const [index, setIndex] = useState(0)
  const [language, setLanguageState] = useState('python')
  const [drafts, setDrafts] = useState({})

  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { api.settings().then((s) => s.theme && setThemeState(s.theme)).catch(() => {}); warmUp() }, [])

  const setTheme = (value) => { setThemeState(value); api.setTheme(value).catch(() => {}) }
  const reset = () => { setTrace(null); setAnalysis(null); setIndex(0) }
  const setCode = useCallback((value) => { setCodeState(value); setTrace(null); setAnalysis(null); setIndex(0) }, [])
  const setLanguage = (value) => {
    if (value === language) return
    const starter = value === 'python' ? { title: examples[0]?.title ?? 'Untitled', code: initial } : STARTERS[value]
    const next = drafts[value] ?? starter
    if (!next) return
    setDrafts((current) => ({ ...current, [language]: { code, title, baseline, inputs } }))
    setLanguageState(value)
    setCodeState(next.code)
    setBaseline(next.baseline ?? next.code)
    setTitle(next.title)
    setInputs(next.inputs ?? '')
    reset()
  }
  const load = (next) => {
    const nextLanguage = next.language ?? 'python'
    setDrafts((current) => ({ ...current, [nextLanguage]: { code: next.code, title: next.title, baseline: next.code, inputs: next.inputs ?? '' } }))
    setCode(next.code); setBaseline(next.code); setTitle(next.title); setInputs(next.inputs ?? '')
    setLanguageState(nextLanguage)
  }

  return (
    <AppContext.Provider value={{ theme, setTheme, code, setCode, baseline, title, setTitle, inputs, setInputs, trace, setTrace, analysis, setAnalysis, scanResult, setScanResult, index, setIndex, language, setLanguage, load, reset }}>
      {children}
    </AppContext.Provider>
  )
}
