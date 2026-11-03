// Profile registry types and rules (no Node imports: usable from the renderer too).
// Design: docs/spec/2026-11-02-profiles-registry-crypto-design.md

export const VISIBLE_SLOTS = 16
export const HIDDEN_SLOTS = 256
export const DISPLAY_NAME_MAX = 40
export const USERNAME_MIN = 3
export const USERNAME_MAX = 32
export const HIDDEN_PASSWORD_MIN = 8
export const LOCATION_MAX = 400
export const AVATAR_MAX_BYTES = 24 * 1024
export const AVATAR_MAX_SIDE = 128

/** 'unlisted' = never drawn in the picker, reached by typing its username (profile 1's "hide from the list"). */
export type Visibility = 'always' | 'for-a-while' | 'unlisted'
export const normalizeVisibility = (v: unknown): Visibility => (v === 'for-a-while' || v === 'unlisted' ? v : 'always')

/** A profile listed in the clear in the registry. */
export interface VisibleEntry {
  /** Random 16 hex: the data folder name and the id used on command lines. */
  id: string
  displayName: string
  /** Base64 of a small PNG or JPEG (see checkAvatar), or absent. */
  avatar?: string
  /** Absolute path of the profile's data folder. */
  location: string
  isAdmin: boolean
  visibility: Visibility
  /** Days a 'for-a-while' profile stays listed after last use. */
  visibleDays?: number
  /** Epoch ms. */
  lastUsed: number
  /** SHA-256 over file salt and normalized username (base64); lets creation reject duplicates. */
  usernameHash?: string
}

/** A profile stored encrypted in hidden slots. Never an admin, never has an avatar. */
export interface HiddenEntry {
  id: string
  displayName: string
  location: string
  username: string
  lastUsed: number
}

export type NewVisible = Pick<VisibleEntry, 'displayName' | 'location'> &
  Partial<Pick<VisibleEntry, 'id' | 'avatar' | 'isAdmin' | 'visibility' | 'visibleDays' | 'lastUsed'>> & { username?: string }

export type RegistryErrorCode = 'invalid' | 'full' | 'duplicate' | 'not-found' | 'corrupt' | 'busy' | 'unsupported'

export class RegistryError extends Error {
  code: RegistryErrorCode
  constructor(code: RegistryErrorCode, message: string) {
    super(message)
    this.name = 'RegistryError'
    this.code = code
  }
}

/** Control characters, DEL, C1 controls and the Unicode line/paragraph separators. */
function hasControl(s: string): boolean {
  for (const c of s) {
    const n = c.codePointAt(0) ?? 0
    if (n <= 0x1f || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029) return true
  }
  return false
}

/** Display name rules: NFKC, trimmed, 1-40 characters, no control characters. Returns the cleaned name or null. */
export function cleanDisplayName(s: unknown): string | null {
  if (typeof s !== 'string') return null
  const t = s.normalize('NFKC').trim()
  if (t.length < 1 || t.length > DISPLAY_NAME_MAX || hasControl(t)) return null
  return t
}

/** Username rules: NFKC, then trim, then lowercase; 3-32 characters, no control characters. Case-insensitive by construction. */
export function normalizeUsername(s: unknown): string | null {
  if (typeof s !== 'string') return null
  const t = s.normalize('NFKC').trim().toLowerCase()
  if (t.length < USERNAME_MIN || t.length > USERNAME_MAX || hasControl(t)) return null
  return t
}

export const isHiddenPasswordOk = (p: unknown): p is string => typeof p === 'string' && p.length >= HIDDEN_PASSWORD_MIN

export const isProfileId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{16}$/.test(s)

export function cleanLocation(s: unknown): string | null {
  if (typeof s !== 'string') return null
  const t = s.trim()
  if (!t || t.length > LOCATION_MAX || hasControl(t)) return null
  // Absolute: drive letter or UNC (Windows) or a leading slash (other systems, tests).
  if (!/^([A-Za-z]:[\\/]|\\\\|\/)/.test(t)) return null
  return t
}

/** Image header check for an avatar: PNG or JPEG, at most 24 KB and 128x128. Returns an error text or null when fine. */
export function checkAvatar(bytes: Uint8Array): string | null {
  if (bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES) return 'The picture is too large (24 KB at most).'
  const dim = imageSize(bytes)
  if (!dim) return 'The picture must be a PNG or JPEG.'
  if (dim.w < 1 || dim.h < 1 || dim.w > AVATAR_MAX_SIDE || dim.h > AVATAR_MAX_SIDE) return 'The picture must be 128 by 128 pixels or smaller.'
  return null
}

function imageSize(b: Uint8Array): { w: number; h: number } | null {
  // PNG: signature, then the IHDR chunk with width and height.
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    const u32 = (o: number): number => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
    if (b[12] !== 0x49 || b[13] !== 0x48 || b[14] !== 0x44 || b[15] !== 0x52) return null
    return { w: u32(16), h: u32(20) }
  }
  // JPEG: walk the segments to the first start-of-frame marker.
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null
      const marker = b[i + 1]
      if (marker === 0xff) {
        i++
        continue
      }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        i += 2
        continue
      }
      const len = (b[i + 2] << 8) | b[i + 3]
      if (len < 2) return null
      const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      if (sof) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] }
      i += 2 + len
    }
  }
  return null
}
