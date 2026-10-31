import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import {
  applyOp,
  recordUse,
  type Asset,
  type AssetView,
  type ImportProgress,
  type LibraryOp,
  type LibrarySnapshot,
  type OpResult
} from '../../shared/library'
import type { AudioTrack, MediaItem } from '../../shared/types'
import { CHANNEL } from '../channel'
import { keyring } from '../keyring'
import { findMissing, relink, scanPaths } from '../scan'
import { freeBytes, workRoot } from '../work'
import { copyVerified } from './copy'
import { LibraryStore } from './store'

let store: LibraryStore | null = null
let opening: Promise<LibraryStore | null> | null = null
let configuredDir: () => string | undefined = () => undefined
const listeners = new Set<() => void>()

/** `<data>\library` for isolated test data, otherwise a folder in Documents named for the channel. */
export function defaultLibraryDir(): string {
  if (process.env['MONTAGE_USER_DATA']) return path.join(app.getPath('userData'), 'library')
  return path.join(app.getPath('documents'), CHANNEL === 'stable' ? 'Montage Maker Library' : 'Montage Maker Dev Library')
}

export const libraryDir = (): string => configuredDir() || defaultLibraryDir()

export function configureLibrary(dir: () => string | undefined): void {
  configuredDir = dir
}

export function onLibraryChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

let notifyTimer: NodeJS.Timeout | null = null
function notify(): void {
  if (notifyTimer) return
  notifyTimer = setTimeout(() => {
    notifyTimer = null
    for (const fn of listeners) fn()
  }, 100)
}

/** Opens the Library at the configured folder if one exists there; never creates one. */
export async function currentLibrary(): Promise<LibraryStore | null> {
  const dir = libraryDir()
  if (store && path.resolve(store.root) === path.resolve(dir)) return store
  if (opening) return opening
  opening = (async () => {
    store = null
    if (!LibraryStore.exists(dir)) return null
    const s = await LibraryStore.open(dir)
    await removeStaleParts(s.root)
    store = s
    return s
  })().finally(() => (opening = null))
  return opening
}

/** Unfinished copies from an interrupted import (`*.part`) are removed when the Library opens. */
async function removeStaleParts(root: string): Promise<void> {
  const objects = path.join(root, 'objects')
  const dirs = await readdir(objects, { withFileTypes: true }).catch(() => [])
  for (const d of dirs) {
    if (!d.isDirectory()) continue
    const files = await readdir(path.join(objects, d.name)).catch(() => [])
    for (const f of files) if (f.endsWith('.part')) await rm(path.join(objects, d.name, f), { force: true }).catch(() => {})
  }
}

export async function createLibrary(): Promise<LibraryStore> {
  const existing = await currentLibrary()
  if (existing) return existing
  store = await LibraryStore.create(libraryDir(), 'plain')
  notify()
  return store
}

/** The folder changed in Settings: forget the open Library (nothing is moved). */
export function libraryDirChanged(): void {
  store = null
  notify()
}

const keyFor = (d: string): Buffer | null => keyring.keyFor(d)

function assetPath(s: LibraryStore, a: Asset): string | null {
  if (a.storage.type === 'reference') return a.storage.path
  return a.storage.encrypted ? null : s.objectPath(a.storage.object)
}

/** Where a project should read an asset from (null while its area is locked or it needs decrypting). */
export async function resolveAsset(id: string): Promise<string | null> {
  const s = await currentLibrary()
  if (!s) return null
  for (const ix of s.openIndexes()) {
    const a = ix.assets.find((x) => x.id === id)
    if (a) return assetPath(s, a)
  }
  return null
}

export async function snapshot(): Promise<LibrarySnapshot> {
  const s = await currentLibrary()
  const root = libraryDir()
  const free = await freeBytes(root).catch(() => null)
  if (!s) {
    return { exists: false, root, mode: 'plain', strict: false, folders: [], assets: [], collections: [], references: [], recent: [], locked: [], free, stored: 0, removedCount: 0 }
  }
  const view = s.view((d) => keyring.isUnlocked(d))
  const domainOf = new Map<string, string | null>()
  for (const ix of s.openIndexes()) for (const a of ix.assets) domainOf.set(a.id, ix.domain)
  const assets: AssetView[] = view.assets.map((a) => ({ ...a, path: assetPath(s, a), domain: domainOf.get(a.id) ?? null }))
  const stored = view.assets.reduce((n, a) => n + (a.storage.type === 'object' ? a.size : 0), 0)
  const removedCount = (await readdir(s.removedDir).catch(() => [])).length
  return { exists: true, root: s.root, mode: s.manifest.mode, strict: s.manifest.strict, ...view, assets, free, stored, removedCount }
}

