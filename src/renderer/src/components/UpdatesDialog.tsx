import { useEffect, useState } from 'react'
import { BLOCKER_TEXT, type InstallBlocker, type UpdatesView } from '../../../shared/updates'
import { NOTICES } from '../../../shared/notices'

interface Props {
  onClose: () => void
  /** Whether the open project has changes not saved to its file. */
  hasUnsaved: () => boolean
}

const when = (ms: number | null): string => (ms ? new Date(ms).toLocaleString() : 'Never')

function StatusLine({ v }: { v: UpdatesView }): React.JSX.Element {
  const s = v.status
  switch (s.state) {
    case 'idle':
      return <p className="hint">Not checked yet this session.</p>
    case 'checking':
      return <p className="hint">Checking…</p>
    case 'upToDate':
      return (
        <p className="updates-status ok">
          <strong>Up to date.</strong> {s.latest ? `The latest ${v.channel === 'preview' ? 'preview' : 'published'} version is ${s.latest}.` : ''}
        </p>
      )
    case 'available':
      return (
        <div className="updates-status available">
          <p>
            <strong>Update available: {s.version}</strong>
            {s.name && s.name !== s.version ? ` (${s.name})` : ''}
            {s.date ? `, published ${new Date(s.date).toLocaleDateString()}` : ''}.
          </p>
          <div className="updates-notes" aria-label="Release notes" tabIndex={0}>
            {s.notes || 'No release notes were published with this version.'}
          </div>
        </div>
      )
    case 'downloading':
      return (
        <div className="updates-status available">
          <p>
            <strong>Downloading {s.version}…</strong> {s.percent}%
            {s.total > 0 ? ` (${(s.transferred / 1048576).toFixed(1)} of ${(s.total / 1048576).toFixed(1)} MB)` : ''}
          </p>
          <progress value={s.percent} max={100} aria-label="Download progress" data-testid="updates-progress" />
        </div>
      )
    case 'downloaded':
      return (
        <p className="updates-status ok">
          <strong>Version {s.version} is downloaded and verified.</strong> Restart to install it.
        </p>
      )
    case 'unable':
      return (
        <p className={`updates-status ${s.reason === 'noReleases' ? '' : 'error'}`} role="status">
          {s.message}
        </p>
      )
  }
}

