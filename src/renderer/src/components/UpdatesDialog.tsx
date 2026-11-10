import { useEffect, useState } from 'react'
import type { UpdatesView } from '../../../shared/updates'
import { NOTICES } from '../../../shared/notices'
import { Button, Dialog } from '../ui'
import { BrandLockup } from './BrandMark'

interface Props {
  onClose: () => void
  /** Starts the save-then-install flow (Restart & Install Now). */
  onInstall: () => void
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
export function UpdatesDialog({ onClose, onInstall }: Props): React.JSX.Element {
  const [v, setV] = useState<UpdatesView | null>(null)

  useEffect(() => {
    void window.api.updates.get().then(setV)
    return window.api.updates.onChanged(setV)
  }, [])

  const checking = v?.status.state === 'checking'
  const openReleasesPage = (): Promise<unknown> => window.api.updates.openReleases()
  return (
    <Dialog
      title="About and updates"
      onClose={onClose}
      width={720}
      actions={
        <Button onClick={onClose} autoFocus>
          Close
        </Button>
      }
    >
      <div className="updates-dialog">
        <div className="updates-brand"><BrandLockup size={32} /></div>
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
                    {v.build === 'stable'
                      ? v.version.includes('-dev.')
                        ? 'Private development build'
                        : 'Stable private'
                      : 'Development (Montage Mirage Dev)'}
                    {v.packaged ? '' : ', running from a development folder'}
                    {v.buildSha ? ` · ${v.buildSha.slice(0, 7)}` : ''}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Update channel</th>
                  <td data-testid="updates-channel">
                    {v.channel === 'latest'
                      ? 'Stable private (milestones only)'
                      : v.channel === 'development'
                        ? 'Development (milestones + private-dev)'
                        : 'Preview releases (never offered stable installers)'}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Last successful check</th>
                  <td data-testid="updates-last">{when(v.lastCheck)}</td>
                </tr>
              </tbody>
            </table>
            <h3>Updates</h3>
            <div data-testid="updates-status">
              <StatusLine v={v} />
            </div>
            {v.status.state === 'downloaded' && (
              <p className="hint" data-testid="updates-install-explain">Montage Mirage will close, install the update and reopen.</p>
            )}
            <div className="row">
              {v.status.state === 'available' && (
                <button
                  className="primary"
                  onClick={() => void (v.noticeOnly ? openReleasesPage() : window.api.updates.download().then(setV))}
                  title={v.noticeOnly ? 'Open the download page; install the new package with your package manager' : 'Download this version now; nothing is installed until you choose to restart'}
                >
                  {v.noticeOnly ? 'Open download page' : 'Download update'}
                </button>
              )}
              {v.status.state === 'downloading' && (
                <button onClick={() => void window.api.updates.cancelDownload().then(setV)}>Cancel download</button>
              )}
              {v.status.state === 'downloaded' && (
                <>
                  <button className="primary" onClick={onInstall} title="Offers to save your project, then restarts to install the downloaded version" data-testid="updates-install-now">
                    Restart &amp; Install Now
                  </button>
                  <button
                    aria-pressed={v.closeInstall}
                    onClick={() => void window.api.updates.installWhenClosed(!v.closeInstall).then(setV)}
                    title="Installs when you close Montage Mirage, unless a job is running"
                    data-testid="updates-install-on-close"
                  >
                    {v.closeInstall ? '✓ Installs When I Close Montage Mirage' : 'Install When I Close Montage Mirage'}
                  </button>
                  <button onClick={onClose} data-testid="updates-later">
                    Later
                  </button>
                </>
              )}
              <button
                onClick={() => void window.api.updates.check().then(setV)}
                disabled={checking || v.status.state === 'downloading' || v.status.state === 'downloaded'}
                title={checking ? 'A check is running' : 'Ask the release page whether a newer version is published'}
              >
                {checking ? 'Checking…' : 'Check for updates'}
              </button>
              <button
                onClick={() => void openReleasesPage()}
                title="Open the public release page in your web browser (installers and notes)"
              >
                Open releases page
              </button>
            </div>
            <label className="row" title="Shortly after start-up and then at the chosen interval (30 minutes by default); checks run in the background and never block editing">
              <input type="checkbox" checked={v.settings.auto} onChange={(e) => void window.api.updates.setSettings({ auto: e.target.checked }).then(setV)} />
              Check for updates automatically (more in Preferences → Updates)
            </label>
            {v.channel === 'development' && (v.previousBuilds?.length ?? 0) > 0 ? (
              <p className="hint" data-testid="updates-previous-hint">
                {v.previousBuilds!.length} previous Development-feed build{v.previousBuilds!.length === 1 ? '' : 's'} listed under Preferences → Updates (explicit
                rollback only; never automatic).
              </p>
            ) : null}
            <details data-testid="updates-notices">
              <summary>Licences and third-party software</summary>
              <p className="hint">
                Montage Mirage is built on the open-source software below. It runs FFmpeg as a separate program; FFmpeg’s source code and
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
            <details data-testid="updates-how-checked">
              <summary>How updates are checked</summary>
            <p className="hint">
              Builds are not code-signed yet, so Windows may warn before installing one. Signing comes before the commercial release. A
              checksum published with a release only shows that a download wasn’t damaged; it doesn’t prove who made it.
            </p>
            <p className="hint">
              Checks read the public release page on GitHub. Nothing about your projects, Library or keys is sent. Downloads come over HTTPS
              from that release page, and the app checks each file against the checksum (sha512) published with the release; a file that
              doesn’t match is discarded. Because builds aren’t code-signed yet, that check plus the HTTPS source is what protects the
              download. Restarting to install waits while a job runs, the Library is busy, or a project has unsaved changes (you are asked to save first), and
              your projects, Library, keys and settings are kept.
            </p>
            </details>
          </>
        )}
      </div>
    </Dialog>
  )
}
