import { useState } from 'react'

type Entry = { name: string; bytes: number; text?: string; binary: boolean }

/** Shared review-then-save dialog for the local diagnostics report (PQ-1). Nothing is uploaded; the user saves a zip and shares it themselves. */
export function DiagnosticsReportDialog({ title, intro, onClose }: { title: string; intro: React.ReactNode; onClose: () => void }): React.JSX.Element {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const review = (): void => {
    setError(null)
    void window.api.diagnostics.bundlePreview().then(setEntries).catch(() => setError('The report could not be prepared.'))
  }
  const save = (): void => {
    void window.api.diagnostics.bundleSave().then((p) => { if (p) setSaved(p) }).catch(() => setError('The report could not be saved.'))
  }
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="diag-report-title">
    <h2 id="diag-report-title">{title}</h2>
    {intro}
    {entries && <div>
      <p>This is everything the report contains. Nothing is uploaded; you choose whether to share the file.</p>
      <div style={{ maxHeight: 260, overflow: 'auto' }}>
        {entries.map((e) => <details key={e.name}>
          <summary>{e.name} ({e.bytes.toLocaleString()} bytes{e.binary ? ', crash dump' : ''})</summary>
          {e.text !== undefined && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>{e.text || '(empty)'}</pre>}
        </details>)}
      </div>
    </div>}
    {saved && <p role="status">Saved. You can attach that file if you contact support.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="modal-actions row">
      {!entries && <button onClick={review}>Review diagnostics report</button>}
      {entries && !saved && <button onClick={save}>Save diagnostics report…</button>}
      <button autoFocus onClick={onClose}>Close</button>
    </div>
  </div></div>
}
