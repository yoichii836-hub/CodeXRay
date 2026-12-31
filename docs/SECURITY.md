# Security
## Boundary
User code runs in a fresh browser Web Worker; the server never executes it. Python runs in Pyodide/WebAssembly, while JavaScript, TypeScript, C and C++ run through bounded interpreters that expose no host APIs to the interpreted program.
* Python has an in-memory virtual filesystem. No runtime can access your files or environment variables.
* The Python worker's Content-Security-Policy allows only `/pyodide/`; fetch/XHR/WebSocket are also removed.
* C and C++ are interpreted educational subsets, not native compilation. Their pointers, structs/classes, templates, macros, arbitrary library calls and other unsupported syntax are rejected.
* Each worker is terminated after 5 seconds. Traces also have limits on steps, operations, output, depth, object count and code size.
* The API listens on localhost, checks Host and Origin, and never receives code for execution.

The AST "security notes" are information only and are not a protection.

## Known limits
* No exact memory cap. A program can use a large amount of browser memory before failing or timing out. On 8 GB RAM, close other tabs if that happens.
* Protection depends on the browser. Keep Chrome/Edge updated.
* The CSP is set by the Vite server (`npm run dev` / `npm run preview`). If you host `dist/` elsewhere,
  you must send the same header for `/sandbox/worker.js`; without it, network blocking is weakened.
* This is designed for one person on their own computer, not for public hosting.

## Verified during development (Linux, Chromium)
Blocked: fetch, DELETE to the API, internet, WebSocket, importing app scripts, nested workers,
`import js` access, urllib, subprocess. Busy loop stopped by timeout. History stayed intact.
Not yet verified on Windows or Edge.
