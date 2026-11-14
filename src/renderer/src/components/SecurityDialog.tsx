import { useCallback, useEffect, useRef, useState } from 'react'
import { reportSecuritySurface } from '../store/securitySurface'
import { Dialog } from '../ui/Dialog'
import { Switch } from '../ui/Toggle'
import { Tooltip } from '../ui/Popup'
import { ActivityTab, AccessTab, DecoyTab, OverviewTab } from './SecurityExtras'
import { BrowserSecurityTab } from './BrowserSecurity'
import { SecurityReauthGate } from './SecurityReauthGate'
import { useSecretFields } from './useSecretFields'
import type { LockMode, RetryAction, RetryPolicy, SecurityResult, SecurityState, WipeScope } from '../../../shared/types'

interface Props {
  state: SecurityState
  onClose: () => void
  /** Only these tabs (setup leaves out retry limits and erasing). */
  tabs?: Tab[]
  note?: string
  /** The tab to show first (e.g. Activity from the failed-attempts message). */
  initialTab?: Tab
}

export type Tab = 'overview' | 'lock' | 'access' | 'browser' | 'recovery' | 'protection' | 'encryption' | 'decoy' | 'activity'
type Message = { ok: boolean; text: string } | null

const TAB_LABELS: Record<Tab, string> = {
  overview: 'Overview',
  lock: 'Lock',
  access: 'Access',
  browser: 'Browser',
  recovery: 'Recovery',
  protection: 'Protection',
  encryption: 'Encryption',
  decoy: 'Decoy',
  activity: 'Activity'
}
export const LOCK_ON_MINIMIZE_TIP = 'Locks the app whenever its window is minimised. Has no effect until a PIN or password is set'
export const AUTO_UNLOCK_PIN_TIP =
  'On: the lock screen and the Browser unlock as soon as the last digit is typed. Off: press ✓ or Enter. A PIN set by an older version needs ✓ once; after that it unlocks automatically.'
export const SHUFFLE_KEYPAD_TIP =
  'On: the 0–9 keys appear in a new random order every time a PIN keypad is shown (lock screen, Browser, re-auth). Delete and Unlock stay in place. Typing digits on the keyboard still works. Off: standard phone layout.'
export const BLOCK_PROTECTED_COPY_TIP =
  'On: nothing can be copied out of a protected project. Off: copied text is cleared from the clipboard after a short time and when the app locks.'
export const HIDE_FROM_CAPTURE_TIP =
  'On (default): screenshots, recorders and screen sharing show a black window for the lock screen and these settings. Off: they can be captured.'
export const HIDE_PROTECTED_FROM_CAPTURE_TIP =
  'On: every Montage Mirage window is hidden from screenshots and screen sharing while a protected area or project is unlocked. Off (default): only the lock screen and these settings are hidden.'
