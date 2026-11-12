import { useEffect, useState } from 'react'
import { Dialog } from '../ui/Dialog'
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
      <Dialog
        title={`Montage Mirage was updated to ${fresh.version}`}
        size="M"
        onClose={() => setFresh(null)}
        actions={
          <button className="primary" onClick={() => setFresh(null)} autoFocus data-testid="whats-new-close">
            Continue
          </button>
        }
      >
        <div data-testid="whats-new">
          <p className="muted">Your projects, Library and settings were kept. Protected content stays locked until you unlock it.</p>
          <div className="updates-notes" aria-label="Release notes" tabIndex={0}>
            {fresh.notes || 'No release notes were published with this version.'}
          </div>
        </div>
      </Dialog>
    )
  }

  if (!v || !v.settings.notify) return null
  const s = v.status
  // Linux .deb: the update is announced with a link only (PQ-5).
  const getUpdate = (): void => void (v.noticeOnly ? window.api.updates.openReleases() : window.api.updates.download().then(setV))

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
            <button
              className="primary"
              onClick={getUpdate}
              title={v.noticeOnly ? 'Open the download page; install the new package with your package manager' : 'Download this version now; nothing is installed until you choose to restart'}
            >
              {v.noticeOnly ? 'Open Download Page' : 'Download Update'}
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
          <Dialog
            title={`What’s new in ${s.version}`}
            size="M"
            onClose={() => setNotes(false)}
            actions={
              <>
                <button onClick={() => setNotes(false)} autoFocus>
                  Close
                </button>
                <button className="primary" onClick={() => { setNotes(false); getUpdate() }}>
                  {v.noticeOnly ? 'Open Download Page' : 'Download Update'}
                </button>
              </>
            }
          >
            <div className="updates-notes" aria-label="Release notes" tabIndex={0} data-testid="update-notes">
              {s.notes || 'No release notes were published with this version.'}
            </div>
          </Dialog>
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
