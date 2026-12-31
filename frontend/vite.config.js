import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.zip': 'application/zip' }
const FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']

// Serves Pyodide from node_modules (works offline) and locks down the sandbox worker with CSP.
function sandbox() {
  const middleware = (req, res, next) => {
    const url = req.url.split('?')[0]
    const host = req.headers.host || ''
    if (url.startsWith('/sandbox/')) {
      const forwardedHost = req.headers['x-forwarded-host'] || host
      const forwardedProto = req.headers['x-forwarded-proto'] || 'http'
      const only = `${forwardedProto}://${forwardedHost}/pyodide/`
      res.setHeader('Content-Security-Policy',
        `default-src 'none'; script-src ${only} 'unsafe-eval' 'wasm-unsafe-eval'; connect-src ${only}; worker-src 'none'`)
    }
    if (url.startsWith('/pyodide/')) {
      const name = url.slice('/pyodide/'.length)
      const file = path.join(root, 'node_modules/pyodide', name)
      if (!FILES.includes(name) || !existsSync(file)) { res.statusCode = 404; return res.end() }
      res.setHeader('Content-Type', TYPES[path.extname(name)])
      return createReadStream(file).pipe(res)
    }
    next()
  }
  return {
    name: 'codexray-sandbox',
    configureServer: (server) => { server.middlewares.use(middleware) },
    configurePreviewServer: (server) => { server.middlewares.use(middleware) },
  }
}

function pyodideBuildAssets() {
  return {
    name: 'codexray-pyodide-build-assets',
    apply: 'build',
    buildStart() {
      for (const name of FILES) {
        const file = path.join(root, 'node_modules/pyodide', name)
        if (!existsSync(file)) throw new Error(`Missing Pyodide asset: ${name}`)
        this.emitFile({
          type: 'asset',
          fileName: `pyodide/${name}`,
          source: readFileSync(file),
        })
      }
    },
  }
}

const proxy = { '/api': 'http://127.0.0.1:8000' }

export default defineConfig({
  plugins: [sandbox(), pyodideBuildAssets(), react(), tailwindcss()],
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true, proxy, fs: { allow: ['..'] } },
  preview: { host: '0.0.0.0', port: 5173, strictPort: true, proxy },
  worker: { format: 'es' },
  test: { environment: 'jsdom' },
})