const IDLE_CHOICES =[0, 1, 2, 5, 10, 15, 30, 60]
const ATTEMPT_CHOICES = [0, 1, 2, 3, 5, 8, 10, 15, 20]
const MODE_LABELS: Record<LockMode, string> = { off: 'No lock', pin: 'PIN', password: 'Password' }
const ACTION_LABELS: Record<RetryAction, string> = {
  wait: 'Make me wait longer after each wrong try',
  master: 'Switch the PIN/password off until the master password or recovery key is used',
  wipe: 'Erase data'
}
const SCOPE_LABELS: Record<WipeScope, string> = {
  appData: 'App data only (settings, saved library, thumbnails, project files)',
  appDataAndOutputs: 'App data, rendered videos and converted files',
  everything: 'Everything, including the original photos, GIFs, videos and music'
}
const PRESET_QUESTIONS = [
  'What was the name of your first pet?',
  'What city were you born in?',
  "What was your childhood best friend's name?",
  'What was the make of your first car?',
  'What street did you grow up on?',
  "What is your mother's maiden name?",
  'What was the name of your first school?',
  'What was your first job?'
]
const CUSTOM = '__custom__'
const TAB_TIPS: Record<Tab, string> = {
  overview: 'A summary of how the app is protected, with suggestions',
  access: 'When the password is asked for again, closing the open project when the app locks, and locking the Library or Jobs',
  browser: 'Lock the Browser, sign-ins kept between runs, browsing history, saved passwords and clearing',
  decoy: 'A decoy PIN or password that opens a blank workspace instead of your real work',
  activity: 'Failed sign-ins and other security events, stored encrypted',
  lock: 'Choose a PIN or password for the app lock, and when the app locks itself',
  recovery: 'Recovery key, master password and security questions for when you forget the PIN or password',
  protection: 'What happens after too many wrong PIN or password attempts',
  encryption: "Encrypt the app's own files (settings, saved library, thumbnails, projects) with AES-256"
}
const MODE_TIPS: Record<LockMode, string> = {
  off: 'No PIN or password. Saving this also removes recovery options, retry limits and app-file encryption',
  pin: 'Unlock with a 4 to 8 digit number. Quick, but easier to guess than a password',
  password: 'Unlock with a password of at least 8 characters'
}
const ACTION_TIPS: Record<RetryAction, string> = {
  wait: 'Each further wrong try adds a longer wait before the next is allowed. Nothing is deleted',
  master: 'After the limit only the master password or recovery key unlocks; PIN, password and questions stop working',
  wipe: 'Deletes the chosen data after the limit. Normal deletion, not secure erasure, and it cannot be undone'
}

/**
 * Security settings body (re-auth gate + tabs). Shared by the standalone Security dialog
 * (setup) and Settings → Privacy & security (inline; unmounting re-locks).
 */
