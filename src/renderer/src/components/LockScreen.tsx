import { useCallback, useEffect, useRef, useState } from 'react'
import type { LockMode, RetryPolicy, SecurityState, UnlockMethod, UnlockResult } from '../../../shared/types'
import { SIGN_IN_LABELS, SIGN_IN_TIPS, signInMethods, type SignInMethod } from '../../../shared/profile'
import type { ChooserTile } from '../../../shared/loginChooser'
import { LoginTiles } from './LoginTiles'
import { ProfileAvatar } from './ProfileAvatar'
import { pickerAlreadyShown } from '../store/lockSession'
import { BRAND_NAME } from '../../../shared/brand'
import { Button } from '../ui'
import { BrandLockup } from './BrandMark'
import { Icon } from './icons'
import { LoginFooter, LoginWatermark } from './LoginParts'
import { PadSecurityContext, SecretPad, useCountdown } from './SecretPad'
import { useSecretFields } from './useSecretFields'

/** Count + last time only — never PIN digits or guesses (owner UX-shuffled-pinpad-and-failed-unlock-alert). */
export type FailedUnlockAlertInfo = { count: number; lastAt: number }

/** Dismissible post-unlock copy; decoy sessions must never receive an alert to format. */
export function formatFailedUnlockAlert(alert: FailedUnlockAlertInfo): string {
  const n = alert.count
  const when = new Date(alert.lastAt).toLocaleString()
  return `${n} failed unlock attempt${n === 1 ? '' : 's'} while you were away — last at ${when}`
}

/** In-app toast after a real unlock when failed attempts were recorded while locked. */
export function FailedUnlockNotice({
  alert,
  onViewLog,
  onDismiss
}: {
  alert: FailedUnlockAlertInfo
  onViewLog: () => void
  onDismiss: () => void
}): React.JSX.Element {
  return (
    <div className="toast" data-notice="failed-attempts" data-testid="failed-unlock-notice" style={{ cursor: 'default' }} role="status">
      {formatFailedUnlockAlert(alert)}{' '}
      <button className="link" type="button" onClick={onViewLog}>
        View security log
      </button>{' '}
      <button className="link" type="button" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  )
}

interface Props {
  state: SecurityState
}

interface ScreenProps extends Props {
  /** The signed-in user's display name. */
  name: string
  /** "Switch user / home": back to the home page (still locked). */
  onHome: () => void
}

type BackupMethod = Exclude<UnlockMethod, 'primary'>

const WIPE_WORDS = {
  appData: 'your app data (settings, library and projects) will be erased',
  appDataAndOutputs: 'your app data, rendered videos and converted files will be erased',
  everything: 'your app data, rendered videos, converted files and original media files will be erased'
} as const

function consequence(policy: RetryPolicy): string {
  if (policy.action === 'wipe') return WIPE_WORDS[policy.wipeScope]
  if (policy.action === 'master') return 'the app locks until you use your master password or recovery key'
  return 'you have to wait before trying again'
}

export function LockScreen({ state, name, onHome }: ScreenProps): React.JSX.Element {
  if (state.needsNewSecret) return <ResetScreen state={state} />
  return <UnlockScreen state={state} name={name} onHome={onHome} />
}

