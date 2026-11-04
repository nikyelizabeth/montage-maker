import { useEffect, useState } from 'react'
import { notesSummary, type UpdatesView, type WhatsNew } from '../../../shared/updates'

interface Props {
  /** Starts the save-then-install flow (Restart & Install Now). */
  onInstall: () => void
  /** The app's data is unlocked (What's New is only fetched then; it never unlocks anything). */
  unlocked?: boolean
}

/**
 * The discreet in-app update notice (requirements §3): version, date, summary of changes, and View What's New /
 * Download Update / Remind Me Later. It also shows download progress with Cancel. Text only; notes are plain text.
 */
export function UpdateNotice({ onInstall, unlocked = true }: Props): React.JSX.Element | null {
  const [v, setV] = useState<UpdatesView | null>(null)
  const [later, setLater] = useState<string | null>(null)
  const [notes, setNotes] = useState(false)
  const [fresh, setFresh] = useState<WhatsNew | null>(null)

  useEffect(() => {
    void window.api.updates.get().then(setV)
    return window.api.updates.onChanged(setV)
  }, [])

  // First start of a newly installed version (requirements 2026-11-03 §10): once per version, only while unlocked.
  useEffect(() => {
    if (unlocked) void window.api.updates.whatsNew().then((w) => w && setFresh(w))
  }, [unlocked])

  if (fresh) {
    return (
      <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && setFresh(null)}>
        <div className="modal updates-dialog" role="dialog" aria-modal="true" aria-labelledby="installed-title" data-testid="whats-new">
          <h2 id="installed-title">Montage Mirage was updated to {fresh.version}</h2>
          <p className="muted">Your projects, Library and settings were kept. Protected content stays locked until you unlock it.</p>
          <div className="updates-notes" aria-label="Release notes" tabIndex={0}>
            {fresh.notes || 'No release notes were published with this version.'}
          </div>
          <div className="modal-actions">
            <button className="primary" onClick={() => setFresh(null)} autoFocus data-testid="whats-new-close">
              Continue
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!v || !v.settings.notify) return null
  const s = v.status

  if (s.state === 'available' && !v.snoozed) {
    return (
      <>
        <aside className="update-notice" role="status" aria-label="Update available" data-testid="update-notice">
          <p>
            <strong>Update available: Montage Mirage {s.version}</strong>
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

  if (s.state === 'downloaded' && later !== s.version) {
    return (
      <aside className="update-notice" role="status" aria-label="Update ready" data-testid="update-notice">
        <p>
          <strong>Version {s.version} is downloaded and verified.</strong>
          <span className="muted" data-testid="notice-install-explain"> Montage Mirage will close, install the update and reopen.</span>
          {v.closeInstall ? <span className="muted"> It will install when you close Montage Mirage.</span> : null}
          {v.closeSkipped ? <span className="muted"> It was not installed at the last close because a job or unsaved work was still active.</span> : null}
        </p>
        <div className="row">
          <button className="primary" onClick={onInstall} title="Offers to save your project, then restarts to install" data-testid="notice-install-now">
            Restart &amp; Install Now
          </button>
          {!v.closeInstall && (
            <button onClick={() => void window.api.updates.installWhenClosed(true).then(setV)} title="Installs when you close Montage Mirage, unless a job is running" data-testid="notice-install-on-close">
              Install When I Close Montage Mirage
            </button>
          )}
          <button onClick={() => setLater(s.version)} title="Hide this until the next start; open About and updates to install any time" data-testid="notice-later">
            Later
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
