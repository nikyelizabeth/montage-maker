/**
 * Per-profile list of Library folders the person has opened (path, display name, last opened).
 * The active folder remains AppSettings.libraryDir; this list is only the remembered roster.
 */
import { samePath } from './projectName'

export interface KnownLibrary {
  /** Absolute folder path. */
  path: string
  /** Display name (folder leaf by default). */
  name: string
  /** ISO time of the last successful open/switch. */
  lastOpened: string
  /** Last known accessible item count (updated when that library is open). */
  itemCount?: number
}

/** Snapshot row for the Library switcher (main fills `missing`). */
export interface KnownLibraryView extends KnownLibrary {
  missing: boolean
  active: boolean
}

export function libraryDisplayName(dir: string): string {
  const trimmed = dir.replace(/[\\/]+$/, '')
  const leaf = trimmed.split(/[\\/]/).filter(Boolean).pop()
  return leaf && leaf.length > 0 ? leaf : dir
}

export function normalizeKnownLibraries(raw: unknown, activeDir?: string): KnownLibrary[] {
  const out: KnownLibrary[] = []
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (!row || typeof row !== 'object') continue
      const path = typeof (row as KnownLibrary).path === 'string' ? (row as KnownLibrary).path.trim() : ''
      if (!path) continue
      if (out.some((k) => samePath(k.path, path))) continue
      const name =
        typeof (row as KnownLibrary).name === 'string' && (row as KnownLibrary).name.trim()
          ? (row as KnownLibrary).name.trim().slice(0, 120)
          : libraryDisplayName(path)
      const lastOpened =
        typeof (row as KnownLibrary).lastOpened === 'string' && !Number.isNaN(Date.parse((row as KnownLibrary).lastOpened))
          ? (row as KnownLibrary).lastOpened
          : new Date(0).toISOString()
      const itemCount =
        typeof (row as KnownLibrary).itemCount === 'number' && Number.isFinite((row as KnownLibrary).itemCount)
          ? Math.max(0, Math.floor((row as KnownLibrary).itemCount as number))
          : undefined
      out.push({ path, name, lastOpened, ...(itemCount !== undefined ? { itemCount } : {}) })
    }
  }
  // Seed only when upgrading older settings that never had this field — not when the list was cleared on purpose.
  if (out.length === 0 && activeDir && activeDir.trim() && raw === undefined) {
    out.push({ path: activeDir, name: libraryDisplayName(activeDir), lastOpened: new Date(0).toISOString() })
  }
  return out
}

export function upsertKnownLibrary(
  list: KnownLibrary[],
  entry: { path: string; name?: string; itemCount?: number; at?: string }
): KnownLibrary[] {
  const path = entry.path.trim()
  if (!path) return list
  const at = entry.at ?? new Date().toISOString()
  const name = (entry.name?.trim() || libraryDisplayName(path)).slice(0, 120)
  const next = list.filter((k) => !samePath(k.path, path))
  const prev = list.find((k) => samePath(k.path, path))
  const itemCount = entry.itemCount !== undefined ? entry.itemCount : prev?.itemCount
  next.push({
    path,
    name: prev?.name && !entry.name ? prev.name : name,
    lastOpened: at,
    ...(itemCount !== undefined ? { itemCount } : {})
  })
  next.sort((a, b) => Date.parse(b.lastOpened) - Date.parse(a.lastOpened))
  return next
}

export function removeKnownLibrary(list: KnownLibrary[], path: string): KnownLibrary[] {
  return list.filter((k) => !samePath(k.path, path))
}

/** Next folder to open after closing `closedPath`, or null for the empty state. */
export function nextLibraryAfterClose(list: KnownLibrary[], closedPath: string): string | null {
  const remaining = removeKnownLibrary(list, closedPath)
  if (remaining.length === 0) return null
  return remaining.slice().sort((a, b) => Date.parse(b.lastOpened) - Date.parse(a.lastOpened))[0]?.path ?? null
}

export function findKnownLibrary(list: KnownLibrary[], path: string): KnownLibrary | undefined {
  return list.find((k) => samePath(k.path, path))
}
