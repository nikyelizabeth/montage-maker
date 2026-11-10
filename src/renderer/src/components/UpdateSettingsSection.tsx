import { useEffect, useState } from 'react'
import { Button, Switch } from '../ui'
import { FEED_LABEL, INTERVAL_CHOICES, type FeedPreference, type UpdateSettings, type UpdatesView } from '../../../shared/updates'
import { isPrivateDevVersion } from '../../../shared/flags'
import { labsFlagEnabled } from './LabsSettingsSection'
import {
  checkUpdates,
  installPrevious,
  setInstallOnQuit,
  setUpdateSettings,
  useUpdatesView
} from '../store/updates'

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
  const v = useUpdatesView()
  const [labsRollback, setLabsRollback] = useState(() => labsFlagEnabled('labs.showRollbackList'))
  const [installing, setInstalling] = useState<string | null>(null)
  const [installMsg, setInstallMsg] = useState<string | null>(null)

  useEffect(() => {
    const onLabs = (): void => setLabsRollback(labsFlagEnabled('labs.showRollbackList'))
    window.addEventListener('montage-labs-changed', onLabs)
    return () => window.removeEventListener('montage-labs-changed', onLabs)
  }, [])

  if (!v) return <p className="hint">Loading update settings…</p>
  const s = v.settings
  const set = (patch: Partial<UpdateSettings>): void => void setUpdateSettings(patch)
  const toggle = (key: 'auto' | 'autoDownload' | 'autoSave' | 'notify' | 'whatsNew' | 'isolatedDevProfile', label: string, title: string): React.JSX.Element => (
    <Switch className="field" label={label} checked={s[key]} title={title} onChange={(on) => set({ [key]: on })} />
  )
  const sharedIdentity = v.build === 'stable'
  const showRollback = sharedIdentity && (s.feed === 'development' || isPrivateDevVersion(v.version))

  const onInstallPrevious = (version: string): void => {
    if (installing) return
    setInstalling(version)
    setInstallMsg(null)
    void installPrevious(version)
      .then((r) => {
        if (r.ok) setInstallMsg(`Installing ${version}… Montage Mirage will restart.`)
        else if (r.blockers.length) setInstallMsg(`Cannot install yet: ${r.blockers.join(', ')}.`)
        else setInstallMsg(`Could not install ${version}. Nothing was changed.`)
      })
      .catch((err: unknown) => {
        setInstallMsg((err as Error)?.message ?? String(err))
      })
      .finally(() => setInstalling(null))
  }

  return (
    <div data-testid="update-settings">
      <h3>Updates</h3>
      <table className="updates-table">
        <tbody>
          <tr>
            <th scope="row">Installed version</th>
            <td data-testid="upd-version">{v.version}</td>
          </tr>
          {v.buildSha ? (
            <tr>
              <th scope="row">Build</th>
              <td data-testid="upd-build-sha">{v.buildSha}</td>
            </tr>
          ) : null}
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
      {sharedIdentity ? (
        <div className="field" data-testid="upd-feed">
          <span>Update channel</span>
          <div className="row" title="Stable private offers milestone releases only. Development also offers private-dev builds.">
            <Button
              aria-pressed={s.feed === 'stablePrivate'}
              onClick={() => set({ feed: 'stablePrivate' as FeedPreference })}
            >
              {FEED_LABEL.stablePrivate}
            </Button>
            <Button
              aria-pressed={s.feed === 'development'}
              onClick={() => set({ feed: 'development' as FeedPreference })}
            >
              {FEED_LABEL.development}
            </Button>
          </div>
        </div>
      ) : null}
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
        {v.build === 'dev' ? (
          <span data-testid="upd-stable-only" title="This development build follows the separate preview channel and is never offered stable installers.">
            Not applicable: preview channel
          </span>
        ) : s.feed === 'stablePrivate' ? (
          <span data-testid="upd-stable-only" title="Stable private only offers published milestone releases (never private-dev, preview, alpha, beta, draft).">
            ☑ On (Stable private)
          </span>
        ) : (
          <span data-testid="upd-stable-only" title="Development channel also offers private-dev builds. Rollback is explicit only.">
            Off (Development channel)
          </span>
        )}
      </div>
      {toggle('autoDownload', 'Automatically download updates', 'Downloads an available update in the background. Nothing is installed until you choose to restart.')}
      {toggle('autoSave', 'Automatically save before installation', 'Saves the open project before an update is installed')}
      <Switch
        className="field"
        label="Install on safe application close"
        checked={s.installOnClose}
        title="A downloaded update installs when you close Montage Mirage normally. Never while jobs run."
        onChange={(on) => void setInstallOnQuit(on)}
      />
      {toggle('notify', 'Show update notifications', 'Shows the small notice when an update is available or downloading')}
      {toggle('whatsNew', 'Show What’s New after updating', 'Shows the release notes once after a new version is installed')}
      {sharedIdentity
        ? toggle(
            'isolatedDevProfile',
            'Use a separate development profile',
            'Optional separate user-data folder for private-dev experiments. Forced on for Schema-risk builds.'
          )
        : null}
      {showRollback ? (
        <div className="field" data-testid="upd-previous-builds">
          <span>Install a previous build…</span>
          {!labsRollback ? (
            <p className="hint">
              Turn on <strong>Show previous-build list in Updates</strong> under Preferences → Labs to enable explicit rollback
              installs (never automatic).
            </p>
          ) : v.previousBuilds && v.previousBuilds.length > 0 ? (
            <>
              <ul>
                {v.previousBuilds.map((b) => (
                  <li key={b.version} data-testid={`upd-previous-${b.version}`}>
                    <span>{b.version}</span>
                    {b.name ? ` — ${b.name}` : ''}
                    <Button
                      data-testid={`upd-install-previous-${b.version}`}
                      disabled={installing !== null || v.status.state === 'downloading' || v.status.state === 'checking'}
                      title="Explicit rollback only; never automatic. Downloads then installs this Development-feed build."
                      onClick={() => onInstallPrevious(b.version)}
                    >
                      {installing === b.version ? 'Installing…' : 'Install'}
                    </Button>
                  </li>
                ))}
              </ul>
              {installMsg ? (
                <p className="hint" role="status" data-testid="upd-install-previous-msg">
                  {installMsg}
                </p>
              ) : null}
            </>
          ) : (
            <p className="hint">Previous private-dev builds appear here once the Development feed lists them.</p>
          )}
        </div>
      ) : null}
      <div className="row">
        <button onClick={() => void checkUpdates()} disabled={v.status.state === 'checking' || v.status.state === 'downloading' || v.status.state === 'downloaded'}>
          Check now
        </button>
      </div>
    </div>
  )
}
