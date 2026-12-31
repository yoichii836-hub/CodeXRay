import { preview, variableRows } from '../../utils/trace'

const COLOR = { new: 'text-good', changed: 'text-warn', deleted: 'text-bad line-through' }

export default function VariableInspector({ previous, step }) {
  const rows = variableRows(previous, step)
  if (!rows.length) return <p className="p-3 text-sm text-muted">No variables in this frame yet.</p>
  return (
    <div className="overflow-auto p-3">
      <table className="w-full text-left text-sm">
        <thead className="text-muted"><tr><th className="pr-3">Name</th><th className="pr-3">Value</th><th className="pr-3">Type</th><th>Change</th></tr></thead>
        <tbody className="font-mono">
          {rows.map(({ name, value, status }) => (
            <tr key={name} className="border-t border-line align-top">
              <td className="py-1 pr-3">{name}</td>
              <td className="max-w-64 break-all py-1 pr-3">{preview(value, step.heap)}</td>
              <td className="py-1 pr-3">{value.type}</td>
              <td className={`py-1 ${COLOR[status] ?? ''}`}>{status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
