import type { SecurityState, UnlockMethod } from './types'

/**
 * The person using this installation. Today there is one; the user-profiles design moves this object
 * into a visible slot of `profiles.bin` unchanged. It is kept in its own plain file (`profile.json`),
 * not in the settings, because the home page shows the name before unlock, while the settings may be
 * encrypted. It holds no secret: never a PIN, password, key or anything typed into a password field.
 */
export interface Profile {
  /** null until the user has chosen one (installs from before 1.3.0 are asked once). */
  displayName: string | null
  /** Skip the home page at start when there is no app lock. */
  autoOpen: boolean
}

export const DISPLAY_NAME_MAX = 40
/** Shown on the home page while an upgraded install's name hasn't been chosen yet. */
export const FALLBACK_NAME = 'Me'

export const emptyProfile = (): Profile => ({ displayName: null, autoOpen: false })

/** Control, zero-width and text-direction characters (built from escapes so no tool turns them into raw characters). */
const INVISIBLE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2066-\\u2069\\ufeff]', 'g')

/** Spaces trimmed and runs of white space made single; control characters removed. */
const tidy = (v: string): string => v.replace(/\s+/g, ' ').replace(INVISIBLE, '').replace(/ {2,}/g, ' ').trim()

/** Why a typed name can't be used (null: it can). */
export function displayNameProblem(v: string): string | null {
  const t = tidy(v)
  if (!t) return 'Type a name.'
  if ([...t].length > DISPLAY_NAME_MAX) return `Use at most ${DISPLAY_NAME_MAX} characters.`
  return null
}

/** The name as stored, or null when it isn't usable. */
export function cleanDisplayName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  return displayNameProblem(v) ? null : tidy(v)
}

/** The saved profile, checked; anything else dropped. */
export function normalizeProfile(raw: unknown): Profile {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Profile, unknown>>
  return { displayName: cleanDisplayName(p.displayName), autoOpen: p.autoOpen === true }
}

/** Up to two letters for the avatar: first letters of the first and last words. */
export function initials(name: string): string {
  const words = tidy(name).split(' ').filter(Boolean)
  if (!words.length) return '?'
  const first = [...words[0]][0] ?? ''
  const last = words.length > 1 ? ([...words[words.length - 1]][0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** A stable colour (hue 0–359) for the avatar, from the name. */
export function avatarHue(name: string): number {
  let h = 0
  for (const ch of tidy(name).toLowerCase()) h = (h * 31 + ch.codePointAt(0)!) >>> 0
  return h % 360
}

/**
 * What the app shows first once the profile (and, without a lock, the settings) are known:
 * - 'home': the home page with the user tile;
 * - 'name': ask the name first (an upgraded install without a lock), then the home page;
 * - 'app': straight in (open automatically, or a new install whose setup asks the name).
 * - 'unlock': with an app lock the unlock screen comes first. It already shows the profile tiles
 *   (and Guest), so a separate home page would be a second, identical picker; an upgraded install is
 *   asked its name after unlocking.
 */
export type StartRoute = 'home' | 'name' | 'app' | 'unlock'

export function startRoute(o: { hasLock: boolean; hasName: boolean; autoOpen: boolean; setupWillAsk: boolean }): StartRoute {
  if (o.hasLock) return 'unlock'
  if (!o.hasName) return o.setupWillAsk ? 'app' : 'name'
  return o.autoOpen ? 'app' : 'home'
}

/** Clicking the user's tile: the unlock screen with an app lock, otherwise the app itself. */
export const tileAction = (hasLock: boolean): 'unlock' | 'open' => (hasLock ? 'unlock' : 'open')

/**
 * Whether to ask "What should we call you?" now: no name yet, unlocked, and the setup (which asks
 * the name on its first page) isn't open or about to open by itself.
 */
export function needsNamePrompt(o: { hasName: boolean; unlocked: boolean; setupOpen: boolean; setupWillOpen: boolean }): boolean {
  return !o.hasName && o.unlocked && !o.setupOpen && !o.setupWillOpen
}

/** The ways to sign in, as offered on the unlock screen. PIN and password are the primary method. */
export type SignInMethod = 'pin' | 'password' | 'master' | 'recovery' | 'questions'

export const SIGN_IN_LABELS: Record<SignInMethod, string> = {
  pin: 'PIN',
  password: 'Password',
  master: 'Master password',
  recovery: 'Recovery key',
  questions: 'Security questions'
}

export const SIGN_IN_TIPS: Record<SignInMethod, string> = {
  pin: 'Your app PIN',
  password: 'Your app password',
  master: 'Your master password. It works even after a lockout and switches a disabled PIN back on',
  recovery: 'The app recovery key you saved (not a protected-folder or project key). Afterwards you choose a new PIN or password',
  questions: 'Answer your security questions. Wrong answers count against the retry limit. Afterwards you choose a new PIN or password'
}

/** The vault method each sign-in method uses. */
export const unlockMethodOf = (m: SignInMethod): UnlockMethod => (m === 'pin' || m === 'password' ? 'primary' : m)

/**
 * The sign-in methods this vault offers, primary first. Only configured methods are listed. After a
 * lockout only the master password and recovery key work (questions count as primary attempts).
 * D10 (decoy access, limited PIN attempts) filters this list further.
 */
export function signInMethods(
  s: Pick<SecurityState, 'mode' | 'hasMaster' | 'hasRecoveryKey' | 'questions' | 'lockedOut'> & { passwordRequired?: boolean }
): SignInMethod[] {
  const out: SignInMethod[] = []
  // A PIN is not offered while the "password after" rule is due.
  if (!s.lockedOut && s.mode === 'pin' && !s.passwordRequired) out.push('pin')
  if (!s.lockedOut && s.mode === 'password') out.push('password')
  if (s.hasMaster) out.push('master')
  if (s.hasRecoveryKey) out.push('recovery')
  if (!s.lockedOut && s.questions.length > 0) out.push('questions')
  return out
}
