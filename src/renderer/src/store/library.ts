import { useEffect, useSyncExternalStore } from 'react'
import type { AssetView, ImportProgress, LibrarySnapshot } from '../../../shared/library'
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
      const next = await window.api.library.snapshot().catch(() => null)
      // Read again after a forget (a lock): a locked app refuses, so nothing stale is kept.
      if (next && gen !== generation) {
        again = true
        continue
      }
      if (!next) break
      snap = next
      const nextTitles = new Map(next.assets.flatMap((a) => (a.title ? [[a.id, a.title] as [string, string]] : [])))
      if (nextTitles.size !== titles.size || [...nextTitles].some(([id, t]) => titles.get(id) !== t)) titlesVersion++
      titles = nextTitles
      emit()
    } while (again)
  })().finally(() => (inflight = null))
  return inflight
}

/** Forgets everything read from the Library (on lock); the next refresh reads it again. */
export function forgetLibrary(): void {
  generation++
  snap = null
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

/** A project item for a Library asset (the Library title shows unless the project gives its own). */
export function assetToMedia(a: AssetView): MediaItem | null {
  if (a.kind === 'audio' || !a.path) return null
  return {
    id: crypto.randomUUID(),
    path: a.path,
    name: a.originalName,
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
    assetId: a.id
  }
}

export function assetToTrack(a: AssetView): AudioTrack | null {
  if (!a.path || (a.kind !== 'audio' && !a.hasAudio)) return null
  return { id: crypto.randomUUID(), path: a.path, name: a.originalName, duration: a.duration ?? 0, size: a.size, mtime: Math.round(a.mtimeMs), assetId: a.id }
}
