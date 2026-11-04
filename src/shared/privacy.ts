// Visibility and privacy rules (plan task P10). Pure: no Node imports, usable from the renderer.
import type { Visibility } from './profiles'
// (types only: this file is also bundled into the renderer)

const DAY = 86_400_000

/** The listing rule: should the picker draw this visible profile now? */
export function listedNow(e: { visibility: Visibility; visibleDays?: number; lastUsed: number; usernameHash?: string }, now: number): boolean {
  if (e.visibility === 'always') return true
  // A profile that has no username cannot be reached once it is off the list, so it stays listed (plan decision 5).
  if (!e.usernameHash) return true
  if (e.visibility === 'unlisted') return false
  const days = typeof e.visibleDays === 'number' && Number.isFinite(e.visibleDays) ? e.visibleDays : 7
  return now - e.lastUsed <= days * DAY
}

export interface PrivacyOptions {
  /** A password, never a short PIN, for the app lock. */
  passwordOnly: boolean
  /** The app's own files are encrypted (Security > "Encrypt app files"). */
  encryptAppFiles: boolean
  /** Library and outputs live inside the profile's own folder, not in name-labelled folders. */
  outputsOutOfNames: boolean
  /** No Windows recent-file or jump-list entries (always true in profile mode; kept so the promise is explicit). */
  noWindowsRecents: boolean
  /** Notifications and the tray carry no names or job details. */
  noNamesInNotifications: boolean
}

export const PRIVACY_KEYS = ['passwordOnly', 'encryptAppFiles', 'outputsOutOfNames', 'noWindowsRecents', 'noNamesInNotifications'] as const
export type PrivacyKey = (typeof PRIVACY_KEYS)[number]

export const PRIVACY_LABELS: Record<PrivacyKey, { title: string; note: string }> = {
  passwordOnly: { title: 'Password instead of a PIN', note: 'A short PIN can be guessed offline; a password is much harder to guess.' },
  encryptAppFiles: { title: 'Encrypt the app’s files', note: 'Settings, project list and job history are stored encrypted.' },
  outputsOutOfNames: { title: 'Keep Library and exports out of name-labelled folders', note: 'Nothing on disk carries this profile’s name.' },
  noWindowsRecents: { title: 'No Windows recent files or jump lists', note: 'Windows is not told which projects were opened.' },
  noNamesInNotifications: { title: 'No names in notifications and the tray', note: 'Messages only say “Montage Mirage”.' }
}

export const defaultPrivacy = (): PrivacyOptions => ({ passwordOnly: false, encryptAppFiles: false, outputsOutOfNames: false, noWindowsRecents: false, noNamesInNotifications: false })
export const hiddenPrivacy = (): PrivacyOptions => ({ passwordOnly: true, encryptAppFiles: true, outputsOutOfNames: true, noWindowsRecents: true, noNamesInNotifications: true })

/** What the Profile dialog needs to draw the visibility and privacy page. */
export type ProfilePrivacyInfo =
  | { available: false }
  | {
      available: true
      options: PrivacyFile
      lockMode: 'off' | 'pin' | 'password'
      encrypted: boolean
      visibility: Visibility | null
      visibleDays: number
      hasUsername: boolean
      /** The original data folder (profile 1): can only be hidden from the list. */
      isAdopted: boolean
      listedNow: boolean
    }

/** What is stored on disk for a profile: the options plus whether the profile is hidden (locks every option on). */
export interface PrivacyFile extends PrivacyOptions {
  hidden: boolean
}

export function normalizePrivacy(o: unknown): PrivacyFile {
  const p = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
  const out: PrivacyFile = { ...defaultPrivacy(), hidden: p['hidden'] === true }
  for (const k of PRIVACY_KEYS) out[k] = p[k] === true
  return effectivePrivacy(out)
}

/** A hidden profile has every option on, whatever is stored. */
export function effectivePrivacy(f: PrivacyFile): PrivacyFile {
  return f.hidden ? { ...hiddenPrivacy(), hidden: true } : f
}

