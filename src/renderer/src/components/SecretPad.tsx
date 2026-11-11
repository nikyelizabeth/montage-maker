import { useCallback, useEffect, useRef, useState } from 'react'
import type { LockMode } from '../../../shared/types'
import { Button } from '../ui'
import { PIN_MAX, PIN_MIN, cleanPin, pinDotCount, pinProgressText, shouldAutoSubmit } from './pinEntry'

/** PINs are 4-8 digits. The security status does not expose the PIN length, so the dots only count
 * what has been typed and auto-enter stays off (see pinEntry.ts); no secret-derived data is added for it. */
const PIN_LENGTH: number | undefined = undefined
const KEY_DELETE = '⌫'
const KEY_ENTER = '✓'
const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', KEY_DELETE, '0', KEY_ENTER]
/** Phone-style letters under the digits (decorative; the aria-label names the digit). */
const KEY_LETTERS: Record<string, string> = { '1': '', '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL', '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ', '0': '' }

/** Counts down a "try again in" delay. */
export function useCountdown(): [number, (s: number) => void] {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => window.clearTimeout(t)
  }, [left])
  return [left, setLeft]
}

/** What an unlock call answers; the attempt counting itself is always in the main process. */
export interface SecretReply {
  ok: boolean
  error?: string
  retryIn?: number
  lockedOut?: boolean
}

/**
 * The standard unlock entry, shared by the lock screen and every in-app lock (the Browser): PIN profiles get dots that fill
 * per digit and the classic keypad (1-9, delete, 0, enter; no separate Unlock button), password profiles a password field
 * and an Unlock button. The keypad edits the same field the form submits, so there is one verification call per try.
 */
