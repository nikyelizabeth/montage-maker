import { useCallback, useEffect, useRef, useState } from 'react'
import type { LockMode, RetryPolicy, SecurityState, UnlockMethod, UnlockResult } from '../../../shared/types'

interface Props {
  state: SecurityState
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

type BackupMethod = Exclude<UnlockMethod, 'primary'>
const BACKUP_LABELS: Record<BackupMethod, string> = {
  recovery: 'Recovery key',
  questions: 'Security questions',
  master: 'Master password'
}

const BACKUP_TIPS: Record<BackupMethod, string> = {
  recovery: 'Unlock with the app recovery key you saved (not a protected-folder or project key)',
  questions: 'Unlock by answering your security questions. Wrong answers count against the retry limit',
  master: 'Unlock with your master password. It works even after a lockout'
}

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

/** Counts down a "try again in" delay. */
function useCountdown(): [number, (s: number) => void] {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => window.clearTimeout(t)
  }, [left])
  return [left, setLeft]
}

export function LockScreen({ state }: Props): React.JSX.Element {
  if (state.needsNewSecret) return <ResetScreen state={state} />
  return <UnlockScreen state={state} />
}

function UnlockScreen({ state }: Props): React.JSX.Element {
  const [forgot, setForgot] = useState(state.lockedOut)
  useEffect(() => {
    if (state.lockedOut) setForgot(true)
  }, [state.lockedOut])

  const methods = (['recovery', 'questions', 'master'] as BackupMethod[]).filter((m) =>
    m === 'recovery' ? state.hasRecoveryKey : m === 'master' ? state.hasMaster : !state.lockedOut && state.questions.length > 0
  )

  return (
    <div className="lock-screen">
      <div className="lock-box">
        <div className="lock-icon">🔒</div>
        <div className="brand">Montage Maker</div>
        {state.lockedOut && (
          <div className="lock-banner">
            Too many wrong attempts. Unlock with your master password or recovery key.
          </div>
        )}
        {forgot ? (
          <ForgotPanel methods={methods} questions={state.questions} />
        ) : (
          <PrimaryUnlock state={state} />
        )}
        {!state.lockedOut && (
          <button
            className="link"
            title={forgot ? 'Go back to entering your PIN or password' : 'Unlock with a recovery key, master password or security questions instead'}
            onClick={() => setForgot((f) => !f)}
          >
            {forgot ? `Back to ${state.mode === 'pin' ? 'PIN' : 'password'}` : `Forgot ${state.mode === 'pin' ? 'PIN' : 'password'}?`}
          </button>
        )}
      </div>
    </div>
  )
}

function PrimaryUnlock({ state }: Props): React.JSX.Element {
  const mode = state.mode
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [retryIn, setRetryIn] = useCountdown()
  const [shake, setShake] = useState(false)
  const busy = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = useCallback(
    async (secret: string) => {
      if (busy.current || retryIn > 0 || !secret) return
      busy.current = true
      const res = await window.api.security.unlock('primary', secret)
      busy.current = false
      if (res.ok || res.lockedOut) return
      setValue('')
      setShake(true)
      window.setTimeout(() => setShake(false), 400)
      if (res.retryIn) setRetryIn(res.retryIn)
      setError(res.error ?? (res.retryIn ? 'Too many attempts.' : `Wrong ${mode === 'pin' ? 'PIN' : 'password'}.`))
      inputRef.current?.focus()
    },
    [mode, retryIn, setRetryIn]
  )

  const pressDigit = useCallback(
    (key: string) => {
      if (retryIn > 0) return
      if (key === '⌫') {
        setValue((v) => v.slice(0, -1))
        return
      }
      if (!/^\d$/.test(key)) return
      setError(null)
      setValue((v) => (v.length >= 4 ? v : v + key))
    },
    [retryIn]
  )

  useEffect(() => {
    if (mode === 'pin' && value.length === 4) void submit(value)
  }, [mode, value, submit])

  useEffect(() => {
    if (mode !== 'pin') return
    const onKey = (e: KeyboardEvent): void => {
      if (/^\d$/.test(e.key)) pressDigit(e.key)
      else if (e.key === 'Backspace') pressDigit('⌫')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, pressDigit])

  const left = state.attemptsLeft
  const warning =
    left !== null && left <= 3
      ? `${left} ${left === 1 ? 'try' : 'tries'} left, then ${consequence(state.policy)}.`
      : null

  return (
    <div className={`primary-unlock ${shake ? 'shake' : ''}`}>
      <p className="muted">{mode === 'pin' ? 'Enter your PIN' : 'Enter your password'}</p>
      {mode === 'pin' ? (
        <>
          <div className="pin-dots">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < value.length ? 'filled' : ''} />
            ))}
          </div>
          <div className="keypad">
            {KEYS.map((k, i) =>
              k ? (
                <button
                  key={i}
                  disabled={retryIn > 0}
                  aria-label={k === '⌫' ? 'Delete last digit' : undefined}
                  title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : k === '⌫' ? 'Delete the last digit (Backspace)' : undefined}
                  onClick={() => pressDigit(k)}
                >
                  {k}
                </button>
              ) : (
                <span key={i} />
              )
            )}
          </div>
        </>
      ) : (
        <form
          className="password-row"
          onSubmit={(e) => {
            e.preventDefault()
            void submit(value)
          }}
        >
          <input
            ref={inputRef}
            type="password"
            autoFocus
            value={value}
            disabled={retryIn > 0}
            placeholder="Password"
            title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : 'Your app password. Press Enter to unlock'}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
          />
          <button
            type="submit"
            className="primary"
            disabled={retryIn > 0 || !value}
            title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : !value ? 'Type your password first' : undefined}
          >
            Unlock
          </button>
        </form>
      )}
      <div className="lock-error">{retryIn > 0 ? `${error ?? ''} Try again in ${retryIn}s.` : (error ?? '')}</div>
      {warning && <div className={`lock-warning ${state.policy.action === 'wipe' ? 'danger' : ''}`}>{warning}</div>}
    </div>
  )
}

