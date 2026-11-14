/**
 * Secrets (PIN, password, recovery key) as bytes. A JS string cannot be wiped; a Uint8Array can be `.fill(0)`ed
 * as soon as the KDF/unwrap is done. NFKC + UTF-8 is applied exactly once, here, so every layer derives the same key.
 * Honest limit: the DOM value a user typed into an input is still a string until it is read once; this shortens
 * the lifetime of string copies, it does not remove them (docs: planning/design/NO-PLAINTEXT-ON-DISK.md section 4).
 */

/** A secret on its way to a KDF: raw bytes (preferred, wiped by the caller/callee) or legacy text. */
export type SecretInput = string | Uint8Array

/** NFKC-normalised UTF-8 bytes of a text secret. Always a fresh array the caller owns and may wipe. */
export function secretFromText(s: string): Uint8Array {
  return new TextEncoder().encode(s.normalize('NFKC'))
}

/**
 * Raw UTF-8 bytes of what was typed, NOT normalised: what the renderer sends over IPC. Main applies `nfkcBytes` before a
 * KDF, so a pre-D10 (scrypt, un-normalised) vault can still be checked against exactly what the user typed.
 */
export function secretFromRaw(s: string): Uint8Array {
  return new TextEncoder().encode(s)
}

/**
 * The NFKC form of UTF-8 bytes. ASCII (every PIN, most passwords) is already NFKC, so the same array comes back and no
 * string is made. Otherwise a new array is returned and the caller wipes both.
 */
export function nfkcBytes(b: Uint8Array): Uint8Array {
  let ascii = true
  for (let i = 0; i < b.length; i++) {
    if (b[i] >= 0x80) {
      ascii = false
      break
    }
  }
  if (ascii) return b
  return secretFromText(new TextDecoder().decode(b))
}

/** Bytes for a PIN keypad entry: digits '0'..'9' as ASCII, no intermediate string. Non-digit codes are rejected. */
export function secretFromDigits(digits: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(digits.length)
  for (let i = 0; i < digits.length; i++) {
    const d = digits[i]
    if (!Number.isInteger(d) || d < 0 || d > 9) {
      out.fill(0)
      throw new Error('PIN digits must be 0-9.')
    }
    out[i] = 0x30 + d
  }
  return out
}

/** Bytes to hand to a KDF. Text is normalised into a new array; bytes are used as given (the caller already normalised). */
export function secretBytesOf(s: SecretInput): Uint8Array {
  return typeof s === 'string' ? secretFromText(s) : s
}

/** Overwrites a secret in place. Strings are immutable and ignored. Safe on null/undefined. */
export function wipeSecret(s: SecretInput | null | undefined): void {
  if (s && typeof s !== 'string') s.fill(0)
}

/** Runs `fn` with a secret's bytes and wipes any array this call created (never the caller's own array). */
export async function withSecretBytes<T>(s: SecretInput, fn: (bytes: Uint8Array) => Promise<T> | T): Promise<T> {
  const bytes = secretBytesOf(s)
  const own = typeof s === 'string'
  try {
    return await fn(bytes)
  } finally {
    if (own) bytes.fill(0)
  }
}

/** Length in UTF-16 code units, equal to `string.length` of the same text, counted on UTF-8 bytes without making a string. */
export function secretLength(s: SecretInput): number {
  if (typeof s === 'string') return s.length
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const b = s[i]
    if ((b & 0xc0) === 0x80) continue // continuation byte
    n += b >= 0xf0 ? 2 : 1 // a 4-byte sequence is a surrogate pair
  }
  return n
}

/** Longest secret accepted over IPC, in bytes or UTF-16 units. A bound against a flooding renderer, far above any real password. */
export const MAX_SECRET_LENGTH = 4096

/** Validates a secret argument received over IPC (text or bytes). */
export function secretArg(v: unknown): SecretInput {
  if (typeof v === 'string' || v instanceof Uint8Array) {
    if (v.length <= MAX_SECRET_LENGTH) return v
  }
  throw new Error('Invalid secret.')
}

/** Like `secretArg` but null passes through (settings that remove a secret). */
export function secretArgOrNull(v: unknown): SecretInput | null {
  return v === null || v === undefined ? null : secretArg(v)
}

/** Runs `fn`, then zeroes every byte-array secret given, whether `fn` succeeded or threw. Text is ignored. */
export async function wipingSecrets<T>(secrets: ReadonlyArray<unknown>, fn: () => Promise<T> | T): Promise<T> {
  try {
    return await fn()
  } finally {
    for (const s of secrets) if (s instanceof Uint8Array) s.fill(0)
  }
}

/** Constant-time-ish equality for two secrets' bytes (lengths are not secret here). */
export function secretsEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]
  return d === 0
}
