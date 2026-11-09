// Pure rules for the PIN dots and auto-enter on the unlock card (LockScreen PrimaryUnlock).
// The PIN length is not part of the security status (main never tells the renderer how long the PIN is),
// so `knownLength` is undefined today: the dots only count what was typed and nothing is submitted automatically.

/** PINs are 4 to 8 digits. */
export const PIN_MIN = 4
export const PIN_MAX = 8

/** How many dots to draw: the known length, else at least 4 and one per typed digit. */
export function pinDotCount(entered: number, knownLength?: number): number {
  if (knownLength && knownLength >= PIN_MIN && knownLength <= PIN_MAX) return knownLength
  return Math.max(PIN_MIN, Math.min(entered, PIN_MAX))
}

/** Submit by itself only when the length is known and exactly reached (never partial PINs, never guessed lengths). */
export function shouldAutoSubmit(entered: number, knownLength?: number): boolean {
  return !!knownLength && knownLength >= PIN_MIN && knownLength <= PIN_MAX && entered === knownLength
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