/** The unlock screen for the signed-in user: their primary method, or another one they choose. */
function UnlockScreen({ state, name, onHome }: ScreenProps): React.JSX.Element {
  const methods = signInMethods(state)
  const [method, setMethod] = useState<SignInMethod | null>(methods[0] ?? null)
  const [choosing, setChoosing] = useState(false)
  const key = methods.join(',')
  const [tiles, setTiles] = useState<{ self: string | null; list: ChooserTile[] }>({ self: null, list: [] })
  // The picker (Nicole / Guest ...) was the screen before this one in a profile process, so no second chooser row here;
  // after an in-session lock there was no picker, so the row is shown. Until the list has loaded the first-unlock case shows no row (no flicker).
  const [tilesLoaded, setTilesLoaded] = useState(false)
  const afterPicker = pickerAlreadyShown()
  // Owner 2026-11-10: the keypad is hidden until a profile is clicked. The first unlock always follows a click on a profile
  // (picker tile or Home tile), so it opens on the keypad; an in-session lock opens on the profile tiles and the keypad
  // appears after the own tile is chosen.
  const [chosen, setChosen] = useState(afterPicker)
  const pickerWasShown = afterPicker && tilesLoaded && tiles.self !== null
  // The card title uses the same name as the selected tile (the registry name), not the settings name.
  const selfId = tiles.self ?? 'me'
  const selfTile = tiles.list.find((t) => t.id === selfId)
  const title = selfTile?.displayName ?? name
  useEffect(() => {
    let live = true
    // The own tile alone is the fallback when the list cannot be read.
    try {
      void window.api.profiles
        .chooser()
        .then((r) => {
          if (!live) return
          setTiles({ self: r.self, list: r.tiles })
          setTilesLoaded(true)
        })
        .catch(() => live && setTilesLoaded(true))
    } catch {
      setTilesLoaded(true) /* no list available */
    }
    return () => {
      live = false
    }
  }, [])
  const [guestOn, setGuestOn] = useState(false)
  useEffect(() => {
    let live = true
    try {
      void window.api.profiles
        .accountInfo()
        .then((i) => live && setGuestOn(i.guestEnabled))
        .catch(() => {})
    } catch {
      /* no account info available: no Guest tile */
    }
    return () => {
      live = false
    }
  }, [])
  const guestStart = async (): Promise<string | null> => {
    const r = await window.api.profiles.guestFromLock()
    return r.ok ? null : r.error
  }
  const switchTo = async (): Promise<string | null> => {
    const r = await window.api.profiles.switchFromLock()
    return r.ok ? null : r.error
  }
  // A lockout (or a method removed elsewhere) leaves only the methods that still work.
  useEffect(() => {
    if (!method || !methods.includes(method)) setMethod(methods[0] ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, method])

  if (!chosen) {
    // In-session lock: profile tiles only (+ Guest); no keypad until the own tile is clicked.
    return (
      <div className="lock-screen login-screen login-stage-tiles" data-login-stage="tiles">
        <LoginWatermark />
        <div className="login-top">
          <div className="login-brand" role="img" aria-label="Montage Mirage">
            <BrandLockup size={72} variant="stacked" />
          </div>
          <p className="login-choose">Choose a profile</p>
          <LoginTiles
            self={{ id: tiles.self ?? 'me', displayName: name, avatar: selfTile?.avatar, protected: state.mode !== 'off' }}
            tiles={tiles.list}
            onSwitch={switchTo}
            onGuest={guestOn ? guestStart : undefined}
            onSelectSelf={() => setChosen(true)}
          />
        </div>
        <LoginFooter />
      </div>
    )
  }

  return (
    <div className="lock-screen login-screen login-stage-pad" data-login-stage="pad">
      <LoginWatermark />
      <div className="login-top">
        <div className="login-brand login-brand-compact" role="img" aria-label="Montage Mirage">
          <BrandLockup size={32} variant="inline" />
        </div>
      </div>
      <div className="lock-box login-card login-bare" data-unlock-method={choosing ? 'choose' : (method ?? 'none')}>
        <div className="login-card-head login-who">
          <ProfileAvatar name={title} size="large" gradient avatar={selfTile?.avatar} />
          <span className="login-card-title">
            <span aria-hidden="true" className="login-lock-icon">
              <Icon name="lock" size={16} />
            </span>{' '}
            <span className="sr-only">Unlock </span>
            {title}
          </span>
          <span className="login-card-kind">{state.mode === 'off' ? 'Open profile' : 'Protected profile'}</span>
        </div>
        {/* Reserves the keypad's height (styles.css .login-pad-body): the picker's hand-over page draws the same empty box, so the
            avatar and name do not move when the keypad replaces "Opening…" (FIX-seamless-handoff-review). */}
        <div className="login-pad-body">
        {state.passwordRequired && !state.lockedOut && (
          <div className="lock-banner" data-notice="password-required">
            It has been a while since you last signed in with your password, so please enter it now. Your PIN works again afterwards.
          </div>
        )}
        {state.lockedOut && (
          <div className="lock-banner">
            Too many wrong attempts. Unlock with your master password or recovery key.
          </div>
        )}
        {choosing ? (
          <MethodChooser
            methods={methods}
            current={method}
            onPick={(m) => {
              setMethod(m)
              setChoosing(false)
            }}
          />
        ) : !method ? (
          <p className="muted forgot-empty">
            No recovery options were set up. {BRAND_NAME} can't be unlocked without the PIN or password.
          </p>
        ) : method === 'pin' || method === 'password' ? (
          <PrimaryUnlock state={state} />
        ) : method === 'master' ? (
          <MasterForm />
        ) : method === 'recovery' ? (
          <RecoveryForm />
        ) : (
          <QuestionsForm prompts={state.questions} />
        )}
        <div className="lock-links login-actions">
          {choosing ? (
            <Button className="login-pill" title="Go back without changing how you sign in" onClick={() => setChoosing(false)}>
              Back
            </Button>
          ) : (
            methods.length > 1 && (
              <Button
                className="login-pill"
                data-action="other-way"
                title="Use your PIN, password, master password, recovery key or security questions instead (only the ones you set up)"
                onClick={() => setChoosing(true)}
              >
                Sign in a different way
              </Button>
            )
          )}
          {(pickerWasShown || !afterPicker) && (
            <Button
              className="login-pill"
              data-action="other-profile"
              title={afterPicker ? 'Close this profile and show the profile tiles' : 'Back to the profile tiles'}
              onClick={() => (afterPicker ? void switchTo() : setChosen(false))}
            >
              {/* "Other profiles" (back to the tiles) vs "Switch user / Home" (leave to the home page): different outcomes,
                  different words (UIREVIEW login keypad, DESIGN-DECISIONS 2026-11-10). */}
              Other profiles
            </Button>
          )}
          <Button className="login-pill" data-action="home" title="Back to the home page. The app stays locked." onClick={onHome}>
            Switch user / Home
          </Button>
        </div>
        </div>
      </div>
      <LoginFooter />
    </div>
  )
}

function MethodChooser({ methods, current, onPick }: { methods: SignInMethod[]; current: SignInMethod | null; onPick: (m: SignInMethod) => void }): React.JSX.Element {
  return (
    <>
      <p className="muted lock-ask">Choose how to sign in</p>
      <ul className="signin-methods" aria-label="Ways to sign in">
        {methods.map((m, i) => (
          <li key={m}>
            <button autoFocus={i === 0} data-method={m} aria-current={m === current ? 'true' : undefined} onClick={() => onPick(m)}>
              <span>{SIGN_IN_LABELS[m]}</span>
              <span className="small">{SIGN_IN_TIPS[m]}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function PrimaryUnlock({ state }: Props): React.JSX.Element {
  const left = state.attemptsLeft
  const warning =
    left !== null && left <= 2 && left < (state.policy.maxAttempts || 99)
      ? `${left} ${left === 1 ? 'try' : 'tries'} left, then ${consequence(state.policy)}.`
      : null
  const submit = useCallback((secret: Uint8Array) => window.api.security.unlock('primary', secret), [])
  // The PIN pad / password entry is shared with the in-app locks (SecretPad.tsx); the status (PIN length, auto-unlock
  // setting) reaches it through PadSecurityContext.
  return (
    <PadSecurityContext.Provider value={state}>
      <SecretPad mode={state.mode} submit={submit}>
        {warning && <div className={`lock-warning ${state.policy.action === 'wipe' ? 'danger' : ''}`}>{warning}</div>}
      </SecretPad>
    </PadSecurityContext.Provider>
  )
}

/** Shared submit/error/countdown handling for the backup forms (the attempt counting itself is in main's security.ts). */
function useBackupUnlock(method: BackupMethod, wrong: string) {
  const [error, setError] = useState<string | null>(null)
  const [retryIn, setRetryIn] = useCountdown()
  const [busy, setBusy] = useState(false)
  // Text only for the recovery key and the security answers; the master password goes as bytes (wiped here after the call).
  const submit = async (secret: string | string[] | Uint8Array): Promise<void> => {
    if (busy || retryIn > 0) return
    setBusy(true)
    let res: UnlockResult
    try {
      res = await window.api.security.unlock(method, secret)
    } finally {
      if (secret instanceof Uint8Array) secret.fill(0)
      setBusy(false)
    }
    if (res.ok) return
    if (res.retryIn) setRetryIn(res.retryIn)
    setError(res.error ?? (res.retryIn ? 'Too many attempts.' : wrong))
  }
  const message = retryIn > 0 ? `${error ?? ''} Try again in ${retryIn}s.` : (error ?? '')
  return { submit, message, disabled: busy || retryIn > 0, clear: () => setError(null) }
}

function RecoveryForm(): React.JSX.Element {
  const [key, setKey] = useState('')
  const { submit, message, disabled, clear } = useBackupUnlock('recovery', "That recovery key doesn't match.")
  return (
    <form
      className="security-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(key)
      }}
    >
      <p className="muted lock-ask">Enter your recovery key: paste the key you saved, or load the recovery key file. It also turns a switched-off PIN back on.</p>
      <input
        autoFocus
        className="mono"
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
        aria-label="App recovery key"
        title="The app recovery key from Security > Recovery. Protected-folder and project keys don't work here"
        value={key}
        onChange={(e) => {
          setKey(e.target.value)
          clear()
        }}
      />
      <div className="row">
        <button
          type="button"
          title="Choose the saved recovery key file; the app tries it straight away"
          onClick={async () => {
            const loaded = await window.api.security.loadRecoveryKeyFile()
            if (loaded) {
              setKey(loaded)
              void submit(loaded)
            }
          }}
        >
          Load key file…
        </button>
        <Button
          type="submit"
          kind="primary"
          disabled={disabled || !key.trim()}
          title={disabled ? 'Checking, or waiting before the next try' : !key.trim() ? 'Paste or load the recovery key first' : undefined}
        >
          Unlock
        </Button>
      </div>
      <div className="lock-error" role="alert">{message}</div>
    </form>
  )
}

function MasterForm(): React.JSX.Element {
  const f = useSecretFields()
  const field = f.bind('master')
  const has = f.len('master') > 0
  const { submit, message, disabled, clear } = useBackupUnlock('master', 'Wrong master password.')
  return (
    <div>
    <p className="muted lock-ask">Enter your master password</p>
    <p className="hint">It also turns a switched-off PIN back on.</p>
    <form
      className="password-row"
      onSubmit={(e) => {
        e.preventDefault()
        if (has) void submit(f.take('master'))
      }}
    >
      <input
        type="password"
        autoFocus
        placeholder="Master password"
        aria-label="Master password"
        title="The master password from Security > Recovery. It also lifts a lockout"
        ref={field.ref}
        onInput={() => {
          field.onInput()
          clear()
        }}
      />
      <Button
        type="submit"
        kind="primary"
        disabled={disabled || !has}
        title={disabled ? 'Checking, or waiting before the next try' : !has ? 'Type your master password first' : undefined}
      >
        Unlock
      </Button>
      <div className="lock-error full" role="alert">{message}</div>
    </form>
    </div>
  )
}

function QuestionsForm({ prompts }: { prompts: string[] }): React.JSX.Element {
  const [answers, setAnswers] = useState<string[]>(() => prompts.map(() => ''))
  const { submit, message, disabled, clear } = useBackupUnlock(
    'questions',
    "Those answers don't match. Wrong answers count as failed attempts."
  )
  return (
    <form
      className="security-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(answers)
      }}
    >
      <p className="muted lock-ask">Answer your security questions. It also turns a switched-off PIN back on.</p>
      {prompts.map((p, i) => (
        <label key={i} className="field">
          <span>{p}</span>
          <input
            autoFocus={i === 0}
            title="Not case-sensitive. A wrong set of answers counts as a failed attempt"
            value={answers[i] ?? ''}
            onChange={(e) => {
              setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))
              clear()
            }}
          />
        </label>
      ))}
      <p className="hint">Answers aren't case-sensitive. Wrong answers count against your retry limit.</p>
      <Button
        type="submit"
        kind="primary"
        disabled={disabled || answers.some((a) => !a.trim())}
        title={disabled ? 'Checking, or waiting before the next try' : answers.some((a) => !a.trim()) ? 'Answer every question first' : undefined}
      >
        Unlock
      </Button>
      <div className="lock-error" role="alert">{message}</div>
    </form>
  )
}

