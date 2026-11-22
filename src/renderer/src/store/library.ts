import { useEffect, useSyncExternalStore } from 'react'
import type { LibraryConformPreview } from '../../../shared/ingest/conform'
import { isProtectedPath, protectedDisplayName, type AssetView, type ImportProgress, type LibrarySnapshot } from '../../../shared/library'
import { setLibraryTitles } from '../../../shared/titles'
import type { AudioTrack, MediaItem } from '../../../shared/types'

/**
 * The Library as last read from the main process. It's refreshed when the main process says it
 * changed; locked areas never reach the renderer, so nothing here needs filtering again.
 */
let snap: LibrarySnapshot | null = null
let titles = new Map<string, string>()
let titlesVersion = 0
let imports = new Map<number, ImportProgress>()
const subs = new Set<() => void>()
const emit = (): void => subs.forEach((fn) => fn())
let generation = 0
let unavailable = false
let inflight: Promise<void> | null = null
let again = false

setLibraryTitles((id) => titles.get(id))

export async function refreshLibrary(): Promise<void> {
  if (inflight) {
    again = true
    return inflight
  }
  inflight = (async () => {
    do {
      again = false
      const gen = generation
      // A rejected read is a real error (keep "Loading", retry on the next change); only an answered null means decoy/locked.
      let failed = false
      const next = await window.api.library.snapshot().catch(() => {
        failed = true
        return null
      })
      if (failed) break
      // Read again after a forget (a lock): a locked app refuses, so nothing stale is kept.
      if (next && gen !== generation) {
        again = true
        continue
      }
      if (!next) {
        // Main answered nothing (a decoy session): the Library is simply empty, not still loading.
        if (!snap && !unavailable) {
          unavailable = true
          emit()
        }
        break
      }
      unavailable = false
      snap = next
      // Encrypted items are stored in projects under a neutral name, so their real one comes from here.
      const nextTitles = new Map(
        next.assets.flatMap((a) => {
          const t = a.title || (isProtectedPath(a.src) ? a.originalName : '')
          return t ? [[a.id, t] as [string, string]] : []
        })
      )
      if (nextTitles.size !== titles.size || [...nextTitles].some(([id, t]) => titles.get(id) !== t)) titlesVersion++
      titles = nextTitles
      emit()
    } while (again)
  })().finally(() => (inflight = null))
  return inflight
}

/** Forgets everything read from the Library (on lock); the next refresh reads it again. */
/** The Library as last read (null while locked or before the first read); for code outside React. */
export const librarySnapshot = (): LibrarySnapshot | null => snap

/** Changes whenever the Library is forgotten (a lock); approvals bind it. */
export const libraryGeneration = (): number => generation

const forgetters = new Set<() => void>()
/** Called when the Library is forgotten (a lock): session state that names Library items must go too. */
export function onForgetLibrary(fn: () => void): void {
  forgetters.add(fn)
}

export function forgetLibrary(): void {
  forgetters.forEach((f) => f())
  generation++
  snap = null
  unavailable = false
  if (titles.size) titlesVersion++
  titles = new Map()
  imports = new Map()
  lastImport = null
  emit()
}

let wired = false
function wire(): void {
  if (wired) return
  wired = true
  window.api.library.onChanged(() => void refreshLibrary())
  window.api.library.onImportProgress((p) => {
    imports = new Map(imports)
    if (p.phase === 'done') {
      imports.delete(p.id)
      lastImport = p
    } else imports.set(p.id, p)
    emit()
    if (p.phase === 'done') void refreshLibrary()
  })
  void refreshLibrary()
}

let lastImport: ImportProgress | null = null

const subscribe = (fn: () => void): (() => void) => {
  subs.add(fn)
  return () => subs.delete(fn)
}

export function useLibrary(): LibrarySnapshot | null {
  useEffect(wire, [])
  return useSyncExternalStore(subscribe, () => snap)
}

/** True once a read came back empty (decoy session): the Library view shows its empty state instead of "Loading". */
export function useLibraryUnavailable(): boolean {
  useEffect(wire, [])
  return useSyncExternalStore(subscribe, () => unavailable)
}

