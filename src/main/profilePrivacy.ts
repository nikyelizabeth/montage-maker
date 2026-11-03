// Per-profile privacy options on disk (plan task P10): `privacy.json` inside the profile's own data folder.
// It holds booleans and the "hidden" flag only (no names). Written atomically; a missing or damaged file means defaults.
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { defaultPrivacy, normalizePrivacy, type PrivacyFile } from '../shared/privacy'

export const PRIVACY_FILE = 'privacy.json'

export async function readPrivacy(folder: string): Promise<PrivacyFile> {
  try {
    return normalizePrivacy(JSON.parse(await readFile(path.join(folder, PRIVACY_FILE), 'utf8')))
  } catch {
    return { ...defaultPrivacy(), hidden: false }
  }
}

/** Synchronous variant for start-up decisions (tray, notifications) before anything async runs. */
export function readPrivacySync(folder: string): PrivacyFile {
  try {
    return normalizePrivacy(JSON.parse(readFileSync(path.join(folder, PRIVACY_FILE), 'utf8')))
  } catch {
    return { ...defaultPrivacy(), hidden: false }
  }
}

/**
 * True when none of these paths (Library, exports) sits outside the profile's own folder under a segment that is the
 * profile's display name. Unset paths are fine (nothing named exists yet). Nothing is moved by this check.
 */
export function dataPathsOk(folder: string, displayName: string, paths: ReadonlyArray<string | undefined | null>): boolean {
  const own = path.resolve(folder).toLowerCase() + path.sep
  const name = displayName.normalize('NFKC').trim().toLowerCase()
  for (const p of paths) {
    if (!p) continue
    const full = path.resolve(p).toLowerCase()
    if ((full + path.sep).startsWith(own)) continue
    if (full.split(/[\\/]+/).some((seg) => seg === name)) return false
  }
  return true
}

export const writePrivacy = (folder: string, p: PrivacyFile): Promise<void> => writeAtomic(path.join(folder, PRIVACY_FILE), JSON.stringify(normalizePrivacy(p)))