/** About / Updates (spec 31): version, build and channel, signing status, and update checking. */
export function UpdatesDialog({ onClose, hasUnsaved }: Props): React.JSX.Element {
  const [v, setV] = useState<UpdatesView | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [blocked, setBlocked] = useState<InstallBlocker[]>([])

  const install = async (): Promise<void> => {
    const r = await window.api.updates.install(hasUnsaved())
    setV(r.view)
    setBlocked(r.blockers)
    if (r.blockers.length) setConfirming(false)
  }

  useEffect(() => {
    void window.api.updates.get().then(setV)
    return window.api.updates.onChanged(setV)
  }, [])

  const checking = v?.status.state === 'checking'
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal updates-dialog" role="dialog" aria-modal="true" aria-labelledby="updates-title">
        <h2 id="updates-title">About and updates</h2>
        {!v ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <table className="updates-table">
              <tbody>
                <tr>
                  <th scope="row">Version</th>
                  <td data-testid="updates-version">{v.version}</td>
                </tr>
                <tr>
                  <th scope="row">Build</th>
                  <td data-testid="updates-build">
                    {v.build === 'stable' ? 'Stable' : 'Development (Montage Maker Dev)'}
                    {v.packaged ? '' : ', running from a development folder'}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Update channel</th>
                  <td data-testid="updates-channel">
                    {v.channel === 'latest' ? 'Stable releases' : 'Preview releases (never offered stable installers)'}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Last successful check</th>
                  <td data-testid="updates-last">{when(v.lastCheck)}</td>
                </tr>
              </tbody>
            </table>
            <p className="hint">
              Builds are not code-signed yet, so Windows may warn before installing one. Signing comes before the commercial release. A
              checksum published with a release only shows that a download wasn’t damaged; it doesn’t prove who made it.
            </p>

            <h3>Updates</h3>
            <div data-testid="updates-status">
              <StatusLine v={v} />
            </div>
            <div className="row">
              {v.status.state === 'available' && (
                <button className="primary" onClick={() => void window.api.updates.download().then(setV)} title="Download this version now; nothing is installed until you choose to restart">
                  Download update
                </button>
              )}
              {v.status.state === 'downloading' && (
                <button onClick={() => void window.api.updates.cancelDownload().then(setV)}>Cancel download</button>
              )}
              {v.status.state === 'downloaded' && (
                <button className="primary" onClick={() => setConfirming(true)} title="Close Montage Maker and install the downloaded version">
                  Restart to install
                </button>
              )}
              <button
                onClick={() => void window.api.updates.check().then(setV)}
                disabled={checking || v.status.state === 'downloading' || v.status.state === 'downloaded'}
                title={checking ? 'A check is running' : 'Ask the release page whether a newer version is published'}
              >
                {checking ? 'Checking…' : 'Check for updates'}
              </button>
              <button
                onClick={() => void window.api.updates.openReleases()}
                title="Open the public release page in your web browser (installers and notes)"
              >
                Open releases page
              </button>
            </div>
            {blocked.length > 0 && v.status.state === 'downloaded' && (
              <div className="updates-status error" role="alert" data-testid="updates-blocked">
                <p>
                  <strong>Not restarting yet.</strong>
                </p>
                <ul>
                  {blocked.map((b) => (
                    <li key={b}>{BLOCKER_TEXT[b]}</li>
                  ))}
                </ul>
              </div>
            )}
            {confirming && v.status.state === 'downloaded' && (
              <div className="updates-status available" role="alertdialog" aria-label="Confirm restart" data-testid="updates-confirm">
                <p>
                  <strong>Restart Montage Maker now to install {v.status.version}?</strong> Your projects, Library, keys, settings and recovery
                  data are kept. Protected areas will be locked when the app closes.
                </p>
                <div className="row">
                  <button className="primary" onClick={() => void install()} autoFocus>
                    Restart and install
                  </button>
                  <button onClick={() => setConfirming(false)}>Not now</button>
                </div>
              </div>
            )}
            {v.status.state === 'downloaded' && (
              <label className="row" title="Off by default. Nothing is installed when you close the app unless you tick this">
                <input type="checkbox" checked={v.settings.installOnClose} onChange={(e) => void window.api.updates.setInstallOnQuit(e.target.checked).then(setV)} />
                Also install it when I next close Montage Maker
              </label>
            )}
            <label className="row" title="Shortly after start-up and then at the chosen interval (30 minutes by default); checks run in the background and never block editing">
              <input type="checkbox" checked={v.settings.auto} onChange={(e) => void window.api.updates.setSettings({ auto: e.target.checked }).then(setV)} />
              Check for updates automatically (more in Preferences → Updates)
            </label>
            <details data-testid="updates-notices">
              <summary>Licences and third-party software</summary>
              <p className="hint">
                Montage Maker is built on the open-source software below. It runs FFmpeg as a separate program; FFmpeg’s source code and
                licence text are available from the addresses given.
              </p>
              <ul className="hint">
                {NOTICES.map((n) => (
                  <li key={n.name}>
                    <strong>{n.name}</strong>: {n.use}. Licence: {n.licence}. {n.source}
                  </li>
                ))}
              </ul>
            </details>
            <p className="hint">
              Checks read the public release page on GitHub. Nothing about your projects, Library or keys is sent. Downloads come over HTTPS
              from that release page, and the app checks each file against the checksum (sha512) published with the release; a file that
              doesn’t match is discarded. Because builds aren’t code-signed yet, that check plus the HTTPS source is what protects the
              download. Restarting to install waits while a job runs, the Library is busy, or the open project has unsaved changes, and
              your projects, Library, keys and settings are kept.
            </p>
          </>
        )}
        <div className="modal-actions">
          <button onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
