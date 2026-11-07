import { useEffect, useState } from 'react'

type Entry = { name: string; bytes: number; text?: string; binary: boolean }

/** Calm notice shown once after a launch that follows an unclean exit (PQ-1). It states facts only; no paths or names. */
export function CrashNotice(): React.JSX.Element | null {
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void window.api.diagnostics.previousRun().then((r) => { if (live && r) setStartedAt(r.startedAt) }).catch(() => {})
    return () => { live = false }
  }, [])
  if (!startedAt) return null
  const when = Number.isNaN(Date.parse(startedAt)) ? '' : ` (started ${new Date(startedAt).toLocaleString()})`
  const review = (): void => {
    setError(null)
    void window.api.diagnostics.bundlePreview().then(setEntries).catch(() => setError('The report could not be prepared.'))
  }
  const save = (): void => {
    void window.api.diagnostics.bundleSave().then((p) => { if (p) setSaved(p) }).catch(() => setError('The report could not be saved.'))
  }
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="crash-notice-title">
    <h2 id="crash-notice-title">Montage Maker did not close normally last time</h2>
    <p>The previous session{when} ended unexpectedly. Your projects are saved the way they were at the last autosave, and any interrupted recording is offered for recovery when you open its project.</p>
    <p>A short diagnostic log stayed on this computer only; nothing was sent anywhere.</p>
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
      <button autoFocus onClick={() => setStartedAt(null)}>Close</button>
    </div>
  </div></div>
}
