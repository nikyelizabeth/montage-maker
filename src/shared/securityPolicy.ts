/** Pure rules for PINs, passwords, the password-after-lock timer and retry delays (used by the main process and the settings page). */

export const PIN_MIN = 4
export const PIN_MAX = 8
export const PIN_DEFAULT_LENGTH = 6
export const PASSWORD_MIN = 8
export const MASTER_MIN = 8
export const LIMIT_MAX = 20
export const LIMIT_DEFAULT = 5

const COMMON_PINS = [
  '0000', '1111', '2222', '1234', '4321', '1212', '7777', '1004', '2000', '4444', '2222', '6969', '9999', '3333', '5555', '6666',
  '1122', '1313', '8888', '4321', '2001', '1010', '000000', '111111', '123456', '654321', '121212', '112233', '123123', '666666',
  '159753', '777777', '222222', '555555', '102030', '000001', '696969', '987654', '123321', '999999', '12345678', '00000000', '11111111',
  '87654321', '12341234', '11223344', '123456789'
]
const COMMON_PASSWORDS = ['password', 'password1', '12345678', '123456789', 'qwertyui', 'qwerty123', 'iloveyou', '11111111', 'abc12345', 'letmein1', 'montage1']

const allSame = (s: string): boolean => s.split('').every((c) => c === s[0])
/** 1234, 4321, 13579-style steps of one in either direction (also wrapping, as 7890). */
function isRun(s: string): boolean {
  const d = s.split('').map(Number)
  const step = (d[1] - d[0] + 10) % 10
  if (step !== 1 && step !== 9) return false
  return d.every((v, i) => i === 0 || (v - d[i - 1] + 10) % 10 === step)
}

/** A problem with a new PIN, or null when it is acceptable. */
export function pinProblem(pin: string): string | null {
  if (!/^\d+$/.test(pin) || pin.length < PIN_MIN || pin.length > PIN_MAX) return `A PIN is ${PIN_MIN}-${PIN_MAX} digits.`
  if (allSame(pin) || isRun(pin) || COMMON_PINS.includes(pin)) return 'That PIN is too easy to guess. Avoid repeats, simple runs like 1234 and common PINs.'
  return null
}

/** A problem with a new password (an existing shorter one keeps working), or null. */
export function passwordProblem(pw: string, min = PASSWORD_MIN): string | null {
  if (pw.length < min) return `Use at least ${min} characters.`
  if (allSame(pw) || COMMON_PASSWORDS.includes(pw.toLowerCase())) return 'That password is too easy to guess.'
  return null
}

export type PasswordAfter = 'always' | 'never' | number

/** Hours choices on the page; 8 is the default. */
export const PASSWORD_AFTER_HOURS = [1, 4, 8, 24, 72]
export const PASSWORD_AFTER_DEFAULT: PasswordAfter = 8

export function normalizePasswordAfter(v: unknown): PasswordAfter {
  if (v === 'always' || v === 'never') return v
  const n = Number(v)
  return Number.isFinite(n) && n > 0 && n <= 24 * 365 ? n : PASSWORD_AFTER_DEFAULT
}

/**
 * Whether a PIN is refused because the app has been locked too long. `lockedAt` missing, in the future (clock moved
 * back) or not a number counts as "cannot be trusted": the password is required.
 */
export function passwordDue(rule: PasswordAfter, lockedAt: number | null | undefined, now: number): boolean {
  if (rule === 'never') return false
  if (rule === 'always') return true
  if (typeof lockedAt !== 'number' || !Number.isFinite(lockedAt) || lockedAt > now) return true
  return now - lockedAt >= rule * 3_600_000
}

export type CloseMode = 'never' | 'lock' | 'after'
export interface ProjectClose {
  mode: CloseMode
  minutes: number
}
export const PROJECT_CLOSE_DEFAULT: ProjectClose = { mode: 'never', minutes: 60 }

export function normalizeProjectClose(v: unknown): ProjectClose {
  const o = (v ?? {}) as Partial<ProjectClose>
  const mode: CloseMode = o.mode === 'lock' || o.mode === 'after' ? o.mode : 'never'
  const m = Math.floor(Number(o.minutes))
  return { mode, minutes: Number.isFinite(m) && m >= 1 && m <= 10080 ? m : PROJECT_CLOSE_DEFAULT.minutes }
}

/** Whether the open project is closed after an unlock, given how long the app was locked (unknown = close). */
export function closeDue(rule: ProjectClose, lockedAt: number | null | undefined, now: number): boolean {
  if (rule.mode === 'never') return false
  if (rule.mode === 'lock') return true
  if (typeof lockedAt !== 'number' || !Number.isFinite(lockedAt) || lockedAt > now) return true
  return now - lockedAt >= rule.minutes * 60_000
}

export const BASE_DELAY_MS = 30_000
export const MAX_DELAY_MS = 24 * 3_600_000

/** Wait before the next try after `failures` wrong tries once `free` are used up. */
export function retryDelayMs(failures: number, free: number): number {
  if (failures < free) return 0
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.min(20, failures - free))
}
