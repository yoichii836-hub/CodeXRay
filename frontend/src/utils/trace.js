// Turns a value into a comparable string, following references (cycle safe).
export function signature(value, heap, seen = new Set()) {
  if (!value.ref) return `${value.type}:${value.v}`
  if (seen.has(value.ref)) return 'cycle'
  seen.add(value.ref)
  const object = heap[value.ref]
  const items = object?.items.map(([k, v]) => `${k}=${signature(v, heap, seen)}`).join(',')
  seen.delete(value.ref)
  return `${value.ref}{${items}}${object?.more ?? ''}`
}

// Variables of the active frame, marked new / changed / deleted since the previous step.
export function variableRows(previous, step) {
  if (!step) return []
  const frame = step.frames.at(-1)
  const before = previous?.frames.find((f) => f.id === frame.id)?.locals ?? {}
  const rows = Object.entries(frame.locals).map(([name, value]) => {
    let status = ''
    if (!(name in before)) status = 'new'
    else if (signature(before[name], previous.heap) !== signature(value, step.heap)) status = 'changed'
    return { name, value, status }
  })
  for (const [name, value] of Object.entries(before)) {
    if (!(name in frame.locals)) rows.push({ name, value, status: 'deleted' })
  }
  return rows
}

export function preview(value, heap, depth = 0, seen = new Set()) {
  if (!value.ref) return value.v
  const object = heap?.[value.ref]
  if (!object) return value.v ?? value.type
  if (seen.has(value.ref) || depth > 2) return '…'
  seen.add(value.ref)
  const items = object.items.slice(0, 8).map(([k, v]) => {
    const text = preview(v, heap, depth + 1, seen)
    if (object.kind === 'sequence') return text
    return `${k}${object.kind === 'mapping' ? ': ' : '='}${text}`
  })
  seen.delete(value.ref)
  if (object.items.length > 8 || object.more) items.push('…')
  const body = items.join(', ')
  if (object.type === 'list' || object.type === 'array') return `[${body}]`
  if (object.type === 'tuple') return `(${body})`
  if (object.kind === 'mapping' || object.type === 'set') return `{${body}}`
  return `${object.type}(${body})`
}

export function describeStep(step) {
  const frame = step.frames.at(-1)
  const where = frame.name === '<module>' ? 'main program' : `${frame.name}()`
  if (step.event === 'call') return frame.name === '<module>' ? 'Program starts' : `Call ${where}`
  if (step.event === 'return') return frame.name === '<module>' || step.programEnded ? 'Program ends' : `${where} returns ${preview(step.returnValue, step.heap)}`
  if (step.event === 'exception') return `${step.exception} raised in ${where}`
  return `About to run line ${step.line} in ${where}`
}