/**
 * What the privacy page shows for an option: the stored value, except that "password instead of a PIN" and
 * "encrypt the app's files" are only really on while the security state matches (a hidden profile whose lock
 * was turned off still stores them as on; the page shows what is true).
 */
export function shownOption(f: PrivacyFile, key: PrivacyKey, state: { lockMode: 'off' | 'pin' | 'password'; encrypted: boolean }): boolean {
  if (f[key] !== true) return false
  if (key === 'passwordOnly') return state.lockMode === 'password'
  if (key === 'encryptAppFiles') return state.encrypted
  return true
}

/** The options a hidden profile may never turn off. */
export const lockedOn = (f: PrivacyFile): boolean => f.hidden

export type PrivacyChange = { ok: true; next: PrivacyFile } | { ok: false; error: string }

/**
 * Turning one option on or off. `state` says what is true today: whether a password lock and app-file encryption exist.
 * Hidden profiles cannot turn anything off; "on" for passwordOnly/encryptAppFiles needs the matching security state first.
 */
export function changePrivacy(cur: PrivacyFile, key: PrivacyKey, on: boolean, state: { lockMode: 'off' | 'pin' | 'password'; encrypted: boolean }): PrivacyChange {
  if (!(PRIVACY_KEYS as readonly string[]).includes(key)) return { ok: false, error: 'Unknown option.' }
  if (cur.hidden && !on) return { ok: false, error: 'A hidden profile keeps every privacy option on.' }
  if (on && key === 'passwordOnly' && state.lockMode !== 'password') return { ok: false, error: 'Set a password as the app lock first (Security).' }
  if (on && key === 'encryptAppFiles' && !state.encrypted) return { ok: false, error: 'Turn on “Encrypt app files” first (Security).' }
  return { ok: true, next: { ...cur, [key]: on } }
}

/** Why a security change is refused under the profile's privacy options, or null when allowed. */
export function securityRefusal(f: PrivacyFile, change: { kind: 'lock'; mode: 'off' | 'pin' | 'password' } | { kind: 'encrypt'; on: boolean }): string | null {
  if (change.kind === 'lock' && f.passwordOnly && change.mode !== 'password') return 'This profile’s privacy options require a password (not a PIN, and not no lock).'
  if (change.kind === 'encrypt' && !change.on && f.encryptAppFiles) return 'This profile’s privacy options require encrypted app files. Turn that option off first.'
  return null
}

export interface HiddenCheckInput {
  /** The profile's folder is named by its id (profile 1 and other adopted folders are not). */
  folderIsOwn: boolean
  /** The folder is the default place `<registry root>\<id>`. */
  folderIsDefaultPlace: boolean
  lockMode: 'off' | 'pin' | 'password'
  encrypted: boolean
  /** Library and exports are both inside the profile's own folder (or not set yet). */
  dataInside: boolean
}

/** Can this existing visible profile become hidden? A refusal says what to do. */
export function canBecomeHidden(i: HiddenCheckInput): { ok: true } | { ok: false; reason: string } {
  if (!i.folderIsOwn) return { ok: false, reason: 'This profile uses the original data folder, whose location is well known, so it cannot be truly hidden. You can hide it from the list instead; it is then reached by typing its username.' }
  if (!i.folderIsDefaultPlace) return { ok: false, reason: 'Only profiles stored in the default profiles folder can be hidden (a hidden profile’s place is not stored in the clear).' }
  if (i.lockMode !== 'password') return { ok: false, reason: 'Set a password as the app lock first (a hidden profile needs a password, not a PIN).' }
  if (!i.encrypted) return { ok: false, reason: 'Turn on “Encrypt app files” first.' }
  if (!i.dataInside) return { ok: false, reason: 'The Library or the export folder is outside this profile’s own folder, in a place that may carry its name. Move them into the profile first; nothing is moved automatically.' }
  return { ok: true }
}
