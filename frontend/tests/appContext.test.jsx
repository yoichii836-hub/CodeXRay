import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppProvider, useApp } from '../src/context/AppContext'

vi.mock('../src/services/api', () => ({
  api: { settings: vi.fn().mockResolvedValue({}), setTheme: vi.fn().mockResolvedValue({}) },
}))
vi.mock('../src/services/sandbox', () => ({ warmUp: vi.fn() }))

afterEach(cleanup)

function Controls() {
  const { code, inputs, language, setCode, setInputs, setLanguage, setTitle, title } = useApp()
  return (
    <>
      <output>{language}</output>
      <pre>{code}</pre>
      <input aria-label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
      <input aria-label="Program input" value={inputs} onChange={(event) => setInputs(event.target.value)} />
      <button onClick={() => setCode('Python draft')}>Edit code</button>
      <button onClick={() => setLanguage('javascript')}>JavaScript</button>
      <button onClick={() => setLanguage('python')}>Python</button>
      <button onClick={() => setLanguage('c')}>C</button>
      <button onClick={() => setLanguage('cpp')}>C++</button>
    </>
  )
}

describe('AppContext language drafts', () => {
  it('restores code, title, and program input when switching languages', () => {
    render(<AppProvider><Controls /></AppProvider>)

    fireEvent.click(screen.getByText('Edit code'))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Python draft title' } })
    fireEvent.change(screen.getByLabelText('Program input'), { target: { value: '42' } })
    fireEvent.click(screen.getByText('JavaScript'))
    fireEvent.click(screen.getByText('Python'))

    expect(screen.getByText('python')).toBeTruthy()
    expect(screen.getByText('Python draft')).toBeTruthy()
    expect(screen.getByLabelText('Title').value).toBe('Python draft title')
    expect(screen.getByLabelText('Program input').value).toBe('42')
  })

  it.each([
    ['c', 'C', 'Untitled C', 'stdio.h'],
    ['cpp', 'C++', 'Untitled C++', 'iostream'],
  ])('loads the %s starter program when its language is selected', (language, label, title, header) => {
    render(<AppProvider><Controls /></AppProvider>)

    fireEvent.click(screen.getByText(label))

    expect(screen.getByText(language)).toBeTruthy()
    expect(screen.getByLabelText('Title').value).toBe(title)
    expect(screen.getByText(new RegExp(`#include <${header}>`))).toBeTruthy()
  })
})