export function SecretPad({
  mode,
  submit,
  idBase = 'login-secret',
  unlockLabel = 'Unlock',
  children
}: {
  mode: LockMode
  /** One call per try (a wrong PIN is one failed attempt in the app's own counter). */
  submit: (secret: string) => Promise<SecretReply>
  /** Element id of the field (unique per screen). */
  idBase?: string
  unlockLabel?: string
  /** Shown under the message line (for example the tries-left warning). */
  children?: React.ReactNode
}): React.JSX.Element {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [retryIn, setRetryIn] = useCountdown()
  const [shake, setShake] = useState(false)
  const busy = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // The hidden PIN input is always focused (autoFocus, refocused after each key), so :focus-within would draw the ring
  // around the dots all the time. Show it only when focus was reached with Tab; a pointer press hides it again.
  const [kbdFocus, setKbdFocus] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Tab') setKbdFocus(true)
    }
    const onPointer = (): void => setKbdFocus(false)
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  const send = useCallback(
    async (secret: string) => {
      if (busy.current || retryIn > 0 || !secret) return
      busy.current = true
      const res = await submit(secret)
      busy.current = false
      if (res.ok || res.lockedOut) return
      setValue('')
      setShake(true)
      window.setTimeout(() => setShake(false), 400)
      if (res.retryIn) setRetryIn(res.retryIn)
      setError(res.error ?? (res.retryIn ? 'Too many attempts.' : `Wrong ${mode === 'pin' ? 'PIN' : 'password'}.`))
      inputRef.current?.focus()
    },
    [mode, retryIn, setRetryIn, submit]
  )

  const trySubmit = (): void => {
    if (!value) setError(`Type your ${mode === 'pin' ? 'PIN' : 'password'} first.`)
    else if (mode === 'pin' && value.length < PIN_MIN) setError('A PIN has 4 to 8 digits.')
    else void send(value)
  }
  // Auto-enter only when the PIN length is known (it is not exposed today, see pinEntry.ts); a wrong
  // auto-submitted PIN goes through the same single unlock call as Enter, so it is one failed attempt.
  useEffect(() => {
    if (mode === 'pin' && retryIn <= 0 && shouldAutoSubmit(value.length, PIN_LENGTH)) void send(value)
  }, [mode, value, retryIn, send])
  // The keypad edits the same field the form submits: there is no second verification path.
  const pressKey = (k: string): void => {
    if (retryIn > 0) return
    if (k === KEY_DELETE) setValue((v) => v.slice(0, -1))
    else if (k === KEY_ENTER) {
      trySubmit()
      return
    } else setValue((v) => (v.length >= PIN_MAX ? v : v + k))
    setError(null)
    inputRef.current?.focus()
  }
  const isPin = mode === 'pin'
  const dots = pinDotCount(value.length, PIN_LENGTH)
  const progressId = idBase === 'login-secret' ? 'login-pin-progress' : `${idBase}-progress`
  const message = (
    <div className={`lock-error ${isPin ? 'pin-message' : ''}`} role="alert">
      {retryIn > 0 ? `${error ?? ''} Try again in ${retryIn}s.` : (error ?? '')}
    </div>
  )

  return (
    <div className={`primary-unlock ${shake ? 'shake' : ''}`}>
      <form
        className={`login-form ${isPin ? 'pin-entry' : ''}`}
        data-kbd-focus={isPin && kbdFocus ? 'true' : undefined}
        onSubmit={(e) => {
          e.preventDefault()
          trySubmit()
        }}
      >
        <label className="login-label" htmlFor={idBase} title={isPin ? 'Your PIN (4 to 8 digits). Type it or use the keypad' : 'Your app password. Press Enter to unlock'}>
          {isPin ? 'Enter your PIN' : 'Password'}
        </label>
        <input
          id={idBase}
          ref={inputRef}
          className={isPin ? 'sr-only' : undefined}
          type="password"
          autoFocus
          autoComplete="off"
          inputMode={isPin ? 'numeric' : undefined}
          value={value}
          disabled={retryIn > 0}
          placeholder={isPin ? 'Enter your PIN' : 'Enter your password'}
          aria-label={isPin ? 'PIN' : 'Password'}
          aria-describedby={isPin ? progressId : undefined}
          title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : undefined}
          onChange={(e) => {
            setValue(isPin ? cleanPin(e.target.value) : e.target.value)
            setError(null)
          }}
        />
        {isPin && (
          <>
            <div className="pin-dots" aria-hidden="true" data-count={value.length} onClick={() => inputRef.current?.focus()}>
              {Array.from({ length: dots }, (_, i) => (
                <span key={i} className={i < value.length ? 'filled' : ''} />
              ))}
            </div>
            <span id={progressId} className="sr-only" aria-live="polite">
              {pinProgressText(value.length, PIN_LENGTH)}
            </span>
          </>
        )}
        {!isPin && (
          <Button type="submit" kind="primary" className="login-unlock" disabled={retryIn > 0} title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : undefined}>
            {unlockLabel}
          </Button>
        )}
      </form>
      {/* PIN pads: the message sits between the dots and the keypad, where the eye is (UIREVIEW login keypad); its line is
          reserved in CSS so the keypad does not jump. Password forms keep it under the Unlock button. */}
      {isPin && message}
      {isPin && (
        <div className="keypad" role="group" aria-label="PIN keypad">
          {PIN_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              data-key={k === KEY_DELETE ? 'delete' : k === KEY_ENTER ? 'enter' : k}
              className={k === KEY_ENTER ? 'keypad-enter' : k === KEY_DELETE ? 'keypad-delete' : undefined}
              disabled={retryIn > 0}
              aria-label={k === KEY_DELETE ? 'Delete last digit' : k === KEY_ENTER ? 'Unlock' : `Digit ${k}`}
              title={retryIn > 0 ? `Wait ${retryIn}s before trying again` : k === KEY_DELETE ? 'Delete the last digit (Backspace)' : k === KEY_ENTER ? 'Unlock with this PIN (Enter)' : undefined}
              onClick={() => pressKey(k)}
            >
              {k}
              {KEY_LETTERS[k] !== undefined && (
                <span className="keypad-letters" aria-hidden="true">
                  {KEY_LETTERS[k] || ' '}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {!isPin && message}
      {children}
    </div>
  )
}
