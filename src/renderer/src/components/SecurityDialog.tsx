import { useState } from 'react'
import type { LockMode, SecurityState } from '../../../shared/types'

interface Props {
  state: SecurityState
  onClose: () => void
}

const IDLE_CHOICES = [0, 1, 2, 5, 10, 15, 30, 60]
const MODE_LABELS: Record<LockMode, string> = { off: 'No lock', pin: '4-digit PIN', password: 'Password' }

export function SecurityDialog({ state, onClose }: Props): React.JSX.Element {
  const [mode, setMode] = useState<LockMode>(state.mode)
  const [current, setCurrent] = useState('')
  const [secret, setSecret] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const hasLock = state.mode !== 'off'
  const isPin = mode === 'pin'
  const pinInput = (v: string): string => v.replace(/\D/g, '').slice(0, 4)

  const save = async (): Promise<void> => {
    if (mode !== 'off') {
      if (isPin && !/^\d{4}$/.test(secret)) return setMessage({ ok: false, text: 'PIN must be exactly 4 digits.' })
      if (!isPin && secret.length < 4) return setMessage({ ok: false, text: 'Password must be at least 4 characters.' })
      if (secret !== confirm) return setMessage({ ok: false, text: "The two entries don't match." })
    }
    const res = await window.api.security.setSecret(current, mode, secret)
    if (!res.ok) return setMessage({ ok: false, text: res.error ?? 'Could not save.' })
    setCurrent('')
    setSecret('')
    setConfirm('')
    setMessage({
      ok: true,
      text: mode === 'off' ? 'Lock turned off.' : `${MODE_LABELS[mode]} saved. Use the Lock button or Ctrl+L to lock.`
    })
  }

  const showSave = mode !== 'off' || hasLock

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal security" onClick={(e) => e.stopPropagation()}>
        <h2>App lock</h2>
        <p className="muted">
          Currently: <strong>{MODE_LABELS[state.mode]}</strong>
        </p>

        <h3>Lock type</h3>
        <div className="segmented">
          {(Object.keys(MODE_LABELS) as LockMode[]).map((m) => (
            <button
              key={m}
              className={mode === m ? 'active' : ''}
              onClick={() => {
                setMode(m)
                setSecret('')
                setConfirm('')
                setMessage(null)
              }}
            >
              {MODE_LABELS[m]}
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
          {hasLock && (
            <label className="field">
              <span>Current {state.mode === 'pin' ? 'PIN' : 'password'}</span>
              <input
                type="password"
                inputMode={state.mode === 'pin' ? 'numeric' : undefined}
                value={current}
                onChange={(e) => setCurrent(state.mode === 'pin' ? pinInput(e.target.value) : e.target.value)}
              />
            </label>
          )}
          {mode !== 'off' && (
            <>
              <label className="field">
                <span>New {isPin ? 'PIN' : 'password'}</span>
                <input
                  type="password"
                  inputMode={isPin ? 'numeric' : undefined}
                  placeholder={isPin ? '4 digits' : 'at least 4 characters'}
                  value={secret}
                  onChange={(e) => setSecret(isPin ? pinInput(e.target.value) : e.target.value)}
                />
              </label>
              <label className="field">
                <span>Confirm</span>
                <input
                  type="password"
                  inputMode={isPin ? 'numeric' : undefined}
                  value={confirm}
                  onChange={(e) => setConfirm(isPin ? pinInput(e.target.value) : e.target.value)}
                />
              </label>
            </>
          )}
          {showSave && (
            <button type="submit" className="primary">
              {mode === 'off'
                ? 'Turn lock off'
                : mode === state.mode
                  ? `Change ${isPin ? 'PIN' : 'password'}`
                  : hasLock
                    ? `Switch to ${MODE_LABELS[mode]}`
                    : `Set ${MODE_LABELS[mode]}`}
            </button>
          )}
        </form>
        {message && <div className={message.ok ? 'note' : 'lock-error'}>{message.text}</div>}

        <h3>Auto-lock</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={state.lockOnMinimize}
            onChange={(e) => window.api.security.setOptions({ ...state, lockOnMinimize: e.target.checked })}
          />
          Lock when the window is minimized
        </label>
        <label className="field">
          <span>Lock after inactivity</span>
          <select
            value={state.idleMinutes}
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
          The app also locks when your computer locks or goes to sleep. Auto-lock only works once a PIN or password is
          set. Forgot it? Close the app and delete <code>%APPDATA%\montage-maker\security.json</code>.
        </p>

        <div className="modal-actions">
          <button onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  )
}
