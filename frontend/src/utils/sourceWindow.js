export function sourceWindow(source, focusLine = 1, maxLines = 80) {
  let totalLines = 1
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === '\n') totalLines += 1
  }
  const boundedFocus = Math.max(1, Math.min(focusLine, totalLines))
  const startLine = Math.max(1, Math.min(boundedFocus - Math.floor(maxLines / 3), totalLines - maxLines + 1))
  const endLine = Math.min(totalLines, startLine + maxLines - 1)
  const lines = []
  let lineNumber = 1
  let lineStart = 0
  for (let index = 0; index <= source.length && lineNumber <= endLine; index += 1) {
    if (index < source.length && source[index] !== '\n') continue
    if (lineNumber >= startLine) {
      const end = index > lineStart && source[index - 1] === '\r' ? index - 1 : index
      lines.push({ number: lineNumber, text: source.slice(lineStart, end) })
    }
    lineNumber += 1
    lineStart = index + 1
  }
  return { startLine, endLine, totalLines, lines, focusLine: boundedFocus }
}
