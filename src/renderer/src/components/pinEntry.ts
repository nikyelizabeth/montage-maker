// Pure rules for the PIN dots and auto-enter on the unlock pads (lock screen and Browser, SecretPad.tsx).
// `knownLength` is SecurityState.pinLength: the number of digits main stored for the PIN (never the PIN). It is undefined for
// older locks until their next successful PIN unlock, and while a decoy PIN of another length exists: then the dots only count
// what was typed and nothing is submitted automatically (✓ / Enter only).

/** PINs are 4 to 8 digits. */
export const PIN_MIN = 4
export const PIN_MAX = 8

/** How many dots to draw: the known length, else at least 4 and one per typed digit. */
export function pinDotCount(entered: number, knownLength?: number): number {
  if (knownLength && knownLength >= PIN_MIN && knownLength <= PIN_MAX) return knownLength
  return Math.max(PIN_MIN, Math.min(entered, PIN_MAX))
}

/** Submit by itself only when the setting is on and the length is known and exactly reached (never partial PINs, never
 * guessed lengths). `enabled` is the "Unlock automatically when the PIN is complete" setting (missing = on). */
export function shouldAutoSubmit(entered: number, knownLength?: number, enabled = true): boolean {
  return enabled && !!knownLength && knownLength >= PIN_MIN && knownLength <= PIN_MAX && entered === knownLength
}

/** Text for the screen-reader live region next to the dots. */
export function pinProgressText(entered: number, knownLength?: number): string {
  const n = Math.min(entered, PIN_MAX)
  if (knownLength && knownLength >= PIN_MIN && knownLength <= PIN_MAX) return `${n} of ${knownLength} digits entered`
  return `${n} of ${PIN_MIN} to ${PIN_MAX} digits entered`
}

/** Keeps only digits, at most 8. */
export function cleanPin(v: string): string {
  return v.replace(/\D/g, '').slice(0, PIN_MAX)
}

/** Fixed phone layout: 1–9, then 0. Delete and enter stay outside this list. */
export const FIXED_DIGIT_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const

/**
 * Fisher–Yates shuffle using crypto-quality randomness (Web Crypto or Node crypto).
 * `randomInt(maxExclusive)` must return an integer in [0, maxExclusive).
 */
export function shuffleOrder<T>(items: readonly T[], randomInt: (maxExclusive: number) => number): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const tmp = a[i]!
    a[i] = a[j]!
    a[j] = tmp
  }
  return a
}

/** Crypto-random int in [0, maxExclusive) via Web Crypto (available in Electron and Node test). */
export function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0
  const buf = new Uint32Array(1)
  globalThis.crypto.getRandomValues(buf)
  return buf[0]! % maxExclusive
}

/** Digit order for one keypad show: fixed when shuffle is off, crypto-shuffled when on. */
export function digitOrderForPad(shuffle: boolean, randomInt: (maxExclusive: number) => number = cryptoRandomInt): string[] {
  if (!shuffle) return [...FIXED_DIGIT_ORDER]
  return shuffleOrder(FIXED_DIGIT_ORDER, randomInt)
}

/**
 * Full 12-key layout: shuffled (or fixed) digits with ⌫ and ✓ fixed in the bottom row corners.
 * Layout: d0 d1 d2 / d3 d4 d5 / d6 d7 d8 / ⌫ d9 ✓
 */
export function keypadKeys(digitOrder: readonly string[], deleteKey: string, enterKey: string): string[] {
  const d = digitOrder.length === 10 ? digitOrder : FIXED_DIGIT_ORDER
  return [d[0]!, d[1]!, d[2]!, d[3]!, d[4]!, d[5]!, d[6]!, d[7]!, d[8]!, deleteKey, d[9]!, enterKey]
}
