import { useEffect, useState } from 'react'

/** Calm notice shown once after a launch that follows an unclean exit (PQ-1). It states facts only; no paths or names. */
export function CrashNotice(): React.JSX.Element | null {
  const [startedAt, setStartedAt] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void window.api.diagnostics.previousRun().then((r) => { if (live && r) setStartedAt(r.startedAt) }).catch(() => {})
    return () => { live = false }
  }, [])
  if (!startedAt) return null
  const when = Number.isNaN(Date.parse(startedAt)) ? '' : ` (started ${new Date(startedAt).toLocaleString()})`
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="crash-notice-title">
    <h2 id="crash-notice-title">Montage Maker did not close normally last time</h2>
    <p>The previous session{when} ended unexpectedly. Your projects are saved the way they were at the last autosave, and any interrupted recording is offered for recovery when you open its project.</p>
    <p>A short diagnostic log stayed on this computer only; nothing was sent anywhere.</p>
    <div className="modal-actions row"><button autoFocus onClick={() => setStartedAt(null)}>Close</button></div>
  </div></div>
}
