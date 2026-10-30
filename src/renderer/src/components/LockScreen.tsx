import { useCallback, useEffect, useRef, useState } from 'react'

interface Props {
  mode: 'pin' | 'password'
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

export function LockScreen({ mode }: Props): React.JSX.Element {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [retryIn, setRetryIn] = useState(0)
  const [shake, setShake] = useState(false)
  const busy = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (retryIn <= 0) return
    const t = window.setTimeout(() => setRetryIn((n) => n - 1), 1000)
    return () => window.clearTimeout(t)
  }, [retryIn])

  const submit = useCallback(
    async (secret: string) => {
      if (busy.current || retryIn > 0 || !secret) return
      busy.current = true
      const res = await window.api.security.unlock(secret)
      busy.current = false
      if (res.ok) return
      setValue('')
      setShake(true)
      window.setTimeout(() => setShake(false), 400)
      if (res.retryIn) {
        setRetryIn(res.retryIn)
        setError('Too many attempts.')
      } else {
        const what = mode === 'pin' ? 'PIN' : 'password'
        setError(`Wrong ${what}.${res.attemptsLeft != null && res.attemptsLeft <= 2 ? ` ${res.attemptsLeft} tries left before a timeout.` : ''}`)
      }
      inputRef.current?.focus()
    },
    [mode, retryIn]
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

  return (
    <div className="lock-screen">
      <div className={`lock-box ${shake ? 'shake' : ''}`}>
        <div className="lock-icon">🔒</div>
        <div className="brand">Montage Maker</div>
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
                  <button key={i} disabled={retryIn > 0} onClick={() => pressDigit(k)}>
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
              onChange={(e) => {
                setValue(e.target.value)
                setError(null)
              }}
            />
            <button type="submit" className="primary" disabled={retryIn > 0 || !value}>
              Unlock
            </button>
          </form>
        )}

        <div className="lock-error">{retryIn > 0 ? `${error ?? ''} Try again in ${retryIn}s.` : (error ?? '')}</div>
      </div>
    </div>
  )
}
