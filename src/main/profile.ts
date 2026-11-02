import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { cleanDisplayName, emptyProfile, normalizeProfile, type Profile } from '../shared/profile'

/**
 * `profile.json`: the user's display name and home-page choice, in plain text so the home page can
 * show the name before unlock (the settings may be encrypted). The future `profiles.bin` slot takes
 * over the `profile` object as it is. Never logged and never written into exports.
 */
const file = (): string => path.join(app.getPath('userData'), 'profile.json')

let current: Profile | null = null

export function getProfile(): Profile {
  if (current) return current
  try {
    const raw = JSON.parse(readFileSync(file(), 'utf8').replace(/^﻿/, '')) as { profile?: unknown }
    current = normalizeProfile(raw.profile)
  } catch {
    current = emptyProfile()
  }
  return current
}

/** Changes the name and/or the home-page choice. A name that isn't usable is refused. */
export async function setProfile(patch: unknown): Promise<Profile> {
  const p = (patch && typeof patch === 'object' ? patch : {}) as Record<string, unknown>
  const next = { ...getProfile() }
  if ('displayName' in p) {
    const name = cleanDisplayName(p['displayName'])
    if (!name) throw new Error(`Use a name of 1 to 40 characters.`)
    next.displayName = name
  }
  if ('autoOpen' in p) next.autoOpen = p['autoOpen'] === true
  await writeAtomic(file(), JSON.stringify({ version: 1, profile: next }, null, 2))
  current = next
  return next
}

/** Used by the wipe. */
export async function removeProfile(): Promise<void> {
  current = null
  await rm(file(), { force: true })
}
