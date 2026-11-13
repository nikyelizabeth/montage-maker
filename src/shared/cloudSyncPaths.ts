/**
 * Detects paths that live under known cloud-sync roots (OneDrive, Dropbox, Google Drive, iCloud).
 * Pure: no I/O. Main adds reparse/placeholder attribute checks on top.
 */

import { isPathInside, normalizeWinPath } from './sandbox/policy'

export type CloudSyncProvider = 'onedrive' | 'dropbox' | 'google-drive' | 'icloud'

export interface CloudSyncHit {
  provider: CloudSyncProvider
  /** The matching sync root (normalized). */
  root: string
  /** How it matched: known folder path, or a reparse/placeholder attribute seen by main. */
  via: 'path' | 'reparse'
}

export const CLOUD_SYNC_WARNING =
  'This folder is inside a cloud sync location. Plain files may be uploaded as readable copies; encrypted Library parts upload as ciphertext only. Move the Library (and any protected or project folders) out of sync folders — the app never moves them for you.'

/** Folder-name segments that mark a cloud sync root when they appear under a user profile. */
const PROFILE_FOLDER_MARKERS: { provider: CloudSyncProvider; names: string[] }[] = [
  { provider: 'onedrive', names: ['onedrive', 'onedrive - personal', 'onedrive - company'] },
  { provider: 'dropbox', names: ['dropbox'] },
  { provider: 'google-drive', names: ['google drive', 'google drive my drive', 'my drive'] },
  { provider: 'icloud', names: ['iclouddrive', 'icloud drive'] }
]

/** Extra well-known relative roots under `%USERPROFILE%` / `%LOCALAPPDATA%` (normalized lower segments). */
const EXTRA_MARKERS: { provider: CloudSyncProvider; needle: string }[] = [
  { provider: 'dropbox', needle: '\\appdata\\roaming\\dropbox\\' },
  { provider: 'google-drive', needle: '\\google\\drive\\' },
  { provider: 'icloud', needle: '\\apple\\icloud\\' }
]

function providerLabel(p: CloudSyncProvider): string {
  switch (p) {
    case 'onedrive':
      return 'OneDrive'
    case 'dropbox':
      return 'Dropbox'
    case 'google-drive':
      return 'Google Drive'
    case 'icloud':
      return 'iCloud'
  }
}

/** Human-readable provider name for UI. */
export const cloudProviderName = providerLabel

/**
 * Builds sync roots from process env (OneDrive*, USERPROFILE children are matched by name in `matchCloudSyncPath`).
 * Paths that are missing or not absolute Windows paths are skipped.
 */
export function cloudRootsFromEnv(env: NodeJS.ProcessEnv = process.env): { provider: CloudSyncProvider; root: string }[] {
  const out: { provider: CloudSyncProvider; root: string }[] = []
  const add = (provider: CloudSyncProvider, raw: string | undefined): void => {
    if (!raw) return
    const n = normalizeWinPath(raw)
    if (n) out.push({ provider, root: n })
  }
  add('onedrive', env['OneDrive'])
  add('onedrive', env['OneDriveConsumer'])
  add('onedrive', env['OneDriveCommercial'])
  add('dropbox', env['DROPBOX'])
  add('google-drive', env['GOOGLEDRIVE'])
  add('icloud', env['ICLOUDDRIVE'])
  const home = env['USERPROFILE']
  if (home) {
    const hn = normalizeWinPath(home)
    if (hn) {
      for (const m of PROFILE_FOLDER_MARKERS) {
        for (const name of m.names) {
          out.push({ provider: m.provider, root: `${hn}\\${name}` })
        }
      }
    }
  }
  // De-dupe by root.
  const seen = new Set<string>()
  return out.filter((r) => {
    if (seen.has(r.root)) return false
    seen.add(r.root)
    return true
  })
}

/**
 * Returns the first cloud-sync hit for `path`, or null. Uses env roots + folder-name markers in the path string.
 */
export function matchCloudSyncPath(path: string, env: NodeJS.ProcessEnv = process.env): CloudSyncHit | null {
  const p = normalizeWinPath(path)
  if (!p) return null
  for (const r of cloudRootsFromEnv(env)) {
    if (isPathInside(r.root, p)) return { provider: r.provider, root: r.root, via: 'path' }
  }
  // Name markers anywhere under the path (e.g. D:\Work\OneDrive\Library).
  const lower = p.toLowerCase()
  for (const m of PROFILE_FOLDER_MARKERS) {
    for (const name of m.names) {
      const token = `\\${name}\\`
      const atEnd = lower.endsWith(`\\${name}`)
      const idx = lower.indexOf(token)
      if (idx >= 0 || atEnd) {
        const root = atEnd && idx < 0 ? p : p.slice(0, idx + token.length - 1)
        const n = normalizeWinPath(root)
        if (n) return { provider: m.provider, root: n, via: 'path' }
      }
    }
  }
  for (const m of EXTRA_MARKERS) {
    const idx = lower.indexOf(m.needle)
    if (idx >= 0) {
      // Root = up through the marker folder.
      const end = idx + m.needle.length - 1
      const n = normalizeWinPath(p.slice(0, end))
      if (n) return { provider: m.provider, root: n, via: 'path' }
    }
  }
  return null
}

/** Short UI sentence naming the provider. */
export function cloudSyncHitSummary(hit: CloudSyncHit): string {
  const how = hit.via === 'reparse' ? ' (cloud placeholder / reparse point)' : ''
  return `${providerLabel(hit.provider)}${how}`
}
