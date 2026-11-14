/**
 * Typed secrets kept as bytes in the renderer (docs/SECURITY.md: a string cannot be wiped, bytes can). The PIN keypad
 * builds its entry here digit by digit with no string; a password field is read once into bytes on submit and cleared
 * at the same moment. Bytes are raw UTF-8, never NFKC: the main process normalises, so a vault made before D10 still
 * matches exactly what was typed.
 */

/** Longest PIN the pad takes (mirrors pinEntry PIN_MAX, kept local so this file has no imports). */
const DEFAULT_MAX = 8

/** A PIN being typed: ASCII digit bytes in a fixed buffer. `take()` hands out a copy the caller (or the IPC layer) wipes. */
export class DigitEntry {
  private readonly buf: Uint8Array
  private n = 0

  constructor(max = DEFAULT_MAX) {
    this.buf = new Uint8Array(max)
  }

  get length(): number {
    return this.n
  }

  /** Adds one digit ('0'..'9' as a character or a number 0..9). Returns false when it is not a digit or the entry is full. */
  push(d: string | number): boolean {
    if (this.n >= this.buf.length) return false
    let code: number
    if (typeof d === 'number') {
      if (!Number.isInteger(d) || d < 0 || d > 9) return false
      code = 0x30 + d
    } else {
      if (d.length !== 1) return false
      code = d.charCodeAt(0)
      if (code < 0x30 || code > 0x39) return false
    }
    this.buf[this.n++] = code
    return true
  }

  /** Removes the last digit and zeroes its byte. */
  pop(): void {
    if (this.n > 0) this.buf[--this.n] = 0
  }

  /** Zeroes everything. */
  clear(): void {
    this.buf.fill(0)
    this.n = 0
  }

  /** A copy of the digits typed so far; the entry itself is left as it is. */
  take(): Uint8Array {
    return this.buf.slice(0, this.n)
  }
}

/** Reads a password field once into bytes and clears the field, so the text does not stay in the DOM. */
export function takeFieldBytes(field: { value: string }): Uint8Array {
  const bytes = new TextEncoder().encode(field.value)
  field.value = ''
  return bytes
}

/** True when both byte strings are equal. The caller still owns (and wipes) both. */
export function secretsEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

/** Bytes to text, only for the few callers whose channel still takes text (the Browser lock); wipes the bytes. */
export function textFromSecret(bytes: Uint8Array): string {
  const s = new TextDecoder().decode(bytes)
  bytes.fill(0)
  return s
}
