import { useCallback, useRef, useState } from 'react'
import { secretsEqual, takeFieldBytes } from './secretEntry'

/**
 * Uncontrolled password fields for dialogs: the text lives only in the input, never in React state. State holds just what
 * the dialog needs to enable its buttons: each field's length (UTF-16 units, as `string.length` was) and whether one
 * confirm pair matches (compared as bytes). A field is read once with `take`, which also clears it.
 */
export interface SecretFields {
  /** Spread onto a password `<input>` (no `value`/`onChange`). */
  bind: (name: string, opts?: { digits?: number }) => { ref: (el: HTMLInputElement | null) => void; onInput: () => void }
  /** Characters typed in a field (0 when it is not shown). */
  len: (name: string) => number
  /** The confirm pair is equal (true while both are empty). */
  same: boolean
  /** Reads a field once as raw UTF-8 bytes and clears it; the caller wipes the bytes. */
  take: (name: string) => Uint8Array
  /** Reads two fields once and clears both; the first one's bytes when they are equal, else null (nothing is kept). */
  takeMatching: (name: string, confirm: string) => Uint8Array | null
  /** Empties every field. */
  clear: () => void
}

/** `pair` names two fields that must match, e.g. `['next', 'again']`. */
export function useSecretFields(pair?: readonly [string, string]): SecretFields {
  const els = useRef(new Map<string, HTMLInputElement>())
  const refCbs = useRef(new Map<string, (el: HTMLInputElement | null) => void>())
  const [lens, setLens] = useState<Record<string, number>>({})
  const [same, setSame] = useState(true)

  const refresh = useCallback((): void => {
    const next: Record<string, number> = {}
    els.current.forEach((el, k) => (next[k] = el.value.length))
    setLens(next)
    if (!pair) return
    const a = els.current.get(pair[0])
    const b = els.current.get(pair[1])
    if (!a || !b) return setSame(true)
    const ab = new TextEncoder().encode(a.value)
    const bb = new TextEncoder().encode(b.value)
    setSame(secretsEqual(ab, bb))
    ab.fill(0)
    bb.fill(0)
  }, [pair])

  const bind = useCallback(
    (name: string, opts?: { digits?: number }) => {
      let cb = refCbs.current.get(name)
      if (!cb) {
        cb = (el) => {
          if (el) els.current.set(name, el)
          else if (els.current.delete(name)) refresh()
        }
        refCbs.current.set(name, cb)
      }
      if (opts?.digits === undefined) return { ref: cb, onInput: refresh }
      // A PIN field: anything but digits is dropped as it is typed, and at most `digits` are kept.
      const max = opts.digits
      return {
        ref: cb,
        onInput: () => {
          const el = els.current.get(name)
          if (el) {
            const kept = el.value.replace(/\D/g, '').slice(0, max)
            if (kept !== el.value) el.value = kept
          }
          refresh()
        }
      }
    },
    [refresh]
  )

  const take = useCallback(
    (name: string): Uint8Array => {
      const el = els.current.get(name)
      const bytes = el ? takeFieldBytes(el) : new Uint8Array(0)
      refresh()
      return bytes
    },
    [refresh]
  )

  const takeMatching = useCallback(
    (name: string, confirm: string): Uint8Array | null => {
      const a = take(name)
      const b = take(confirm)
      const ok = secretsEqual(a, b)
      b.fill(0)
      if (ok) return a
      a.fill(0)
      return null
    },
    [take]
  )

  const clear = useCallback((): void => {
    els.current.forEach((el) => (el.value = ''))
    refresh()
  }, [refresh])

  return { bind, len: (name) => lens[name] ?? 0, same, take, takeMatching, clear }
}