/** Re-renders when any Library title changes (project lists show them unless overridden). */
export function useLibraryTitles(): number {
  useEffect(wire, [])
  return useSyncExternalStore(subscribe, () => titlesVersion)
}

export function useImports(): { running: ImportProgress[]; last: ImportProgress | null } {
  useEffect(wire, [])
  const running = useSyncExternalStore(subscribe, () => imports)
  const last = useSyncExternalStore(subscribe, () => lastImport)
  return { running: [...running.values()], last }
}

export function clearLastImport(): void {
  lastImport = null
  emit()
}

/**
 * The name a project stores for an asset. Encrypted items get a neutral one, so a project file never
 * holds their real name; the Library title shows while their folder is unlocked.
 */
const storedName = (a: AssetView): string => (isProtectedPath(a.src) ? protectedDisplayName(a.src) : a.originalName)

/** A project item for a Library asset (the Library title shows unless the project gives its own). */
export function assetToMedia(a: AssetView): MediaItem | null {
  if (a.kind === 'audio' || !a.src) return null
  return {
    id: crypto.randomUUID(),
    path: a.src,
    name: storedName(a),
    kind: a.kind,
    naturalDuration: a.kind === 'image' ? null : (a.duration ?? null),
    width: a.width ?? 0,
    height: a.height ?? 0,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    size: a.size,
    mtime: Math.round(a.mtimeMs),
    orientation: a.orientation,
    hasAudio: a.hasAudio,
    assetId: a.id,
    ...(a.color && a.color.transfer !== 'sdr' ? { hdr: a.color.transfer } : {})
  }
}

/**
 * Library items keep their id when they move between differently protected places, but their file
 * changes. Returns the new path and name for each project item whose Library item now lives elsewhere.
 */
export function movedAssets(items: { path: string; assetId?: string }[], assets: AssetView[]): Map<string, { path: string; name: string }> {
  const at = new Map(assets.map((a) => [a.id, a]))
  const out = new Map<string, { path: string; name: string }>()
  for (const m of items) {
    const a = m.assetId ? at.get(m.assetId) : undefined
    if (a?.src && a.src !== m.path) out.set(a.id, { path: a.src, name: storedName(a) })
  }
  return out
}

export function assetToTrack(a: AssetView): AudioTrack | null {
  if (!a.src || (a.kind !== 'audio' && !a.hasAudio)) return null
  return { id: crypto.randomUUID(), path: a.src, name: storedName(a), duration: a.duration ?? 0, size: a.size, mtime: Math.round(a.mtimeMs), assetId: a.id }
}

/** Opens the folder picker for the Library root and refreshes if the person chose a folder. */
export async function chooseLibraryDir(): Promise<void> {
  const dir = await window.api.library.chooseDir()
  if (dir) await refreshLibrary()
}

/** SEC: whether Library / projects / app data sit inside OneDrive / Dropbox / Google Drive / iCloud. */
export type CloudSyncCheckResult = {
  findings: { role: string; path: string; summary: string }[]
  warning: string | null
  moveLibraryHint: string
}

/** Read-only Windows drive-encryption state (BitLocker / device encryption); anything unreadable is 'unknown'. */
export async function readDiskEncryption(): Promise<'encrypted' | 'not-encrypted' | 'unknown'> {
  try {
    return (await window.api.security.diskEncryption()).state
  } catch {
    return 'unknown'
  }
}

export async function openDiskEncryptionSettings(): Promise<void> {
  try {
    await window.api.security.openDiskEncryptionSettings()
  } catch {
    /* nothing to do: the app never changes the setting itself */
  }
}

export async function checkLibraryCloudSync(): Promise<CloudSyncCheckResult | null> {
  try {
    return await window.api.library.cloudSyncCheck()
  } catch {
    return null
  }
}

/** Preview offline→online conform for reference assets (folder picker + plan; nothing changes until apply). */
export async function libraryConformPreview(ids: string[]): Promise<LibraryConformPreview | null> {
  return window.api.library.conformPreview(ids)
}

/** Apply the last previewed conform plan (matched items only). */
export async function libraryConformApply(token: number): Promise<{ changed: number }> {
  return window.api.library.conformApply(token)
}

/** Undo the last applied conform in this session. */
export async function libraryConformUndo(): Promise<boolean> {
  return window.api.library.conformUndo()
}
