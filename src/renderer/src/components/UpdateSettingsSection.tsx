import { useEffect, useState } from 'react'
import { INTERVAL_CHOICES, type UpdateSettings, type UpdatesView } from '../../../shared/updates'

const when = (ms: number | null): string => (ms ? new Date(ms).toLocaleString() : 'Never')

function availability(v: UpdatesView): string {
  const s = v.status
  switch (s.state) {
    case 'idle':
      return 'Not checked yet this session'
    case 'checking':
      return 'Checking…'
    case 'upToDate':
      return 'Up to date'
    case 'available':
      return `Version ${s.version} is available`
    case 'downloading':
      return `Downloading ${s.version}: ${s.percent}%`
    case 'downloaded':
      return `Version ${s.version} is downloaded and verified. Ready to install (choose Restart in About and updates)`
    case 'unable':
      return s.message
  }
}

const intervalLabel = (m: number): string => (m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : m < 1440 ? `${m / 60} hours` : '24 hours')

/** Preferences → Updates (requirements §9). Values are saved by the main process; nothing else is sent anywhere. */
export function UpdateSettingsSection(): React.JSX.Element {
  const [v, setV] = useState<UpdatesView | null>(null)
  useEffect(() => {
    void window.api.updates.get().then(setV)
    return window.api.updates.onChanged(setV)
  }, [])
  if (!v) return <p className="hint">Loading update settings…</p>
  const s = v.settings
  const set = (patch: Partial<UpdateSettings>): void => void window.api.updates.setSettings(patch).then(setV)
  const toggle = (key: 'auto' | 'autoDownload' | 'autoSave' | 'notify' | 'whatsNew', label: string, title: string): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <input type="checkbox" checked={s[key]} title={title} onChange={(e) => set({ [key]: e.target.checked })} />
    </label>
  )
  return (
    <div data-testid="update-settings">
      <h3>Updates</h3>
      <table className="updates-table">
        <tbody>
          <tr>
            <th scope="row">Installed version</th>
            <td data-testid="upd-version">{v.version}</td>
          </tr>
          <tr>
            <th scope="row">Last successful check</th>
            <td data-testid="upd-last">{when(v.lastCheck)}</td>
          </tr>
          <tr>
            <th scope="row">Update status</th>
            <td data-testid="upd-status">{availability(v)}</td>
          </tr>
        </tbody>
      </table>
      {v.status.state === 'downloading' && <progress value={v.status.percent} max={100} aria-label="Download progress" />}
      {toggle('auto', 'Automatically check for updates', 'Checks the public release page shortly after start-up and then at the interval below. Never blocks editing.')}
      <label className="field">
        <span>Check interval</span>
        <select value={s.intervalMin} disabled={!s.auto} title="How often to check while Montage Mirage is running" onChange={(e) => set({ intervalMin: Number(e.target.value) })}>
          {INTERVAL_CHOICES.map((m) => (
            <option key={m} value={m}>
              {intervalLabel(m)}
            </option>
          ))}
        </select>
      </label>
      <div className="field">
        <span>Stable releases only</span>
        {v.stableOnly ? (
          <span data-testid="upd-stable-only" title="Stable builds are only ever offered published, stable releases (never alpha, beta, preview, release-candidate, draft or development builds). This cannot be turned off.">
            ☑ On (enforced)
          </span>
        ) : (
          <span data-testid="upd-stable-only" title="This development build follows the separate preview channel and is never offered stable installers.">
            Not applicable: preview channel
          </span>
        )}
      </div>
      {toggle('autoDownload', 'Automatically download updates', 'Downloads an available update in the background. Nothing is installed until you choose to restart.')}
      {toggle('autoSave', 'Automatically save before installation', 'Saves the open project before an update is installed')}
      <label className="field">
        <span>Install on safe application close</span>
        <input
          type="checkbox"
          checked={s.installOnClose}
          title="A downloaded update installs when you close Montage Mirage normally. Never while jobs run."
          onChange={(e) => void window.api.updates.setInstallOnQuit(e.target.checked).then(setV)}
        />
      </label>
      {toggle('notify', 'Show update notifications', 'Shows the small notice when an update is available or downloading')}
      {toggle('whatsNew', 'Show What’s New after updating', 'Shows the release notes once after a new version is installed')}
      <div className="row">
        <button onClick={() => void window.api.updates.check().then(setV)} disabled={v.status.state === 'checking' || v.status.state === 'downloading' || v.status.state === 'downloaded'}>
          Check now
        </button>
      </div>
    </div>
  )
}
