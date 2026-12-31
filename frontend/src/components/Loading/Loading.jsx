export default function Loading({ label = 'Loading' }) {
  return <p role="status" className="animate-pulse p-4 text-sm text-muted">{label}…</p>
}