async function saveChanged(s: LibraryStore, changed: (string | null)[]): Promise<void> {
  for (const d of new Set(changed)) await s.saveIndex(d, keyFor)
  if (changed.length) notify()
}

export async function runOp(op: LibraryOp): Promise<OpResult> {
  const s = await currentLibrary()
  if (!s) return { changed: [], removed: [], error: 'There is no Library yet.' }
  const res = applyOp(s.openIndexes(), op, randomUUID)
  if (res.error) return res
  // Files kept inside the Library are set aside, not deleted; originals outside it are never touched.
  for (const a of res.removed) if (a.storage.type === 'object') await s.moveToRemoved(a.storage.object).catch(() => {})
  await saveChanged(s, res.changed)
  return { ...res, removed: res.removed.map((a) => ({ ...a })) }
}

export async function emptyRemoved(): Promise<number> {
  const s = await currentLibrary()
  if (!s) return 0
  const files = await readdir(s.removedDir).catch(() => [])
  await rm(s.removedDir, { recursive: true, force: true })
  notify()
  return files.length
}

export async function recordProjectUse(file: string, name: string, assetIds: string[], protectedOnly: boolean): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  await saveChanged(s, recordUse(s.openIndexes(), { path: file, name, assetIds, protectedOnly }))
}

/** Marks Library files that are gone (or back). */
export async function checkLibraryMissing(): Promise<number> {
  const s = await currentLibrary()
  if (!s) return 0
  const all = s.openIndexes().flatMap((ix) => ix.assets.map((a) => ({ ix, a, p: assetPath(s, a) ?? (a.storage.type === 'object' ? s.objectPath(a.storage.object) : null) })))
  const gone = new Set(await findMissing(all.flatMap((x) => (x.p ? [x.p] : []))))
  const changed: (string | null)[] = []
  let missing = 0
  for (const { ix, a, p } of all) {
    const isGone = !!p && gone.has(p)
    if (isGone) missing++
    if (!!a.missing !== isGone) {
      if (isGone) a.missing = true
      else delete a.missing
      changed.push(ix.domain)
    }
  }
  await saveChanged(s, changed)
  return missing
}

/** Points referenced files that moved at their new place (same name and size first). */
export async function relinkAssets(ids: string[], folder: string): Promise<{ found: number; total: number }> {
  const s = await currentLibrary()
  if (!s) return { found: 0, total: 0 }
  const want = new Set(ids)
  const targets = s.openIndexes().flatMap((ix) => ix.assets.filter((a) => a.storage.type === 'reference' && (want.size ? want.has(a.id) : a.missing)).map((a) => ({ ix, a })))
  const matches = await relink(
    targets.map(({ a }) => ({ id: a.id, path: (a.storage as { path: string }).path, size: a.size })),
    folder,
    new AbortController().signal
  )
  const to = new Map(matches.filter((m) => m.to).map((m) => [m.id, m.to!]))
  const changed: (string | null)[] = []
  for (const { ix, a } of targets) {
    const p = to.get(a.id)
    if (!p) continue
    a.storage = { type: 'reference', path: p }
    a.version += 1
    delete a.missing
    changed.push(ix.domain)
  }
  await saveChanged(s, changed)
  return { found: to.size, total: targets.length }
}

// ---------------------------------------------------------------------------------------------
// Import.

export type ImportHow = 'reference' | 'copy'

const imports = new Map<number, AbortController>()
let nextImport = 1

export function cancelImport(id: number): void {
  imports.get(id)?.abort()
}

