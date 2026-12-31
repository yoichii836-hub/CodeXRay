import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../services/api'
import { LIMITS } from '../services/sandbox'

export default function About() {
  const { theme, setTheme } = useApp()
  const [backend, setBackend] = useState('Checking…')
  useEffect(() => { api.policy().then(() => setBackend('Connected')).catch(() => setBackend('Not reachable')) }, [])
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">About and settings</h1>
      <section className="panel space-y-2 p-4">
        <label className="flex items-center gap-3">Theme
          <select className="field" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="dark">Dark</option><option value="light">Light</option></select>
        </label>
        <p className="text-sm">Backend: {backend}</p>
      </section>
      <section className="panel space-y-2 p-4 text-sm">
        <h2 className="font-semibold">Runtime support</h2>
        <p>Python runs in Pyodide inside a browser worker. JavaScript and TypeScript run in a separate interpreter worker; TypeScript is transpiled locally before tracing. C and C++ use a bounded educational interpreter worker and do not invoke a native compiler.</p>
        <p>JavaScript and TypeScript support synchronous code, line stepping, variables, arrays, objects, call frames, console output and input(). Modern syntax is transpiled locally. Browser APIs, Node.js modules, ES modules and asynchronous code are not exposed.</p>
        <p>C and C++ currently support basic scalar values, fixed arrays, functions, recursion, conditionals, loops, and basic standard input/output. This is a bounded educational interpreter, not a native compiler. C++ additionally supports std::string. Pointers (except the scanf address form), structs, classes, templates, STL, macros, and arbitrary libraries are unsupported; integer width and overflow are simplified.</p>
        <p>C/C++ runs stop after 5 seconds, 600 trace steps, 500,000 interpreter operations, 10,000 output characters, or 20,000 code characters. Fixed arrays are limited to 30 elements. Numeric overflow behavior is simplified.</p>
        <p>Python limits: {LIMITS.timeout_ms / 1000} seconds, {LIMITS.max_steps} steps, {LIMITS.max_output_chars.toLocaleString()} output characters and {LIMITS.max_code_chars.toLocaleString()} code characters. The memory view is a simplified model; static analysis and formatting currently apply to Python.</p>
        <p className="text-muted">Code execution happens in your browser, not on the server. Saved sessions are stored in this browser.</p>
      </section>
    </div>
  )
}
