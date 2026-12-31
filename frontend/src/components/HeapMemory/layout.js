// Frames go in column 0; each object sits one column after the first thing that references it.
export function buildGraph(step) {
  const nodes = [], edges = [], depth = new Map(), queue = []
  const bottom = []
  const place = (id, column, data) => {
    const y = bottom[column] ?? 0
    nodes.push({ id, type: 'box', position: { x: column * 280, y }, data })
    bottom[column] = y + 56 + data.rows.length * 24
  }
  const link = (source, row, value, column) => {
    if (!value.ref || !step.heap[value.ref]) return
    edges.push({ id: `${source}:${row}`, source, sourceHandle: String(row), target: `o${value.ref}` })
    if (!depth.has(value.ref)) { depth.set(value.ref, column); queue.push(value.ref) }
  }
  step.frames.forEach((frame) => {
    const id = `f${frame.id}`
    const rows = Object.entries(frame.locals)
    place(id, 0, { title: frame.name === '<module>' ? 'Global names' : `${frame.name}()`, rows, frame: true })
    rows.forEach(([, value], i) => link(id, i, value, 1))
  })
  while (queue.length) {
    const ref = queue.shift()
    const object = step.heap[ref]
    const column = depth.get(ref)
    place(`o${ref}`, column, { title: object.type, rows: object.items, more: object.more })
    object.items.forEach(([, value], i) => link(`o${ref}`, i, value, column + 1))
  }
  return { nodes, edges }
}