/** After a backup unlock, the user must choose a new PIN or password before using the app. */
function ResetScreen({ state }: Props): React.JSX.Element {
  const [mode, setMode] = useState<Exclude<LockMode, 'off'>>(state.mode === 'password' ? 'password' : 'pin')
  const f = useSecretFields(['secret', 'confirm'])
  const [error, setError] = useState<string | null>(null)
  const isPin = mode === 'pin'
  const bindField = (name: string): ReturnType<typeof f.bind> => f.bind(name, isPin ? { digits: 8 } : undefined)
  const filled = f.len('secret') > 0 && f.len('confirm') > 0

  const save = async (): Promise<void> => {
    const secret = f.takeMatching('secret', 'confirm')
    if (!secret) return setError("The two entries don't match.")
    try {
      const res = await window.api.security.setPrimary('', mode, secret)
      if (!res.ok) setError(res.error ?? 'Could not save.')
    } finally {
      secret.fill(0)
    }
  }

  return (
    <div className="lock-screen">
      <div className="lock-box">
        <div className="lock-icon">🔑</div>
        <div className="brand">Choose a new {isPin ? 'PIN' : 'password'}</div>
        <p className="muted">You unlocked with a backup method. Set a new PIN or password to continue.</p>
        <div className="segmented">
          {(['pin', 'password'] as const).map((m) => (
            <button
              key={m}
              className={mode === m ? 'active' : ''}
              title={m === 'pin' ? 'Unlock with a 4 to 8 digit number from now on' : 'Unlock with a password of at least 8 characters from now on'}
              onClick={() => {
                setMode(m)
                f.clear()
                setError(null)
              }}
            >
              {m === 'pin' ? 'PIN' : 'Password'}
            </button>
          ))}
        </div>
        <form
          className="security-form"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <input
            type="password"
            autoFocus
            inputMode={isPin ? 'numeric' : undefined}
            placeholder={isPin ? 'New PIN (4-8 digits)' : 'New password (at least 8 characters)'}
            aria-label={isPin ? 'New PIN' : 'New password'}
            {...bindField('secret')}
          />
          <input
            type="password"
            inputMode={isPin ? 'numeric' : undefined}
            placeholder="Confirm"
            aria-label={isPin ? 'Confirm new PIN' : 'Confirm new password'}
            title={`Type the new ${isPin ? 'PIN' : 'password'} again to check for typos`}
            {...bindField('confirm')}
          />
          <button
            type="submit"
            className="primary"
            disabled={!filled}
            title={!filled ?'Fill in both boxes first' : 'Saves the new lock and opens the app'}
          >
            Save and continue
          </button>
          <div className="lock-error" role="alert">{error ?? ''}</div>
        </form>
      </div>
    </div>
  )
}
