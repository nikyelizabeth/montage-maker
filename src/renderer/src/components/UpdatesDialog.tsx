import { useEffect, useState } from 'react'
import type { UpdatesView } from '../../../shared/updates'

interface Props {
  onClose: () => void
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
    case 'unable':
      return (
        <p className={`updates-status ${s.reason === 'noReleases' ? '' : 'error'}`} role="status">
          {s.message}
        </p>
      )
  }
}

/** About / Updates (spec 31): version, build and channel, signing status, and update checking. */
export function UpdatesDialog({ onClose }: Props): React.JSX.Element {
  const [v, setV] = useState<UpdatesView | null>(null)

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
              <button
                onClick={() => void window.api.updates.check().then(setV)}
                disabled={checking}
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
            <label className="row" title="At start-up and then once a day; checks run in the background and never block editing">
              <input type="checkbox" checked={v.auto} onChange={(e) => void window.api.updates.setAuto(e.target.checked).then(setV)} />
              Check for updates automatically
            </label>
            <p className="hint">
              Checks read the public release page on GitHub. Nothing about your projects, Library or keys is sent. Installing from inside the
              app comes in a later version; until then, download the installer from the releases page.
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
