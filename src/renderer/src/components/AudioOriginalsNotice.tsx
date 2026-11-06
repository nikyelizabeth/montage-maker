import { useEffect, useRef, useState } from 'react'

type Original = { source: string; ref: string; hash: string; removedAt?: number }
/** This notice is mounted only in an unlocked editor; no paths or counts survive a lock. */
export function AudioOriginalsNotice({ domain, onMappings }: { domain: string | null; onMappings: (originals: Original[]) => void }): React.JSX.Element | null {
  const [originals, setOriginals] = useState<Original[]>([])
  const [files, setFiles] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(0)
  const [dismissed, setDismissed] = useState('')
  const updating = useRef(false)
  useEffect(() => {
    let live = true
    const refresh = async (): Promise<void> => {
      if (updating.current) return
      updating.current = true
      try {
        const all = await window.api.project.audioOriginals(domain)
        const failure = await window.api.project.audioMigrationFailure(domain)
        const pendingProjects = await window.api.project.pendingAudioProjects(domain)
        if (live) { onMappings(all); setOriginals(all.filter((x) => !x.removedAt)); setPending(pendingProjects); setError(failure ? `Audio protection is not finished: ${failure} Originals have been kept. Reopen the project after resolving this problem to retry.` : '') }
      } catch { /* Domain locked or no manifest yet; the next unlocked refresh can resume. */ }
      finally { updating.current = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => { live = false; window.clearInterval(timer) }
  }, [domain, onMappings])
  const signature = originals.map((x) => x.ref).sort().join('|')
  const noticeKey = signature + '|' + error + '|' + pending
  if ((!originals.length && !error && !pending) || dismissed === noticeKey) return null
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="audio-originals-title">
    <h2 id="audio-originals-title">{originals.length ? 'Unencrypted original recordings' : 'Audio protection pending'}</h2>
    {!!originals.length && <p>{originals.length} unencrypted original recording{originals.length === 1 ? ' is' : 's are'} still on disk because other projects may use {originals.length === 1 ? 'it' : 'them'}.</p>}
    {pending > 0 && <p>{pending} project{pending === 1 ? '' : 's'} still need{pending === 1 ? 's' : ''} audio protection checks. Locked or unreadable projects are kept pending and checked again when opened and unlocked.</p>}
    <p>Successfully copied audio uses verified encrypted files. Removing the originals can leave other projects with missing media; relinking is possible. Deletion is not a secure wipe, especially on SSDs.</p>
    {files && <ul>{originals.map((x, index) => <li key={x.ref}><button className="link" onClick={() => void window.api.project.showAudioOriginal(domain, index)}>{x.source}</button></li>)}</ul>}
    {error && <p className="warn" role="alert">{error}</p>}
    <div className="modal-actions row">
      <button disabled={!originals.length} onClick={() => setFiles((on) => !on)}>Show files</button>
      <button disabled={busy || !originals.length} onClick={async () => {
        setBusy(true); setError('')
        try {
          const result = await window.api.project.removeAudioOriginals(domain)
          if (result.retained.length) setError(`${result.retained.length} original file(s) were kept because their encrypted copy or original could not be verified.`)
          const all = await window.api.project.audioOriginals(domain)
          onMappings(all); setOriginals(all.filter((x) => !x.removedAt))
        } catch (err) { setError(String(err)) }
        finally { setBusy(false) }
      }}>{busy ? 'Checking originals…' : 'Remove unencrypted originals…'}</button>
      <button disabled={busy} onClick={() => setDismissed(noticeKey)}>{originals.length ? 'Keep originals' : 'Close'}</button>
    </div>
  </div></div>
}
