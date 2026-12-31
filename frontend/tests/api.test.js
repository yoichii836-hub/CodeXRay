import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../src/services/api'

const run = {
  title: 'Private sample',
  code: 'print("private")',
  inputs: '',
  output: 'private\n',
  error: null,
  truncated: null,
  steps: [{ line: 1, outputLength: 0 }],
}

describe('browser-local visitor data', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends API requests to the configured backend URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test/')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await api.policy()

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/api/execution/policy',
      expect.any(Object),
    )
  })

  it('saves and opens execution history in this browser', async () => {
    const saved = await api.save(run)
    expect(saved.title).toBe('Private sample')
    expect(saved.step_count).toBe(1)
    expect(await api.history()).toEqual([saved])
    expect((await api.session(saved.id)).code).toBe(run.code)
    await api.remove(saved.id)
    expect(await api.history()).toEqual([])
  })

  it('keeps lesson progress and theme preferences in this browser', async () => {
    await api.complete('hello-world')
    await api.complete('hello-world')
    await api.setTheme('light')
    expect(await api.progress()).toEqual(['hello-world'])
    expect(await api.settings()).toEqual({ theme: 'light' })
  })
})
