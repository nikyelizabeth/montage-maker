import { useEffect, useState } from 'react'
import { notesSummary, type UpdatesView } from '../../../shared/updates'

interface Props {
  /** Opens About and updates (install options live there). */
  onOpenUpdates: () => void
}

/**
 * The discreet in-app update notice (requirements §3): version, date, summary of changes, and View What's New /
 * Download Update / Remind Me Later. It also shows download progress with Cancel. Text only; notes are plain text.
 */
export function UpdateNotice({ onOpenUpdates }: Props): React.JSX.Element | null {
  const [v, setV] = useState<UpdatesView | null>(null)
  const [notes, setNotes] = useState(false)

  useEffect(() => {
    void window.api.updates.get().then(setV)
    return window.api.updates.onChanged(setV)
  }, [])

  if (!v || !v.settings.notify) return null
  const s = v.status

  if (s.state === 'available' && !v.snoozed) {
    return (
      <>
        <aside className="update-notice" role="status" aria-label="Update available" data-testid="update-notice">
          <p>
            <strong>Update available: Montage Maker {s.version}</strong>
            {s.date ? <span className="muted"> · {new Date(s.date).toLocaleDateString()}</span> : null}
          </p>
          {s.notes && <p className="update-notice-summary">{notesSummary(s.notes)}</p>}
          <div className="row">
            <button className="primary" onClick={() => void window.api.updates.download().then(setV)} title="Download this version now; nothing is installed until you choose to restart">
              Download Update
            </button>
            <button onClick={() => setNotes(true)} title="Read the full release notes">
              View What’s New
            </button>
            <button onClick={() => void window.api.updates.snooze().then(setV)} title="Hide this notice for 24 hours (a newer version shows it again)">
              Remind Me Later
            </button>
          </div>
        </aside>
        {notes && (
          <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && setNotes(false)}>
            <div className="modal updates-dialog" role="dialog" aria-modal="true" aria-labelledby="whatsnew-title">
              <h2 id="whatsnew-title">What’s new in {s.version}</h2>
              <div className="updates-notes" aria-label="Release notes" tabIndex={0} data-testid="update-notes">
                {s.notes || 'No release notes were published with this version.'}
              </div>
              <div className="modal-actions">
                <button className="primary" onClick={() => { setNotes(false); void window.api.updates.download().then(setV) }}>
                  Download Update
                </button>
                <button onClick={() => setNotes(false)} autoFocus>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  if (s.state === 'downloading') {
    return (
      <aside className="update-notice" role="status" aria-label="Downloading update" data-testid="update-notice">
        <p>
          <strong>Downloading {s.version}…</strong> {s.percent}%
        </p>
        <progress value={s.percent} max={100} aria-label="Download progress" />
        <div className="row">
          <button onClick={() => void window.api.updates.cancelDownload().then(setV)}>Cancel</button>
        </div>
      </aside>
    )
  }

  if (s.state === 'downloaded') {
    return (
      <aside className="update-notice" role="status" aria-label="Update ready" data-testid="update-notice">
        <p>
          <strong>Version {s.version} is downloaded and verified.</strong>
        </p>
        <div className="row">
          <button className="primary" onClick={onOpenUpdates}>
            Install options…
          </button>
        </div>
      </aside>
    )
  }

  if (s.state === 'unable' && (s.reason === 'checksum' || s.reason === 'downloadFailed')) {
    return (
      <aside className="update-notice error" role="alert" aria-label="Update download failed" data-testid="update-notice">
        <p>{s.message}</p>
        <div className="row">
          <button onClick={() => void window.api.updates.check().then(setV)}>Check again</button>
        </div>
      </aside>
    )
  }

  return null
}
