import Editor, { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution'
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution'
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { useEffect, useRef, useState } from 'react'
import Loading from '../Loading/Loading'

// Use the locally installed Monaco instead of a CDN, so it works offline.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
loader.config({ monaco })

export default function CodeEditor({ value, onChange, theme, language = 'python', line, errorLine, height = '420px' }) {
  const editor = useRef(null)
  const marks = useRef(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    if (!mounted) return
    const list = []
    if (line) list.push({ range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: 'exec-line' } })
    marks.current.set(list)
    if (line) editor.current.revealLineInCenterIfOutsideViewport(line)
    const model = editor.current.getModel()
    const bad = errorLine && errorLine <= model.getLineCount()
    monaco.editor.setModelMarkers(model, 'codexray', bad
      ? [{ startLineNumber: errorLine, endLineNumber: errorLine, startColumn: 1, endColumn: model.getLineMaxColumn(errorLine), message: 'Error on this line', severity: monaco.MarkerSeverity.Error }]
      : [])
  }, [mounted, line, errorLine, value])

  return (
    <Editor
      height={height}
      language={language}
      theme={theme === 'dark' ? 'vs-dark' : 'vs'}
      value={value}
      loading={<Loading label="Loading editor" />}
      onChange={(v) => onChange(v ?? '')}
      onMount={(instance) => { editor.current = instance; marks.current = instance.createDecorationsCollection(); setMounted(true) }}
      options={{ minimap: { enabled: false }, fontSize: 14, tabSize: 4, automaticLayout: true, scrollBeyondLastLine: false }}
    />
  )
}
