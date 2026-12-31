import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
  afterEach(() => localStorage.clear())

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
