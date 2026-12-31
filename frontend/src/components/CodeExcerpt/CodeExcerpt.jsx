import { sourceWindow } from '../../utils/sourceWindow'

export default function CodeExcerpt({ source, path, focusLine, excerpt: suppliedExcerpt }) {
  const excerpt = suppliedExcerpt ?? sourceWindow(source, focusLine ?? 1)
  return (
    <pre className="codebase-source-code" aria-label={`Source excerpt from ${path}`}>
      <code>
        {excerpt.lines.map(({ number, text }) => (
          <span className="codebase-source-line" aria-current={focusLine && number === focusLine ? 'true' : undefined} key={number}>
            <span className="codebase-source-line-number">{number}</span><span>{text || ' '}</span>
          </span>
        ))}
      </code>
    </pre>
  )
}