export function SecurityPanel({
  state,
  tabs = Object.keys(TAB_LABELS) as Tab[],
  note,
  initialTab
}: Omit<Props, 'onClose'>): React.JSX.Element {
  const [tab, setTab] = useState<Tab>(initialTab && tabs.includes(initialTab) ? initialTab : tabs.includes('overview') && state.mode !== 'off' ? 'overview' : 'lock')
  // Full Security page: re-auth first (no tab bar). Setup omits overview and keeps the inline confirm field.
  const gated = tabs.includes('overview')
  const [open, setOpen] = useState(false)
  // The confirmed PIN/password for settings saves is kept as bytes, never as React state text: the re-auth gate leaves its
  // bytes in `authRef`; the setup layout's inline field is read at the moment of each save.
  const authRef = useRef<Uint8Array | null>(null)
  const inlineRef = useRef<HTMLInputElement>(null)
  /** A fresh copy per call: the IPC layer zeroes whatever array it is given. */
  const getAuth = useCallback((): Uint8Array => {
    if (inlineRef.current) return new TextEncoder().encode(inlineRef.current.value)
    return authRef.current ? authRef.current.slice() : new Uint8Array(0)
  }, [])
  const dropAuth = useCallback((): void => {
    authRef.current?.fill(0)
    authRef.current = null
    if (inlineRef.current) inlineRef.current.value = ''
  }, [])
  useEffect(() => dropAuth, [dropAuth])
  const [message, setMessage] = useState<Message>(null)
  const hasLock = state.mode !== 'off'
  const masterOnly = state.policy.requireMasterForSettings && state.hasMaster
  // Remounting (leave the Settings section, close Preferences, or close+reopen the dialog) resets `open`.
  // While these settings show, main hides the window from screen capture (when the option is on).
  useEffect(() => {
    reportSecuritySurface(true)
    return () => reportSecuritySurface(false)
  }, [])

  /** Runs a settings change and reports the result. */
  const run = async (fn: () => Promise<SecurityResult>, success: string): Promise<SecurityResult> => {
    const res = await fn()
    setMessage(res.ok ? { ok: true, text: success } : { ok: false, text: res.error ?? 'Could not save.' })
    return res
  }

  const ctx: TabProps = { state, auth: getAuth, run, setMessage, setTab, clearAuth: dropAuth }
  const locked = gated && hasLock && !open
  // Existing unlockSettings path (counted attempts / lockout unchanged); keep a copy of the verified secret for later tab
  // saves (the call below zeroes the array it is given).
  const unlockSettings = useCallback(async (secret: Uint8Array) => {
    const keep = secret.slice()
    const res = await window.api.security.unlockSettings(secret)
    if (res.ok) {
      authRef.current?.fill(0)
      authRef.current = keep
      setOpen(true)
    } else keep.fill(0)
    return res
  }, [])

  return (
    <div className="security" data-security-locked={locked ? 'true' : undefined} data-testid="security-panel">
      {note && <p className="muted small">{note}</p>}
      {locked ? (
        <SecurityReauthGate state={state} submit={unlockSettings} />
      ) : (
        <>
          <div className="tabs" data-testid="security-tabs">
            {tabs.map((t) => (
              <button
                key={t}
                className={tab === t ? 'active' : ''}
                title={TAB_TIPS[t]}
                onClick={() => {
                  setTab(t)
                  setMessage(null)
                }}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>

          {gated && hasLock && open && (
            <p className="note" data-security-unlocked="true">
              Security settings unlocked.{' '}
              <button
                className="link"
                onClick={() => {
                  setOpen(false)
                  dropAuth()
                }}
              >
                Lock settings
              </button>
            </p>
          )}
          {!gated && hasLock && (
            <label className="field auth-field">
              <span>{masterOnly ? 'Master password' : `Current ${state.mode === 'pin' ? 'PIN' : 'password'} or master password`}</span>
              <input
                ref={inlineRef}
                type="password"
                autoComplete="off"
                placeholder="Required to change security settings"
                title={
                  masterOnly
                    ? 'Security settings are set to need the master password. It is only used to confirm changes here'
                    : 'Confirms it is you before a change on these tabs is saved'
                }
              />
            </label>
          )}

          {tab === 'browser' ? (
            // Browser privacy settings work without an app lock too (only "starts locked" needs one).
            <BrowserSecurityTab />
          ) : !hasLock && tab !== 'lock' ? (
            <p className="hint">Set a PIN or password on the Lock tab first.</p>
          ) : (
            <>
              {tab === 'overview' && <OverviewTab {...ctx} />}
              {tab === 'access' && <AccessTab {...ctx} />}
              {tab === 'decoy' && <DecoyTab {...ctx} />}
              {tab === 'activity' && <ActivityTab {...ctx} />}
              {tab === 'lock' && <LockTab {...ctx} />}
              {tab === 'recovery' && <RecoveryTab {...ctx} />}
              {tab === 'protection' && <ProtectionTab {...ctx} />}
              {tab === 'encryption' && <EncryptionTab {...ctx} />}
            </>
          )}

          {message && <div className={message.ok ? 'note' : 'lock-error'}>{message.text}</div>}
        </>
      )}
    </div>
  )
}

/** Standalone Security window (setup wizard and any remaining dialog callers). */
export function SecurityDialog({ state, onClose, tabs, note, initialTab }: Props): React.JSX.Element {
  return (
    <Dialog title="Security" size="L" onClose={onClose} actions={<button onClick={onClose}>Done</button>}>
      <SecurityPanel state={state} tabs={tabs} note={note} initialTab={initialTab} />
    </Dialog>
  )
}

export interface TabProps {
  state: SecurityState
  /** A fresh copy of the confirmed PIN/password as raw UTF-8 bytes on every call (the IPC layer zeroes the copy it sends). */
  auth: () => Uint8Array
  run: (fn: () => Promise<SecurityResult>, success: string) => Promise<SecurityResult>
  setMessage: (m: Message) => void
  setTab: (t: Tab) => void
  clearAuth: () => void
}

function LockTab({ state, auth, run, setMessage }: TabProps): React.JSX.Element {
  const [mode, setMode] = useState<LockMode>(state.mode)
  const f = useSecretFields(['secret', 'confirm'])
  const hasLock = state.mode !== 'off'
  const isPin = mode === 'pin'
  // A PIN field drops non-digits as it is typed (at most 8); a password field takes anything.
  const bindField = (name: string): ReturnType<typeof f.bind> => f.bind(name, isPin ? { digits: 8 } : undefined)
  /** On/off options (no PIN needed, refused by main while locked). */
  const setToggle = (
    patch: Partial<
      Pick<SecurityState, 'lockOnMinimize' | 'autoUnlockPin' | 'shuffleKeypad' | 'blockProtectedCopy' | 'hideFromCapture' | 'hideProtectedFromCapture'>
    >
  ): Promise<void> => window.api.security.setOptions({ ...state, ...patch })

  const save = async (): Promise<void> => {
    // Read once as bytes (cleared from the fields); a fresh copy of the PIN/password per call, wiped when done.
    const secret = mode === 'off' ? new Uint8Array(0) : f.takeMatching('secret', 'confirm')
    if (!secret) return setMessage({ ok: false, text: "The two entries don't match." })
    try {
      await run(
        () => window.api.security.setPrimary(auth(), mode, secret),
        mode === 'off'
          ? 'Lock turned off. Recovery options, retry limits and encryption were removed.'
          : `${MODE_LABELS[mode]} saved. Use the Lock button or Ctrl+L to lock.`
      )
    } finally {
      secret.fill(0)
    }
  }

  return (
    <>
      <p className="muted">
        Currently: <strong>{MODE_LABELS[state.mode]}</strong>
      </p>
      <div className="segmented">
        {(Object.keys(MODE_LABELS) as LockMode[]).map((m) => (
          <button
            key={m}
            className={mode === m ? 'active' : ''}
            title={MODE_TIPS[m]}
            onClick={() => {
              setMode(m)
              f.clear()
              setMessage(null)
            }}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>

      {mode === 'off' && hasLock && <p className="hint">The lock cannot be removed while its key still protects encrypted recordings or mixes.</p>}
      <form
        className="security-form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        {mode !== 'off' && (
          <>
            <label className="field">
              <span>New {isPin ? 'PIN' : 'password'}</span>
              <input
                type="password"
                inputMode={isPin ? 'numeric' : undefined}
                placeholder={isPin ? '4-8 digits (6 recommended)' : 'at least 8 characters'}
                title={isPin ? '4 to 8 digits; no repeats like 1111, no runs like 1234. Anything else typed is ignored' : 'At least 8 characters'}
                {...bindField('secret')}
              />
            </label>
            <label className="field">
              <span>Confirm</span>
              <input
                type="password"
                inputMode={isPin ? 'numeric' : undefined}
                title={`Type the new ${isPin ? 'PIN' : 'password'} again to check for typos`}
                {...bindField('confirm')}
              />
            </label>
          </>
        )}
        {(mode !== 'off' || hasLock) && (
          <button
            type="submit"
            className="primary"
            title={
              mode === 'off'
                ? state.encrypted
                  ? 'Removes the lock, recovery options and retry limits, and decrypts your app files'
                  : 'Removes the lock, recovery options and retry limits'
                : 'Saves the new lock. Lock any time with the Lock button or Ctrl+L'
            }
          >
            {mode === 'off'
              ? 'Turn lock off'
              : !hasLock
                ? `Set ${MODE_LABELS[mode]}`
                : mode === state.mode
                  ? `Change ${isPin ? 'PIN' : 'password'}`
                  : `Change to ${MODE_LABELS[mode]}`}
          </button>
        )}
        {mode === 'off' && state.encrypted && (
          <p className="hint">Turning the lock off also decrypts your app files.</p>
        )}
      </form>

      <h3>Auto-lock</h3>
      <Tooltip text={LOCK_ON_MINIMIZE_TIP}>
        <Switch
          label="Lock when the window is minimized"
          checked={state.lockOnMinimize}
          testId="lock-on-minimize"
          onChange={(on) => setToggle({ lockOnMinimize: on })}
        />
      </Tooltip>
      <label className="field">
        <span>Lock after inactivity</span>
        <select
          value={state.idleMinutes}
          title="Locks the app after this many minutes without use. Has no effect until a PIN or password is set"
          onChange={(e) => window.api.security.setOptions({ ...state, idleMinutes: Number(e.target.value) })}
        >
          {IDLE_CHOICES.map((m) => (
            <option key={m} value={m}>
              {m === 0 ? 'Never' : `${m} minute${m === 1 ? '' : 's'}`}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">
        The app also locks when your computer locks or goes to sleep. Auto-lock only works once a PIN or password is set.
      </p>
      <h3>Protected clipboard</h3>
      <Tooltip text={BLOCK_PROTECTED_COPY_TIP}>
        <Switch
          label="Block copying out of protected projects"
          checked={!!state.blockProtectedCopy}
          testId="block-protected-copy"
          onChange={(on) => setToggle({ blockProtectedCopy: on })}
        />
      </Tooltip>
      <h3>Screen capture</h3>
      <Tooltip text={HIDE_FROM_CAPTURE_TIP}>
        <Switch
          label="Hide the lock screen and these settings from screenshots and screen sharing"
          checked={state.hideFromCapture !== false}
          testId="hide-from-capture"
          onChange={(on) => setToggle({ hideFromCapture: on })}
        />
      </Tooltip>
      <Tooltip text={HIDE_PROTECTED_FROM_CAPTURE_TIP}>
        <Switch
          label="Hide Montage Mirage from screen capture while a protected area is unlocked"
          checked={!!state.hideProtectedFromCapture}
          testId="hide-protected-from-capture"
          onChange={(on) => setToggle({ hideProtectedFromCapture: on })}
        />
      </Tooltip>
      {state.mode === 'pin' && (
        <>
          <h3>PIN keypad</h3>
          <Tooltip text={AUTO_UNLOCK_PIN_TIP}>
            <Switch
              label="Unlock automatically when the PIN is complete"
              checked={state.autoUnlockPin !== false}
              testId="auto-unlock-pin"
              onChange={(on) => setToggle({ autoUnlockPin: on })}
            />
          </Tooltip>
          <Tooltip text={SHUFFLE_KEYPAD_TIP}>
            <Switch
              label="Shuffle keypad digits"
              checked={!!state.shuffleKeypad}
              testId="shuffle-keypad"
              onChange={(on) => setToggle({ shuffleKeypad: on })}
            />
          </Tooltip>
        </>
      )}
    </>
  )
}

function RecoveryTab({ state, auth, run, setMessage, clearAuth }: TabProps): React.JSX.Element {
  const [newKey, setNewKey] = useState<string | null>(null)
  const f = useSecretFields(['master', 'masterConfirm'])
  const [choices, setChoices] = useState<string[]>(() =>
    [0, 1, 2].map((i) => {
      const q = state.questions[i] ?? PRESET_QUESTIONS[i]
      return PRESET_QUESTIONS.includes(q) ? q : CUSTOM
    })
  )
  const [custom, setCustom] = useState<string[]>(() =>
    [0, 1, 2].map((i) => (state.questions[i] && !PRESET_QUESTIONS.includes(state.questions[i]) ? state.questions[i] : ''))
  )
  const [answers, setAnswers] = useState(['', '', ''])
  const prompts = choices.map((c, i) => (c === CUSTOM ? custom[i].trim() : c))

  const createKey = async (): Promise<void> => {
    const res = await run(
      () => window.api.security.newRecoveryKey(auth()),
      'New recovery key created. Any older key no longer works.'
    )
    if (res.ok && res.key) setNewKey(res.key)
  }

  const saveMaster = async (): Promise<void> => {
    const master = f.takeMatching('master', 'masterConfirm')
    if (!master) return setMessage({ ok: false, text: "The two entries don't match." })
    try {
      const res = await run(() => window.api.security.setMaster(auth(), master), 'Master password saved.')
      if (res.ok) clearAuth()
    } finally {
      master.fill(0)
    }
  }

  const saveQuestions = async (): Promise<void> => {
    const res = await run(() => window.api.security.setQuestions(auth(), prompts, answers), 'Security questions saved.')
    if (res.ok) setAnswers(['', '', ''])
  }

  return (
    <>
      <h3>Recovery key</h3>
      <p className="muted">
        A one-time code you save somewhere safe (a file, a password manager, or printed). It unlocks the app if you
        forget your PIN or password. {state.hasRecoveryKey ? 'A recovery key is set.' : 'No recovery key yet.'}
      </p>
      {newKey && (
        <div className="recovery-key">
          <code>{newKey}</code>
          <p className="hint">This is the only time the key is shown. Save it now.</p>
          <div className="row">
            <button
              title="Copies the key to the clipboard so you can paste it somewhere safe, such as a password manager"
              onClick={() => void navigator.clipboard.writeText(newKey).then(() => setMessage({ ok: true, text: 'Copied.' }))}>
              Copy
            </button>
            <button
              className="primary"
              title="Saves the key as a text file. Keep it somewhere other than this computer, e.g. a USB stick"
              onClick={async () => {
                const file = await window.api.security.saveRecoveryKey(newKey)
                if (file) setMessage({ ok: true, text: `Saved to ${file}` })
              }}
            >
              Save to file…
            </button>
          </div>
        </div>
      )}
      <div className="row">
        <button
          className="primary"
          title={
            state.hasRecoveryKey
              ? 'Makes a new app recovery key; the old one stops working. It unlocks the app, not protected projects'
              : 'Makes a one-time key that unlocks the app if you forget the PIN or password. Not for protected projects'
          }
          onClick={() => void createKey()}
        >
          {state.hasRecoveryKey ? 'Create new key' : 'Create recovery key'}
        </button>
        {state.hasRecoveryKey && (
          <button
            title="Stops the current app recovery key from working. Any saved copy of it becomes useless"
            onClick={async () => {
              const res = await run(() => window.api.security.removeRecoveryKey(auth()), 'Recovery key removed.')
              if (res.ok) setNewKey(null)
            }}
          >
            Remove
          </button>
        )}
      </div>

      <h3>Master password</h3>
      <p className="muted">
        A long backup password that always unlocks the app, even after a lockout.{' '}
        {state.hasMaster ? 'A master password is set.' : 'No master password yet.'}
      </p>
      <form
        className="security-form"
        onSubmit={(e) => {
          e.preventDefault()
          void saveMaster()
        }}
      >
        <input
          type="password"
          aria-label="New master password"
          title="At least 8 characters. Unlocks the app even after a lockout; choose something long you won't forget"
          placeholder="New master password (at least 8 characters)"
          {...f.bind('master')}
        />
        <input
          type="password"
          aria-label="Confirm master password"
          title="Type the new master password again to check for typos"
          placeholder="Confirm"
          {...f.bind('masterConfirm')}
        />
        <div className="row">
          <button
            type="submit"
            className="primary"
            disabled={!f.len('master')}
            title={!f.len('master') ? 'Type a new master password first' : 'Saves the master password. It unlocks the app even after a lockout'}
          >
            {state.hasMaster ? 'Change master password' : 'Set master password'}
          </button>
          {state.hasMaster && (
            <button
              type="button"
              title="Removes the master password. It will no longer unlock the app or lift a lockout"
              onClick={() => void run(() => window.api.security.setMaster(auth(), null), 'Master password removed.')}
            >
              Remove
            </button>
          )}
        </div>
      </form>

      <h3>Security questions</h3>
      <p className="muted">
        Answer all three to unlock if you forget your PIN or password. Wrong answers count against the retry limit, and
        they can't be used once the app is locked out.{' '}
        {state.questions.length ? 'Questions are set.' : 'No questions yet.'}
      </p>
      <form
        className="security-form"
        onSubmit={(e) => {
          e.preventDefault()
          void saveQuestions()
        }}
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="question">
            <select
              aria-label={`Security question ${i + 1}`}
              title="Pick a question whose answer only you know and won't change, or write your own"
              value={choices[i]}
              onChange={(e) => setChoices((c) => c.map((v, j) => (j === i ? e.target.value : v)))}>
              {PRESET_QUESTIONS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
              <option value={CUSTOM}>Write my own question…</option>
            </select>
            {choices[i] === CUSTOM && (
              <input
                placeholder="Your question"
                aria-label={`Your own question ${i + 1}`}
                title="Write a question only you can answer"
                value={custom[i]}
                onChange={(e) => setCustom((c) => c.map((v, j) => (j === i ? e.target.value : v)))}
              />
            )}
            <input
              placeholder="Answer"
              aria-label={`Answer to question ${i + 1}`}
              title="You'll need to type this answer to unlock with the questions"
              value={answers[i]}
              onChange={(e) => setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
            />
          </div>
        ))}
        <div className="row">
          <button
            type="submit"
            className="primary"
            disabled={answers.some((a) => !a.trim()) || prompts.some((p) => !p)}
            title={
              prompts.some((p) => !p)
                ? 'Write your own question in the empty question box first'
                : answers.some((a) => !a.trim())
                  ? 'Answer all three questions first'
                  : 'Saves the three questions and answers, replacing any saved before'
            }
          >
            Save questions
          </button>
          {state.questions.length > 0 && (
            <button
              type="button"
              title="Removes the security questions so they can no longer unlock the app"
              onClick={() => void run(() => window.api.security.setQuestions(auth(), null, []), 'Security questions removed.')}
            >
              Remove
            </button>
          )}
        </div>
      </form>
    </>
  )
}

function ProtectionTab({ state, auth, run }: TabProps): React.JSX.Element {
  const [policy, setPolicy] = useState<RetryPolicy>(state.policy)
  const [confirm, setConfirm] = useState('')
  const hasBackup = state.hasMaster || state.hasRecoveryKey
  const set = (patch: Partial<RetryPolicy>): void => setPolicy((p) => ({ ...p, ...patch }))
  const needsDelete = policy.maxAttempts > 0 && policy.action === 'wipe' && policy.wipeScope === 'everything'

  return (
    <form
      className="security-form"
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => window.api.security.setPolicy(auth(), policy, confirm), 'Protection settings saved.').then(
          (r) => r.ok && setConfirm('')
        )
      }}
    >
      <label className="field">
        <span>Wrong PIN/password attempts allowed</span>
        <select
          value={policy.maxAttempts}
          title="Wrong tries allowed before the action below happens. With no limit, each wrong try just adds a wait"
          onChange={(e) => set({ maxAttempts: Number(e.target.value) })}>
          {ATTEMPT_CHOICES.map((n) => (
            <option key={n} value={n}>
              {n === 0 ? 'No limit (just slows down)' : `${n} attempts`}
            </option>
          ))}
        </select>
      </label>

      {policy.maxAttempts > 0 && (
        <>
          <h3>When the limit is reached</h3>
          {(Object.keys(ACTION_LABELS) as RetryAction[]).map((a) => (
            <label key={a} className="check">
              <input
                type="radio"
                name="retry-action"
                checked={policy.action === a}
                disabled={a === 'master' && !hasBackup}
                title={a === 'master' && !hasBackup ? 'Set a master password or recovery key first' : ACTION_TIPS[a]}
                onChange={() => set({ action: a })}
              />
              {ACTION_LABELS[a]}
              {a === 'master' && !hasBackup && <span className="hint"> (set a master password or recovery key first)</span>}
            </label>
          ))}

          {policy.action === 'wipe' && (
            <div className="danger-box">
              <label className="field">
                <span>What to erase</span>
                <select
                  value={policy.wipeScope}
                  title="Which data is deleted when the limit is reached. Files are deleted normally, not securely overwritten"
                  onChange={(e) => set({ wipeScope: e.target.value as WipeScope })}>
                  {(Object.keys(SCOPE_LABELS) as WipeScope[]).map((s) => (
                    <option key={s} value={s}>
                      {SCOPE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                After {policy.maxAttempts} wrong attempts the lock, recovery key, master password and questions are
                destroyed and the selected files are permanently deleted (not sent to the Recycle Bin). This cannot be
                undone.
              </p>
              {needsDelete && (
                <label className="field">
                  <span>
                    This deletes your original media files too. Type <strong>DELETE</strong> to confirm.
                  </span>
                  <input
                    value={confirm}
                    title="Type DELETE in capitals to allow erasing your original media files"
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
              )}
            </div>
          )}
        </>
      )}

      <label className="check">
        <input
          type="checkbox"
          checked={policy.requireMasterForSettings}
          disabled={!state.hasMaster}
          title={
            !state.hasMaster
              ? 'Set a master password on the Recovery tab first'
              : 'When on, the PIN or password alone can no longer change security settings; only the master password can'
          }
          onChange={(e) => set({ requireMasterForSettings: e.target.checked })}
        />
        Only allow the master password to change security settings
        {!state.hasMaster && <span className="hint"> (set a master password first)</span>}
      </label>

      <button
        type="submit"
        className="primary"
        disabled={needsDelete && confirm !== 'DELETE'}
        title={
          needsDelete && confirm !== 'DELETE'
            ? 'Type DELETE above to confirm erasing original media first'
            : 'Saves the retry limit and what happens when it is reached'
        }
      >
        Save protection settings
      </button>
    </form>
  )
}

function EncryptionTab({ state, auth, run, setTab }: TabProps): React.JSX.Element {
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const hasBackup = state.hasMaster || state.hasRecoveryKey

  const toggle = async (on: boolean): Promise<void> => {
    setBusy(true)
    await run(
      () => window.api.security.setEncrypted(auth(), on),
      on ? 'Encryption is on. Your app files are now encrypted.' : 'Encryption is off. Your app files are decrypted.'
    )
    setBusy(false)
  }

  return (
    <>
      <p className="muted">
        Encrypts your settings, saved library, thumbnails and project files with AES-256 so they can't be read without
        unlocking the app. Rendered videos stay normal MP4s. Encryption is{' '}
        <strong>{state.encrypted ? 'on' : 'off'}</strong>.
      </p>
      {state.encrypted ? (
        <>
          <p className="hint">
            Saved projects are encrypted too. Use “Save unencrypted copy” in the toolbar to share a project with
            someone else.
          </p>
          <button
            disabled={busy}
            title={busy ? 'Decrypting your app files…' : 'Decrypts your app files back to normal, readable files on this computer'}
            onClick={() => void toggle(false)}
          >
            {busy ? 'Decrypting…' : 'Turn encryption off'}
          </button>
        </>
      ) : (
        <>
          {!hasBackup && (
            <div className="danger-box">
              <p>
                With encryption on, forgetting your PIN or password without a recovery key or master password means
                your app data can never be recovered.
              </p>
              <div className="row">
                <button title="Opens the Recovery tab to add a recovery key or master password" onClick={() => setTab('recovery')}>Set up recovery first</button>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={understood}
                  title="Needed to turn encryption on without a recovery key or master password"
                  onChange={(e) => setUnderstood(e.target.checked)}
                />
                I
                understand, turn it on anyway
              </label>
            </div>
          )}
          <button
            className="primary"
            disabled={busy || (!hasBackup && !understood)}
            title={
              busy
                ? 'Encrypting your app files…'
                : !hasBackup && !understood
                  ? 'Set up recovery first, or tick the box to confirm you understand the risk'
                  : "Encrypts the app's own files. This setting does not encrypt your original media or rendered videos"
            }
            onClick={() => void toggle(true)}
          >
            {busy ? 'Encrypting…' : 'Turn encryption on'}
          </button>
        </>
      )}
    </>
  )
}