function toAsset(item: MediaItem | AudioTrack, storage: Asset['storage'], folderId: string | null, origin: Asset['origin'], sha256?: string): Asset {
  const media = 'kind' in item ? item : null
  return {
    id: randomUUID(),
    kind: media ? media.kind : 'audio',
    storage,
    originalName: item.name,
    size: item.size ?? 0,
    mtimeMs: item.mtime ?? 0,
    ...(sha256 ? { sha256 } : {}),
    folderId,
    favorite: false,
    tags: [],
    importedAt: new Date().toISOString(),
    duration: media ? media.naturalDuration : (item as AudioTrack).duration,
    ...(media ? { width: media.width, height: media.height, orientation: media.orientation, hasAudio: media.hasAudio } : { hasAudio: true }),
    prep: 'ready',
    version: 1,
    origin
  }
}

/**
 * Imports files and folders (with subfolders when `recursive`). References only record where the
 * files are; copies are written into the Library one at a time, each verified before it's listed.
 * Originals are only read. The index is saved as it goes, so an interruption keeps what finished.
 */
export async function startImport(
  paths: string[],
  how: ImportHow,
  folderId: string | null,
  recursive: boolean,
  origin: Asset['origin'],
  onProgress: (p: ImportProgress) => void
): Promise<number> {
  const s = await currentLibrary()
  if (!s) throw new Error('Create the Library first.')
  const ix = s.index(null)!
  if (folderId) {
    const f = ix.folders.find((x) => x.id === folderId)
    if (!f) throw new Error('That folder is locked or protected; protected import comes with encrypted folders.')
  }
  const id = nextImport++
  const abort = new AbortController()
  imports.set(id, abort)
  const p: ImportProgress = { id, phase: 'scanning', found: 0, added: 0, already: 0, failed: 0, skipped: 0, bytesDone: 0, bytesTotal: 0, cancelled: false, failedPaths: [] }
  const known = new Set(ix.assets.flatMap((a) => (a.storage.type === 'reference' ? [a.storage.path.toLowerCase()] : [])))
  let chain = Promise.resolve()
  let lastSave = Date.now()
  const fail = (file: string): void => {
    p.failed++
    if (p.failedPaths.length < 200) p.failedPaths.push(file)
  }
  const save = async (force = false): Promise<void> => {
    if (!force && Date.now() - lastSave < 2000) return
    lastSave = Date.now()
    await s.saveIndex(null)
    notify()
  }
  const add = (item: MediaItem | AudioTrack): void => {
    if (how === 'reference') {
      if (known.has(item.path.toLowerCase())) {
        p.already++
        return
      }
      known.add(item.path.toLowerCase())
      ix.assets.push(toAsset(item, { type: 'reference', path: item.path }, folderId, origin))
      p.added++
      return
    }
    p.bytesTotal += item.size ?? 0
    chain = chain.then(async () => {
      if (abort.signal.aborted) return
      p.phase = 'copying'
      const object = LibraryStore.newObjectName(path.extname(item.path))
      try {
        const r = await copyVerified(item.path, s.objectPath(object), {
          signal: abort.signal,
          onBytes: (n) => (p.bytesDone += n)
        })
        ix.assets.push(toAsset({ ...item, size: r.size }, { type: 'object', object, encrypted: false }, folderId, origin, r.sha256))
        p.added++
        await save()
      } catch {
        if (!abort.signal.aborted) fail(item.path)
      }
    })
  }
  const timer = setInterval(() => onProgress({ ...p, failedPaths: [] }), 250)
  void (async () => {
    try {
      const summary = await scanPaths(id, paths, recursive, [app.getPath('userData'), workRoot(), s.root], abort.signal, {
        onProgress: (sp) => {
          p.found = sp.found
          p.skipped = sp.skipped
        },
        onPage: (page) => {
          for (const m of page.media) add(m)
          for (const a of page.audio) add(a)
        }
      })
      await chain
      for (const f of summary.skipped) if (!existsSync(f)) fail(f)
    } catch (err) {
      p.error = (err as Error).message
    } finally {
      clearInterval(timer)
      imports.delete(id)
      await save(true).catch((err) => (p.error = (err as Error).message))
      p.phase = 'done'
      p.cancelled = abort.signal.aborted
      onProgress(p)
    }
  })()
  return id
}

/** Adds finished outputs (exports, conversions, split pieces) as references. */
export async function addOutputs(files: string[], origin: Asset['origin']): Promise<void> {
  const s = await currentLibrary()
  if (!s || !files.length) return
  await startImport(files, 'reference', null, false, origin, () => {})
}
