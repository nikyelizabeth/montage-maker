import { useState } from 'react'
import { Button, Dialog } from '../ui'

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
  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={
        <>
          {!entries && <Button onClick={review}>Review diagnostics report</Button>}
          {entries && !saved && <Button onClick={save}>Save diagnostics report…</Button>}
          <Button autoFocus onClick={onClose}>Close</Button>
        </>
      }
    >
      {intro}
      {entries && <div>
        <p>This is everything the report contains. Nothing is uploaded; you choose whether to share the file.</p>
        <div style={{ maxHeight: 260, overflow: 'auto' }}>
          {entries.map((e) => <details key={e.name}>
            <summary>{e.name} ({e.bytes.toLocaleString()} bytes{e.binary ? ', crash dump' : ''})</summary>
            {e.text !== undefined && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 'var(--font-xs)' }}>{e.text || '(empty)'}</pre>}
          </details>)}
        </div>
      </div>}
      {saved && <p role="status">Saved. You can attach that file if you contact support.</p>}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
