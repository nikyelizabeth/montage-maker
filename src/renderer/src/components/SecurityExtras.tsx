import { useEffect, useState } from 'react'
import type { SecurityLogEntry, SecurityResult, SecurityState } from '../../../shared/types'
import { PASSWORD_AFTER_HOURS } from '../../../shared/securityPolicy'
import { checkLibraryCloudSync, openDiskEncryptionSettings, readDiskEncryption, type CloudSyncCheckResult } from '../store/library'
import { Button } from '../ui/Button'

/** The tabs added in D10: Overview, Access (timers and section locks), Decoy and Activity. */
export interface ExtraProps {
  state: SecurityState
  /** A fresh copy of the confirmed PIN/password as bytes on every call (see SecurityDialog TabProps). */
  auth: () => Uint8Array
  run: (fn: () => Promise<SecurityResult>, success: string) => Promise<SecurityResult>
  setMessage: (m: { ok: boolean; text: string } | null) => void
}

const CLOSE_MINUTES = [5, 15, 30, 60, 240, 480, 1440]
const minutesLabel = (m: number): string => (m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : m % 60 === 0 && m < 1440 ? `${m / 60} hours` : '1 day')

export function OverviewTab({ state }: ExtraProps): React.JSX.Element {
  const legacy = Object.values(state.kdf).filter((k) => k === 'scrypt').length
  const pw = state.passwordAfter === 'never' ? 'never' : state.passwordAfter === 'always' ? 'every time' : `after ${state.passwordAfter} hours locked`
  const tips: string[] = []
  if (state.mode === 'pin' && !state.hasMaster) tips.push('Add a password (Recovery tab). The "password after a while" rule and a safe attempt limit both need one.')
  if (state.mode === 'pin') tips.push('Longer PINs are harder to guess. PINs can be 4 to 8 digits; 6 is a good choice.')
  if (state.policy.maxAttempts === 0 && state.policy.action !== 'wipe') tips.push('Turn on a limit for wrong PIN tries (Protection tab).')
  if (state.passwordAfter === 'never' && state.mode === 'pin') tips.push('Ask for the password again after the app has been locked for a while (Access tab).')
  if (legacy) tips.push(`${legacy} stored sign-in ${legacy === 1 ? 'method uses' : 'methods use'} the older key-derivation form and upgrade to Argon2id the next time ${legacy === 1 ? 'it is' : 'they are'} used.`)
  const [cloud, setCloud] = useState<CloudSyncCheckResult | null>(null)
  const [disk, setDisk] = useState<'encrypted' | 'not-encrypted' | 'unknown' | null>(null)
  useEffect(() => {
    void checkLibraryCloudSync().then(setCloud)
    void readDiskEncryption().then(setDisk)
  }, [])
  return (
    <>
      <p className="muted">A summary of how the app is protected right now.</p>
      <ul className="security-summary">
        <li>
          <strong>Sign-in:</strong> {state.mode === 'pin' ? 'PIN' : 'Password'}
          {state.hasMaster && ' + password'}
          {state.hasRecoveryKey && ' + recovery key'}
          {state.questions.length > 0 && ' + security questions'}
        </li>
        <li>
          <strong>Wrong tries:</strong> {state.policy.maxAttempts === 0 ? 'no limit (waits grow longer)' : `${state.policy.maxAttempts} allowed, then ${state.policy.action === 'wipe' ? 'data is erased' : state.policy.action === 'master' ? 'the PIN is switched off until your password or recovery key is used' : 'a wait'}`}
        </li>
        <li>
          <strong>Password asked again:</strong> {state.mode === 'pin' ? pw : 'every time (you sign in with a password)'}
        </li>
        <li>
          <strong>Closing the open project:</strong>{' '}
          {state.projectClose.mode === 'never' ? 'never' : state.projectClose.mode === 'lock' ? 'when the app locks' : `after ${minutesLabel(state.projectClose.minutes)} locked`}
        </li>
        <li>
          <strong>Locked sections:</strong> {[state.sections.library.on && 'Library', state.sections.jobs.on && 'Jobs'].filter(Boolean).join(', ') || 'none'}
        </li>
        <li>
          <strong>Decoy sign-in:</strong> {state.hasDecoy.primary || state.hasDecoy.password ? 'set up' : 'not set up'}
        </li>
        <li>
          <strong>App files encrypted:</strong> {state.encrypted ? 'yes' : 'no'}
        </li>
        <li>
          <strong>Protected clipboard:</strong>{' '}
          {state.blockProtectedCopy
            ? 'copying out blocked'
            : `clears after ${state.protectedClipboardClearSeconds ?? 60}s (and on lock)`}
        </li>
        <li data-testid="disk-encryption-row">
          <strong>Windows drive encryption:</strong>{' '}
          <span data-testid="disk-encryption-state">{disk === null ? 'checking…' : disk === 'encrypted' ? 'on (BitLocker / device encryption)' : disk === 'not-encrypted' ? 'off' : 'unknown'}</span>{' '}
          <Button kind="ghost" onClick={() => void openDiskEncryptionSettings()}>
            Open Windows setting
          </Button>
          <div className="hint">
            Drive encryption also protects the pagefile and the hibernation file, which the app cannot. When the PC sleeps, the app erases its keys first. This is read-only: the app never changes Windows settings.
          </div>
        </li>
      </ul>
      {cloud?.warning && (
        <div className="security-cloud-warning" data-testid="cloud-sync-warning" role="status">
          <h3>Cloud sync folder</h3>
          <p>{cloud.warning}</p>
          <ul className="security-summary">
            {cloud.findings.map((f) => (
              <li key={`${f.role}:${f.path}`}>
                <strong>{f.role}:</strong> {f.summary}
              </li>
            ))}
          </ul>
          <p className="hint">{cloud.moveLibraryHint}</p>
        </div>
      )}
      {tips.length > 0 && (
        <>
          <h3>Suggestions</h3>
          <ul className="security-summary">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      <p className="hint">
        Passwords are turned into keys with Argon2id, which makes guessing from a copy of the lock file slow and memory-hungry. A short PIN is still easy to
        guess from such a copy, which is why the PIN is also sealed to your Windows account, stops working after too many wrong tries, and is not accepted
        once the password is due.
      </p>
    </>
  )
}

export function AccessTab({ state, auth, run }: ExtraProps): React.JSX.Element {
  const [after, setAfter] = useState<string>(String(state.passwordAfter))
  const [closeMode, setCloseMode] = useState(state.projectClose.mode)
  const [closeMin, setCloseMin] = useState(state.projectClose.minutes)
  const [library, setLibrary] = useState(state.sections.library.on)
  const [jobs, setJobs] = useState(state.sections.jobs.on)
  const pinNoPw = state.mode === 'pin' && !state.hasMaster
  const save = (): void => {
    const passwordAfter = after === 'always' || after === 'never' ? after : Number(after)
    void run(
      () => window.api.security.setAccess(auth(), { passwordAfter, projectClose: { mode: closeMode, minutes: closeMin }, sections: { library, jobs } }),
      'Saved.'
    )
  }
  return (
    <form
      className="security-form"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <h3>Password after the app was locked</h3>
      <label className="field">
        <span>Ask for the password instead of the PIN</span>
        <select
          value={after}
          disabled={state.mode !== 'pin'}
          title="If the app has been locked for this long, the PIN is not accepted and you sign in with your password. Restarting the app or the computer does not reset the clock"
          onChange={(e) => setAfter(e.target.value)}
        >
          <option value="always">Every time</option>
          {PASSWORD_AFTER_HOURS.map((h) => (
            <option key={h} value={h}>
              After {h} hour{h === 1 ? '' : 's'} locked{h === 8 ? ' (recommended)' : ''}
            </option>
          ))}
          <option value="never">Never</option>
        </select>
      </label>
      <p className="hint">
        {state.mode !== 'pin'
          ? 'You sign in with a password already, so this does not apply.'
          : pinNoPw
            ? 'This takes effect once you add a password on the Recovery tab.'
            : 'Within this time your PIN works. After it, only your password does; a wrong PIN is not counted against you then.'}
      </p>

      <h3>Close the open project</h3>
      <label className="field">
        <span>When the app locks</span>
        <select value={closeMode} onChange={(e) => setCloseMode(e.target.value as typeof closeMode)} title="Saves the project (if it has a file) and returns to the home screen the next time you unlock. Nothing is deleted">
          <option value="never">Keep the project open</option>
          <option value="lock">Close it as soon as the app locks</option>
          <option value="after">Close it if the app stayed locked for…</option>
        </select>
      </label>
      {closeMode === 'after' && (
        <label className="field">
          <span>Locked for at least</span>
          <select value={closeMin} onChange={(e) => setCloseMin(Number(e.target.value))}>
            {CLOSE_MINUTES.map((m) => (
              <option key={m} value={m}>
                {minutesLabel(m)}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="hint">The project is closed when you next unlock. If it has unsaved changes and cannot be saved, it stays open and you are told.</p>

      <h3>Lock sections</h3>
      <label className="check">
        <input type="checkbox" checked={library} onChange={(e) => setLibrary(e.target.checked)} title="The Library tab asks for your PIN or password each time the app is unlocked" />
        Library
      </label>
      <label className="check">
        <input type="checkbox" checked={jobs} onChange={(e) => setJobs(e.target.checked)} title="The Jobs tab asks for your PIN or password; job names and files are hidden until then. Running jobs keep running" />
        Jobs
      </label>
      <p className="hint">A locked section hides its names, pictures and paths until you enter your PIN or password. It is a lock inside the app; files in encrypted Library folders are protected by their own encryption.</p>
      <button type="submit" className="primary">
        Save
      </button>
    </form>
  )
}

export function DecoyTab({ state, auth, run, setMessage }: ExtraProps): React.JSX.Element {
  const [pin, setPin] = useState('')
  const [pw, setPw] = useState('')
  const isPin = state.mode === 'pin'
  const set = async (which: 'primary' | 'password', value: string | null): Promise<void> => {
    const res = await run(() => window.api.security.setDecoy(auth(), which, value), value === null ? 'Decoy removed.' : 'Decoy saved.')
    if (res.ok) {
      setPin('')
      setPw('')
    } else if (!res.error) setMessage({ ok: false, text: 'Could not save.' })
  }
  return (
    <>
      <p className="muted">
        A decoy PIN or password opens Montage Mirage to a blank, empty project instead of your real work. Your Library, projects, recent files, jobs and settings stay locked and hidden.
      </p>
      <p className="hint">
        This is a privacy screen, not a guarantee against someone who can inspect your computer closely. Leaving it needs a real sign-in (lock the app, then enter your real PIN or password). Using the decoy is recorded in the Activity list. Entering it counts toward the wrong-tries limit.
      </p>
      <div className="security-form">
        <label className="field">
          <span>Decoy {isPin ? 'PIN' : 'password'} {state.hasDecoy.primary ? '(set)' : '(not set)'}</span>
          <input type="password" inputMode={isPin ? 'numeric' : undefined} value={pin} placeholder={isPin ? '4-8 digits, different from your real PIN' : 'different from your real password'} onChange={(e) => setPin(isPin ? e.target.value.replace(/\D/g, '').slice(0, 8) : e.target.value)} />
        </label>
        <div className="row">
          <button className="primary" disabled={!pin} onClick={() => void set('primary', pin)}>
            {state.hasDecoy.primary ? 'Change decoy' : 'Set decoy'}
          </button>
          {state.hasDecoy.primary && <button onClick={() => void set('primary', null)}>Remove</button>}
        </div>
        {isPin && (
          <>
            <label className="field">
              <span>Decoy password {state.hasDecoy.password ? '(set)' : '(not set)'}</span>
              <input type="password" value={pw} placeholder="at least 8 characters, different from your real passwords" onChange={(e) => setPw(e.target.value)} />
            </label>
            <div className="row">
              <button className="primary" disabled={!pw} onClick={() => void set('password', pw)}>
                {state.hasDecoy.password ? 'Change decoy' : 'Set decoy'}
              </button>
              {state.hasDecoy.password && <button onClick={() => void set('password', null)}>Remove</button>}
            </div>
          </>
        )}
      </div>
    </>
  )
}

const KIND_TEXT: Record<string, string> = {
  unlock: 'Unlocked',
  'unlock-failed': 'Wrong sign-in',
  lock: 'Locked',
  'auto-lock': 'Locked automatically (idle)',
  'sleep-lock': 'Locked (sleep or screen lock)',
  'settings-unlock': 'Opened security settings',
  'settings-unlock-failed': 'Wrong sign-in for security settings',
  'pin-disabled': 'PIN switched off after too many wrong tries',
  'pin-restored': 'PIN switched back on',
  'credential-changed': 'Sign-in method changed',
  'policy-changed': 'Security setting changed',
  'recovery-used': 'Recovery key used',
  'decoy-used': 'Decoy sign-in used',
  'area-locked': 'Protected area locked',
  'area-unlocked': 'Protected area unlocked',
  'section-unlocked': 'Section opened',
  reveal: 'Saved Browser password shown or copied',
  'log-cleared': 'Activity list cleared',
  migrated: 'Sign-in upgraded to Argon2id',
  dropped: 'Older events not kept',
  'model-download': 'AI model download started',
  'model-verified': 'AI model checked',
  'model-removed': 'AI model removed',
  'index-worker-start': 'Media analysis helper started',
  'index-worker-kill': 'Media analysis helper stopped',
  'assistant-start': 'AI session started',
  'assistant-end': 'AI session ended',
  'ops-assistant': 'AI changes approved',
  'ops-index': 'Automatic library changes approved',
  'cloud-consent': 'Online AI send allowed'
}
const METHOD_TEXT: Record<string, string> = { pin: 'PIN', password: 'password', master: 'master password', recovery: 'recovery key', questions: 'security questions' }

export function describeEntry(e: SecurityLogEntry): string {
  const base = KIND_TEXT[e.kind] ?? e.kind
  const how = e.method ? ` (${METHOD_TEXT[e.method] ?? e.method})` : ''
  const what = e.detail ? `: ${e.detail}` : ''
  const times = e.n && e.n > 1 ? ` × ${e.n}` : ''
  return `${base}${how}${what}${times}`
}

export function ActivityTab({ state, auth, run }: ExtraProps): React.JSX.Element {
  const [entries, setEntries] = useState<SecurityLogEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = (): void => {
    void window.api.security.log(auth()).then((r) => {
      if (r.ok) setEntries(r.entries ?? [])
      else setError(r.error ?? 'Could not read the list.')
    })
  }
  useEffect(load, [auth])
  return (
    <>
      {state.alert && (
        <div className="lock-warning" data-notice="failed-attempts">
          {state.alert.count} failed unlock attempt{state.alert.count === 1 ? '' : 's'} while you were away — last at{' '}
          {new Date(state.alert.lastAt).toLocaleString()}.
          <button className="link" onClick={() => void window.api.security.dismissAlert()}>
            Dismiss
          </button>
        </div>
      )}
      <p className="muted">Security events from the last 90 days (up to 1,000). Stored encrypted; no PINs, passwords, file names or project names are ever written here.</p>
      {error && <div className="lock-error">{error}</div>}
      {entries && (
        <ul className="security-log" style={{ maxHeight: 260, overflow: 'auto', margin: 0, padding: '0 0 0 1em', fontSize: 'var(--font-md)' }}>
          {entries.length === 0 && <li>Nothing recorded yet.</li>}
          {entries.map((e, i) => (
            <li key={i}>
              <span className="muted">{new Date(e.t).toLocaleString()}</span> · {describeEntry(e)}
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button onClick={() => void run(() => window.api.security.clearLog(auth()), 'Activity list cleared.').then(load)} title="Clearing is itself recorded">
          Clear list
        </button>
      </div>
    </>
  )
}