function ForgotPanel({ methods, questions }: { methods: BackupMethod[]; questions: string[] }): React.JSX.Element {
  const [tab, setTab] = useState<BackupMethod | null>(methods[0] ?? null)
  useEffect(() => {
    if (!tab || !methods.includes(tab)) setTab(methods[0] ?? null)
  }, [methods, tab])

  if (!tab) {
    return (
      <p className="muted forgot-empty">
        No recovery options were set up. Montage Maker can't be unlocked without the PIN or password.
      </p>
    )
  }
  return (
    <div className="forgot">
      {methods.length > 1 && (
        <div className="segmented">
          {methods.map((m) => (
            <button key={m} className={tab === m ? 'active' : ''} title={BACKUP_TIPS[m]} onClick={() => setTab(m)}>
              {BACKUP_LABELS[m]}
            </button>
          ))}
        </div>
      )}
      {tab === 'recovery' && <RecoveryForm />}
      {tab === 'master' && <MasterForm />}
      {tab === 'questions' && <QuestionsForm prompts={questions} />}
    </div>
  )
}

/** Shared submit/error/countdown handling for the backup forms. */
function useBackupUnlock(method: BackupMethod, wrong: string) {
  const [error, setError] = useState<string | null>(null)
  const [retryIn, setRetryIn] = useCountdown()
  const [busy, setBusy] = useState(false)
  const submit = async (secret: string | string[]): Promise<void> => {
    if (busy || retryIn > 0) return
    setBusy(true)
    const res: UnlockResult = await window.api.security.unlock(method, secret)
    setBusy(false)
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
      <p className="muted">Paste the key you saved, or load the recovery key file.</p>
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
        <button
          type="submit"
          className="primary"
          disabled={disabled || !key.trim()}
          title={disabled ? 'Checking, or waiting before the next try' : !key.trim() ? 'Paste or load the recovery key first' : undefined}
        >
          Unlock
        </button>
      </div>
      <div className="lock-error">{message}</div>
    </form>
  )
}

function MasterForm(): React.JSX.Element {
  const [value, setValue] = useState('')
  const { submit, message, disabled, clear } = useBackupUnlock('master', 'Wrong master password.')
  return (
    <form
      className="password-row"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(value)
      }}
    >
      <input
        type="password"
        autoFocus
        placeholder="Master password"
        aria-label="Master password"
        title="The master password from Security > Recovery. It also lifts a lockout"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          clear()
        }}
      />
      <button
        type="submit"
        className="primary"
        disabled={disabled || !value}
        title={disabled ? 'Checking, or waiting before the next try' : !value ? 'Type your master password first' : undefined}
      >
        Unlock
      </button>
      <div className="lock-error full">{message}</div>
    </form>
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
      <button
        type="submit"
        className="primary"
        disabled={disabled || answers.some((a) => !a.trim())}
        title={disabled ? 'Checking, or waiting before the next try' : answers.some((a) => !a.trim()) ? 'Answer every question first' : undefined}
      >
        Unlock
      </button>
      <div className="lock-error">{message}</div>
    </form>
  )
}

/** After a backup unlock, the user must choose a new PIN or password before using the app. */
function ResetScreen({ state }: Props): React.JSX.Element {
  const [mode, setMode] = useState<Exclude<LockMode, 'off'>>(state.mode === 'password' ? 'password' : 'pin')
  const [secret, setSecret] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const isPin = mode === 'pin'
  const clean = (v: string): string => (isPin ? v.replace(/\D/g, '').slice(0, 4) : v)

  const save = async (): Promise<void> => {
    if (secret !== confirm) return setError("The two entries don't match.")
    const res = await window.api.security.setPrimary('', mode, secret)
    if (!res.ok) setError(res.error ?? 'Could not save.')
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
              title={m === 'pin' ? 'Unlock with a 4-digit number from now on' : 'Unlock with a password of at least 4 characters from now on'}
              onClick={() => {
                setMode(m)
                setSecret('')
                setConfirm('')
                setError(null)
              }}
            >
              {m === 'pin' ? '4-digit PIN' : 'Password'}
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
            placeholder={isPin ? 'New PIN (4 digits)' : 'New password (at least 4 characters)'}
            aria-label={isPin ? 'New PIN' : 'New password'}
            value={secret}
            onChange={(e) => setSecret(clean(e.target.value))}
          />
          <input
            type="password"
            inputMode={isPin ? 'numeric' : undefined}
            placeholder="Confirm"
            aria-label={isPin ? 'Confirm new PIN' : 'Confirm new password'}
            title={`Type the new ${isPin ? 'PIN' : 'password'} again to check for typos`}
            value={confirm}
            onChange={(e) => setConfirm(clean(e.target.value))}
          />
          <button
            type="submit"
            className="primary"
            disabled={!secret || !confirm}
            title={!secret || !confirm ? 'Fill in both boxes first' : 'Saves the new lock and opens the app'}
          >
            Save and continue
          </button>
          <div className="lock-error">{error ?? ''}</div>
        </form>
      </div>
    </div>
  )
}
