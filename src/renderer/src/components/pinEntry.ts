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
