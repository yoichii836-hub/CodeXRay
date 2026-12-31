async function request(path, options = {}) {
  let response
  try {
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ?? ''
    response = await fetch(`${apiBaseUrl}/api${path}`, {
      ...options,
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new Error('Backend is not reachable. Start it (see README).')
  }
  if (!response.ok) {
    throw new Error(response.status >= 500 ? 'Backend is not reachable or failed. Check the backend terminal.' : `Request failed (${response.status})`)
  }
  return response.status === 204 ? null : response.json()
}

const HISTORY_KEY = 'codexray.history.v1'
const PROGRESS_KEY = 'codexray.progress.v1'
const SETTINGS_KEY = 'codexray.settings.v1'

function storage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

function readJson(key, fallback) {
  try {
    const value = storage()?.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  const store = storage()
  if (!store) throw new Error('This browser does not allow local storage.')
  store.setItem(key, JSON.stringify(value))
}

function sessions() {
  const value = readJson(HISTORY_KEY, [])
  return Array.isArray(value) ? value : []
}

function summary(session) {
  return {
    id: session.id,
    title: session.title,
    step_count: session.step_count,
    created_at: session.created_at,
    has_error: session.has_error,
    language: session.language ?? 'python',
  }
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export const api = {
  analyze: (code) => request('/analysis', { method: 'POST', body: { code } }),
  format: (code) => request('/analysis/format', { method: 'POST', body: { code } }),
  policy: () => request('/execution/policy'),
  explain: (type) => request('/debugging/explain', { method: 'POST', body: { type } }),
  history: async () => sessions().map(summary),
  session: async (id) => sessions().find((entry) => entry.id === id) ?? null,
  save: async (body) => {
    const record = {
      ...body,
      id: newId(),
      created_at: new Date().toISOString(),
      step_count: body.steps?.length ?? 0,
      has_error: Boolean(body.error),
    }
    const all = [record, ...sessions()]
    const store = storage()
    if (!store) throw new Error('This browser does not allow local storage.')
    // Keep the newest sessions that fit the browser's storage quota.
    for (let count = all.length; count > 0; count -= 1) {
      try {
        store.setItem(HISTORY_KEY, JSON.stringify(all.slice(0, count)))
        return summary(record)
      } catch { /* evict the oldest saved run and retry */ }
    }
    throw new Error('This run is too large to save in this browser. Try a shorter program or clear old history.')
  },
  remove: async (id) => writeJson(HISTORY_KEY, sessions().filter((entry) => entry.id !== id)),
  clear: async () => storage()?.removeItem(HISTORY_KEY),
  progress: async () => {
    const value = readJson(PROGRESS_KEY, [])
    return Array.isArray(value) ? value : []
  },
  complete: async (id) => {
    const done = await api.progress()
    if (!done.includes(id)) writeJson(PROGRESS_KEY, [...done, id])
  },
  settings: async () => readJson(SETTINGS_KEY, {}),
  setTheme: async (value) => writeJson(SETTINGS_KEY, { ...readJson(SETTINGS_KEY, {}), theme: value }),
}
