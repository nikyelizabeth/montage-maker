import { app, shell } from 'electron'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { captionCues, toSrt } from '../../shared/montage/captions'
import {
  applyOp,
  contentDomain,
  DEFAULT_AUTO_LOCK,
  isProtectedPath,
  protectedPath,
  duplicateGroups,
  duplicateSizes,
  recordUse,
  renameUse,
  sourceKey,
  type Asset,
  type CollectResult,
  type DuplicateGroup,
  type AssetView,
  type ImportProgress,
  type LibraryOp,
  type LibrarySnapshot,
  type OpResult,
  type PrepStatus,
  type ProtectedArea,
  type ProtectionStatus
} from '../../shared/library'
import type { AudioTrack, MediaItem } from '../../shared/types'
import { analysisTerms } from '../../shared/mediaIndex'
import { sceneCutsForView } from './sceneDetect'
import { markNotIndexed } from '../winTraces'
import { MAX_SMART, cleanSmart, cleanSmartList, type SmartCollection } from '../../shared/smart'
import { CHANNEL } from '../channel'
import type { DomainKey } from '../chunked'
import { keyring } from '../keyring'
import { findMissing, relink, scanPaths } from '../scan'
import { applyConform, defaultConformDeps, offlineFromAsset, scanOriginals, type ConformDeps } from '../ingest/conform'
import { conformReport, planConform, skippedNote, type ConformCandidate, type ConformPlan, type LibraryConformPreview } from '../../shared/ingest/conform'
import { freeBytes, workRoot } from '../work'
import { indexGuard } from './commit'
import { copyVerified, encryptVerified, hashFile, removeVerifiedOriginal, type OriginalRemoval } from './copy'
import { readJournal, writeJournal, type ImportJournal } from './journal'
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
export function notify(): void {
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
    markNotIndexed(s.root)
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
  markNotIndexed(store.root)
  notify()
  return store
}

/** The folder changed in Settings: forget the open Library (nothing is moved). */
export function libraryDirChanged(): void {
  store = null
  notify()
}

const keyFor = (d: string): DomainKey | null => keyring.handleFor(d, 'area')

/** The file to read for an asset; null for encrypted copies (they're read through the access layer). */
export function assetPath(s: LibraryStore, a: Asset): string | null {
  if (a.storage.type === 'reference') return a.storage.path
  return a.storage.encrypted ? null : s.objectPath(a.storage.object)
}

/**
 * Makes sure an asset has a content hash for its current bytes (hashing a reference again if the
 * file changed). Encrypted copies are hashed from the plaintext when imported, never later from
 * their encrypted bytes. Returns false when it can't be hashed now.
 */
export async function ensureHash(s: LibraryStore, a: Asset, signal?: AbortSignal, onBytes?: (n: number) => void): Promise<boolean> {
  if (a.storage.type === 'object') {
    if (a.sha256) return true
    if (a.storage.encrypted) return false
  }
  const file = assetPath(s, a)
  if (!file) return false
  const st = await stat(file).catch(() => null)
  if (!st) return false
  const key = sourceKey({ size: st.size, mtimeMs: st.mtimeMs })
  if (a.sha256 && (a.storage.type === 'object' || a.hashSource === key)) return true
  if (key !== sourceKey(a)) {
    a.size = st.size
    a.mtimeMs = Math.round(st.mtimeMs)
    a.version += 1
  }
  a.sha256 = await hashFile(file, signal, onBytes)
  if (a.storage.type === 'reference') a.hashSource = key
  return true
}

/** Where a project should read an asset from (a protected reference for encrypted items; null while locked). */
export async function resolveAsset(id: string): Promise<string | null> {
  const s = await currentLibrary()
  if (!s) return null
  for (const ix of s.openIndexes()) {
    if (ix.domain && !keyring.isUnlocked(ix.domain, 'area')) continue
    const a = ix.assets.find((x) => x.id === id)
    if (a) return assetSrc(s, a) || null
  }
  return null
}

let prepStatus: () => PrepStatus = () => ({ policy: 'balanced', paused: null, indexing: true, indexProtected: true, smart: false })
export function setPrepStatusSource(fn: () => PrepStatus): void {
  prepStatus = fn
}

type ProtectionExtra = Pick<ProtectionStatus, 'interrupted' | 'staged' | 'closing' | 'waitingJobs'>
let protectionExtra: () => ProtectionExtra = () => ({ interrupted: [], staged: 0, closing: false, waitingJobs: 0 })
export function setProtectionSource(fn: () => ProtectionExtra): void {
  protectionExtra = fn
}

function protectionOf(s: LibraryStore | null): ProtectionStatus {
  const shared = s?.manifest.sharedDomain ?? null
  const stub = shared ? s!.manifest.domains.find((d) => d.id === shared) : undefined
  const folders = s ? s.openIndexes().flatMap((ix) => ix.folders) : []
  const areas: ProtectedArea[] = (s?.manifest.domains ?? []).map((d) => ({
    id: d.id,
    label: d.label,
    kind: d.id === shared ? 'shared' : 'separate',
    unlocked: keyring.isUnlocked(d.id, 'area'),
    recovery: !!d.record.recovery,
    parent: d.record.parent,
    folderId: d.id === shared ? null : (folders.find((f) => f.domain === d.id && f.protection === 'separate')?.id ?? null)
  }))
  return {
    shared: !shared ? 'none' : keyring.isUnlocked(shared, 'area') ? 'unlocked' : 'locked',
    sharedRecovery: !!stub?.record.recovery,
    strict: s?.manifest.strict ?? false,
    areas,
    autoLock: s?.manifest.autoLock ?? { ...DEFAULT_AUTO_LOCK },
    ...protectionExtra()
  }
}

/** What the app opens for an asset: its file, or a protected reference read through the access layer. */
export const assetSrc = (s: LibraryStore, a: Asset): string =>
  a.storage.type === 'object' && a.storage.encrypted ? protectedPath(a) : (assetPath(s, a) ?? '')

export async function snapshot(): Promise<LibrarySnapshot> {
  const s = await currentLibrary()
  const root = libraryDir()
  const free = await freeBytes(root).catch(() => null)
  if (!s) {
    // First-run: no settings.libraryDir yet → create-only (folder absence is expected). Remembered path gone → rootMissing (F13).
    // closed-library-placeholder is the synthetic path after closing every Library; treat as create, not reconnect.
    const remembered = !!configuredDir() && path.basename(root) !== 'closed-library-placeholder'
    return { exists: false, root, rootMissing: remembered && !existsSync(root), mode: 'plain', strict: false, folders: [], assets: [], collections: [], smartCollections: [], references: [], recent: [], locked: [], free, stored: 0, removedCount: 0, prep: prepStatus(), protection: protectionOf(null) }
  }
  const view = s.view((d) => keyring.isUnlocked(d, 'area'))
  const domainOf = new Map<string, string | null>()
  const collectionDomain = new Map<string, string | null>()
  for (const ix of s.openIndexes()) {
    for (const a of ix.assets) if (!domainOf.has(a.id) || a.moving) domainOf.set(a.id, ix.domain)
    for (const c of ix.collections) collectionDomain.set(c.id, ix.domain)
  }
  // The analysis itself stays in main: the window only gets search words, a flag, and NF-3 cut times (never the full report).
  const assets: AssetView[] = view.assets.map(({ analysis, ...a }) => {
    const cuts = sceneCutsForView(analysis)
    return {
      ...a,
      path: assetPath(s, a),
      src: assetSrc(s, a),
      domain: domainOf.get(a.id) ?? null,
      ...(analysis
        ? {
            terms: analysisTerms(analysis),
            analysed: !analysis.error && !analysis.skipped,
            ...(cuts ? { sceneCuts: cuts } : {})
          }
        : {})
    }
  })
  const collections = view.collections.map((c) => ({ ...c, domain: collectionDomain.get(c.id) ?? null }))
  const stored = view.assets.reduce((n, a) => n + (a.storage.type === 'object' ? a.size : 0), 0)
  const removedCount = (await readdir(s.removedDir).catch(() => [])).length
  const smartCollections = cleanSmartList(s.openIndexes().find((ix) => ix.domain === s.rootDomain)?.smartCollections)
  return { exists: true, root: s.root, mode: s.manifest.mode, strict: s.manifest.strict, ...view, collections, smartCollections, assets, free, stored, removedCount, prep: prepStatus(), protection: protectionOf(s) }
}

let indexWake: () => void = () => {}

/** The preparation loop registers itself here, so code that cannot import it (cycles) can wake it. */
export function setIndexWake(fn: () => void): void {
  indexWake = fn
}

/** Wake trigger: something may need analysing now (an area unlocked, an item arrived, moved or was protected). */
export const requestIndexing = (): void => indexWake()

export async function saveChanged(s: LibraryStore, changed: (string | null)[]): Promise<void> {
  for (const d of new Set(changed)) await s.saveIndex(d, keyFor)
  if (changed.length) notify()
}

let maintenance: string | null = null

/** While the Library is copied for a move, nothing may change it (the reason is shown instead). */
export function setMaintenance(why: string | null): void {
  maintenance = why
  notify()
}

/** Imports, transfers or other Library work in progress. */
export const libraryBusy = (): boolean => imports.size > 0 || work.size > 0

export async function runOp(op: LibraryOp): Promise<OpResult> {
  if (maintenance) return { changed: [], removed: [], error: maintenance }
  const s = await currentLibrary()
  if (!s) return { changed: [], removed: [], error: 'There is no Library yet.' }
  const res = applyOp(s.openIndexes(), op, randomUUID, new Date().toISOString(), s.rootDomain)
  if (res.error) return res
  // Files kept inside the Library are set aside, not deleted; originals outside it are never touched.
  for (const a of res.removed) if (a.storage.type === 'object') await s.moveToRemoved(a.storage.object).catch(() => {})
  // Analysis lives on the asset, so a removed item takes it along; work still running on it must not write back.
  indexGuard.invalidate(res.removed.map((a) => a.id))
  // Their embeddings go with them (the vector files are rebuildable, so a failure here is not an error).
  await s.purgeVectors(s.openIndexes().map((ix) => ix.domain), res.removed.map((a) => a.id), keyFor).catch(() => {})
  await saveChanged(s, res.changed)
  return { ...res, removed: res.removed.map((a) => ({ ...a })) }
}

/**
 * Adds or replaces a smart-collection definition in the root area's index (AI plan S2, IDX 11.2.4). Only the definition is
 * stored, never its members. A new definition gets its id here; the window cannot choose one for a new collection.
 */
export async function saveSmart(raw: unknown): Promise<{ list: SmartCollection[]; error?: string }> {
  const s = await currentLibrary()
  const root = s?.openIndexes().find((ix) => ix.domain === s.rootDomain)
  if (!s || !root) return { list: [], error: 'Unlock the Library first.' }
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const list = cleanSmartList(root.smartCollections)
  const existing = typeof r.id === 'string' ? list.find((c) => c.id === r.id) : undefined
  const def = cleanSmart({ ...r, id: existing ? existing.id : randomUUID(), createdAt: existing?.createdAt ?? new Date().toISOString() })
  if (!def) return { list, error: 'Give the collection a name and at least one condition.' }
  if (!existing && list.length >= MAX_SMART) return { list, error: `A Library keeps at most ${MAX_SMART} smart collections.` }
  root.smartCollections = existing ? list.map((c) => (c.id === def.id ? def : c)) : [...list, def]
  await saveChanged(s, [root.domain])
  return { list: root.smartCollections }
}

export async function deleteSmart(id: string): Promise<SmartCollection[]> {
  const s = await currentLibrary()
  const root = s?.openIndexes().find((ix) => ix.domain === s.rootDomain)
  if (!s || !root) return []
  const list = cleanSmartList(root.smartCollections)
  root.smartCollections = list.filter((c) => c.id !== id)
  if (root.smartCollections.length !== list.length) await saveChanged(s, [root.domain])
  return root.smartCollections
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

export async function renameProjectUse(from: string, to: string, name: string): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  await saveChanged(s, renameUse(s.openIndexes(), from, to, name))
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
    delete a.prepError
    a.prep = 'queued'
    changed.push(ix.domain)
  }
  await saveChanged(s, changed)
  return { found: to.size, total: targets.length }
}

// ---------------------------------------------------------------------------------------------
// Conform to originals (CF-conform-b). Preview scans a folder and plans; apply is one all-or-nothing transaction with undo.

// Both remember the library they were made in; a different (or closed) library never applies or undoes them.
let pendingConform: { plan: ConformPlan; candidates: ConformCandidate[]; token: number; lib: LibraryStore } | null = null
let lastConform: { undo: () => void; domains: (string | null)[]; lib: LibraryStore } | null = null

/** Drops conform state that belongs to another library than `s` (or to none). */
function dropStaleConform(s: LibraryStore | null): void {
  if (pendingConform && pendingConform.lib !== s) pendingConform = null
  if (lastConform && lastConform.lib !== s) lastConform = null
}
let conformToken = 0

/** Scan `folder` for originals and plan a conform of the given reference assets (all missing reference assets when `ids` is empty). Changes nothing. */
export async function conformPreview(ids: string[], folder: string, deps?: ConformDeps): Promise<LibraryConformPreview> {
  const s = await currentLibrary()
  dropStaleConform(s)
  if (!s) return { counts: { matched: 0, missing: 0, ambiguous: 0, mismatch: 0 }, report: 'No Library is open.', rows: [], token: 0 }
  const want = new Set(ids)
  const targets = s.openIndexes().flatMap((ix) => ix.assets.filter((a) => a.storage.type === 'reference' && (want.size ? want.has(a.id) : a.missing)))
  const stats = { skippedFolders: 0 }
  const candidates = await scanOriginals(folder, deps ?? (await defaultConformDeps()), new AbortController().signal, undefined, stats)
  const plan = planConform(targets.map((a) => offlineFromAsset(a)), candidates)
  const names = new Map(targets.map((a) => [a.id, a.originalName]))
  const nameOf = (id: string): string => names.get(id) ?? id
  const candName = new Map(candidates.map((c) => [c.id, c.path]))
  const token = ++conformToken
  pendingConform = { plan, candidates, token, lib: s }
  return {
    token,
    counts: plan.counts,
    report: conformReport(plan, nameOf) + skippedNote(stats.skippedFolders),
    rows: plan.results.map((r) => ({ id: r.offlineId, name: nameOf(r.offlineId), status: r.status, method: r.method, detail: r.detail, to: r.candidateId ? candName.get(r.candidateId) : undefined }))
  }
}

/** Apply the last previewed plan (matched clips only). One transaction; `conformUndo` restores it exactly. */
export async function conformApply(token: number): Promise<{ changed: number }> {
  const s = await currentLibrary()
  dropStaleConform(s)
  if (!s) throw new Error('No Library is open.')
  if (!pendingConform || pendingConform.token !== token) throw new Error('The conform preview is out of date. Scan again.')
  const { plan, candidates } = pendingConform
  const all = s.openIndexes().flatMap((ix) => ix.assets.map((a) => ({ ix, a })))
  const applied = await applyConform(all.map((x) => x.a), plan, candidates)
  const touched = new Set(applied.changed)
  const domains = all.filter((x) => touched.has(x.a.id)).map((x) => x.ix.domain)
  try {
    await saveChanged(s, domains)
  } catch (e) {
    applied.undo()
    throw e
  }
  lastConform = { undo: applied.undo, domains, lib: s }
  pendingConform = null
  return { changed: applied.changed.length }
}

export async function conformUndo(): Promise<boolean> {
  const s = await currentLibrary()
  dropStaleConform(s)
  if (!s || !lastConform) return false
  const last = lastConform
  lastConform = null
  last.undo()
  await saveChanged(s, last.domains)
  return true
}

// ---------------------------------------------------------------------------------------------
// Import.

export type ImportHow = 'reference' | 'copy'

const imports = new Map<number, { abort: AbortController; domains: (string | null)[]; locking: boolean; done: Promise<void> }>()
let nextImport = 1

export function cancelImport(id: number): void {
  imports.get(id)?.abort.abort()
}

/**
 * Stops imports into areas being locked and waits for them (up to `waitMs`). What finished stays;
 * the unfinished copy is removed, and files not imported yet are kept for "Import again".
 */
export async function stopImportsInto(domains: string[], waitMs = 10_000): Promise<void> {
  const hit = [...imports.values(), ...work].filter((i) => i.domains.some((d) => d && domains.includes(d)))
  for (const i of hit) {
    i.locking = true
    i.abort.abort()
  }
  if (hit.length) await Promise.race([Promise.all(hit.map((i) => i.done)), new Promise((r) => setTimeout(r, waitMs))])
}

interface Work {
  domains: (string | null)[]
  abort: AbortController
  locking: boolean
  done: Promise<void>
}
const work = new Set<Work>()

/** Runs `fn` so that locking any of these areas stops it (and the lock waits for it to end). */
export async function lockableWork<T>(domains: (string | null)[], fn: (w: Work) => Promise<T>): Promise<T> {
  if (maintenance) throw new Error(maintenance)
  let finish = (): void => {}
  const w: Work = { domains, abort: new AbortController(), locking: false, done: new Promise<void>((r) => (finish = r)) }
  work.add(w)
  try {
    return await fn(w)
  } finally {
    work.delete(w)
    finish()
  }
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
    prep: 'queued',
    version: 1,
    origin
  }
}

export type ImportDuplicates = 'skip' | 'keep'

/**
 * Imports files and folders (with subfolders when `recursive`). References only record where the
 * files are; copies are written into the Library one at a time, each verified before it's listed.
 * Originals are only read. The index is saved as it goes, so an interruption keeps what finished.
 * With `dupes` 'skip', a file whose exact content is already in that area is not imported again
 * (only files of a size already present are hashed to find out).
 */
export async function startImport(
  paths: string[],
  how: ImportHow,
  folderId: string | null,
  recursive: boolean,
  origin: Asset['origin'],
  onProgress: (p: ImportProgress) => void,
  dupes: ImportDuplicates = 'skip',
  /** Told which Library item each file became (or the exact copy already there that it matched). */
  onAdded?: (file: string, a: Asset) => void,
  /** Off by default. Only applies to copies; a normal delete of the original after its copy is verified. */
  removeOriginal: OriginalRemoval = 'off'
): Promise<number> {
  if (maintenance) throw new Error(maintenance)
  if (removeOriginal !== 'off' && how !== 'copy') throw new Error('Originals can only be removed when the files are copied into the Library.')
  const s = await currentLibrary()
  if (!s) throw new Error('Create the Library first.')
  const domain = contentDomain(folderId, s.openIndexes(), s.rootDomain)
  if (domain === undefined) throw new Error('That folder is locked or no longer exists.')
  const ix = s.index(domain)
  if (!ix) throw new Error('Unlock the Library first.')
  // Protected folders only hold encrypted copies; the originals are read, never changed or removed.
  if (domain && how !== 'copy')
    throw new Error(`${s.manifest.mode === 'encrypted' ? 'An encrypted Library keeps' : 'Protected folders keep'} encrypted copies. Choose to copy the files into the Library.`)
  if (domain && !keyring.handleFor(domain, 'area')) throw new Error('That folder is locked.')
  const journal = domain ? await readJournal(s.root, domain, keyring.handleFor(domain, 'area')!) : null
  const updateJournal = async (fn: (j: ImportJournal) => void): Promise<void> => {
    if (!domain || !journal) return
    fn(journal)
    const key = keyring.handleFor(domain, 'area')
    if (!key) throw new Error('That folder was locked.')
    await writeJournal(s.root, domain, key, journal)
  }
  const id = nextImport++
  const abort = new AbortController()
  let finish = (): void => {}
  const entry = { abort, domains: [domain], locking: false, done: new Promise<void>((r) => (finish = r)) }
  imports.set(id, entry)
  /** Files queued for an encrypted copy and not finished yet (kept for "Import again" if a lock stops the import). */
  const waiting = new Map<string, string | null>()
  const p: ImportProgress = { id, phase: 'scanning', found: 0, added: 0, already: 0, duplicates: 0, failed: 0, skipped: 0, bytesDone: 0, bytesTotal: 0, cancelled: false, failedPaths: [] }
  const known = new Set(ix.assets.flatMap((a) => (a.storage.type === 'reference' ? [a.storage.path.toLowerCase()] : [])))
  const bySize = new Map<number, Asset[]>()
  const listSize = (a: Asset): void => {
    if (!a.missing) bySize.set(a.size, [...(bySize.get(a.size) ?? []), a])
  }
  ix.assets.forEach(listSize)
  /** True when the file's exact content is already in this area (hashing only on a size match). */
  const isDuplicate = async (file: string, size: number): Promise<{ dup?: Asset; sha256?: string }> => {
    const same = bySize.get(size)
    if (dupes === 'keep' || !same?.length) return {}
    const sha256 = await hashFile(file, abort.signal)
    for (const a of same) if ((await ensureHash(s, a, abort.signal)) && a.sha256 === sha256) return { dup: a, sha256 }
    return { sha256 }
  }
  let chain = Promise.resolve()
  let lastSave = Date.now()
  const fail = (file: string): void => {
    p.failed++
    if (p.failedPaths.length < 200) p.failedPaths.push(file)
  }
  const save = async (force = false): Promise<void> => {
    if (!force && Date.now() - lastSave < 2000) return
    lastSave = Date.now()
    await s.saveIndex(domain, keyFor)
    notify()
  }
  const push = (a: Asset, file: string): void => {
    ix.assets.push(a)
    listSize(a)
    p.added++
    onAdded?.(file, a)
  }
  const duplicate = (file: string, a: Asset): void => {
    p.duplicates++
    onAdded?.(file, a)
  }
  /** Optional: remove the original once its verified copy is listed and saved (re-checked byte for byte first). */
  const dropOriginal = async (file: string, r: { sha256: string; size: number }): Promise<void> => {
    if (removeOriginal === 'off' || abort.signal.aborted) return
    if (await removeVerifiedOriginal(file, r, removeOriginal, (f) => shell.trashItem(f))) p.originalsRemoved = (p.originalsRemoved ?? 0) + 1
    else p.originalsKept = (p.originalsKept ?? 0) + 1
  }
  const add = (item: MediaItem | AudioTrack): void => {
    const size = item.size ?? 0
    if (how === 'reference') {
      if (known.has(item.path.toLowerCase())) {
        p.already++
        const a = ix.assets.find((x) => x.storage.type === 'reference' && x.storage.path.toLowerCase() === item.path.toLowerCase())
        if (a) onAdded?.(item.path, a)
        return
      }
      known.add(item.path.toLowerCase())
      if (dupes === 'keep' || !bySize.has(size)) {
        push(toAsset(item, { type: 'reference', path: item.path }, folderId, origin), item.path)
        return
      }
      chain = chain.then(async () => {
        if (abort.signal.aborted) return
        try {
          const d = await isDuplicate(item.path, size)
          if (d.dup) duplicate(item.path, d.dup)
          else
            push(
              { ...toAsset(item, { type: 'reference', path: item.path }, folderId, origin, d.sha256), ...(d.sha256 ? { hashSource: sourceKey({ size, mtimeMs: item.mtime ?? 0 }) } : {}) },
              item.path
            )
        } catch {
          if (!abort.signal.aborted) fail(item.path)
        }
      })
      return
    }
    p.bytesTotal += size
    if (domain) waiting.set(item.path, folderId)
    chain = chain.then(async () => {
      if (abort.signal.aborted) return
      p.phase = 'copying'
      const object = LibraryStore.newObjectName(domain ? '' : path.extname(item.path))
      let kept = true
      try {
        const d = await isDuplicate(item.path, size)
        if (d.dup) {
          duplicate(item.path, d.dup)
          p.bytesTotal -= size
          return
        }
        if (domain) {
          await updateJournal((j) => j.pending.push({ object, source: item.path, folderId }))
          const key = keyring.handleFor(domain, 'area')
          if (!key) throw new Error('That folder was locked.')
          const r = await encryptVerified(item.path, s.objectPath(object), key, domain, (d) => keyring.handleFor(d, 'area'), {
            signal: abort.signal,
            onBytes: (n) => (p.bytesDone += n)
          })
          push(toAsset({ ...item, size: r.size }, { type: 'object', object, encrypted: true }, folderId, origin, r.sha256), item.path)
          // Listed in the index before the journal lets go of it, so a crash can't lose track of the copy.
          await save(true)
          await updateJournal((j) => (j.pending = j.pending.filter((e) => e.object !== object)))
          await dropOriginal(item.path, r)
          return
        }
        const r = await copyVerified(item.path, s.objectPath(object), {
          signal: abort.signal,
          onBytes: (n) => (p.bytesDone += n)
        })
        push(toAsset({ ...item, size: r.size }, { type: 'object', object, encrypted: false }, folderId, origin, r.sha256), item.path)
        await save(removeOriginal !== 'off')
        await dropOriginal(item.path, r)
      } catch {
        if (domain) await updateJournal((j) => (j.pending = j.pending.filter((e) => e.object !== object))).catch(() => {})
        if (!abort.signal.aborted) fail(item.path)
        kept = !abort.signal.aborted
      } finally {
        if (kept) waiting.delete(item.path)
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
      }, !!domain)
      await chain
      for (const f of summary.skipped) if (!existsSync(f)) fail(f)
    } catch (err) {
      p.error = (err as Error).message
    } finally {
      clearInterval(timer)
      imports.delete(id)
      await save(true).catch((err) => (p.error = (err as Error).message))
      if (entry.locking && waiting.size) {
        const left = [...waiting].map(([source, folder]) => ({ source, folderId: folder }))
        await updateJournal((j) => {
          const have = new Set(j.interrupted.map((e) => `${e.folderId}|${e.source.toLowerCase()}`))
          j.interrupted.push(...left.filter((e) => !have.has(`${e.folderId}|${e.source.toLowerCase()}`)))
        }).catch(() => {})
        p.error = `Stopped because the protected folder was locked. ${waiting.size.toLocaleString()} file${waiting.size === 1 ? ' was' : 's were'} not imported; unlock it to import ${waiting.size === 1 ? 'it' : 'them'} again.`
      }
      p.phase = 'done'
      p.cancelled = abort.signal.aborted
      onProgress(p)
      finish()
    }
  })()
  return id
}

/** An import run to the end; a stop of `signal` stops it. Resolves with its final progress. */
export async function importAndWait(
  paths: string[],
  how: ImportHow,
  folderId: string | null,
  origin: Asset['origin'],
  signal: AbortSignal,
  onAdded: (file: string, a: Asset) => void
): Promise<ImportProgress> {
  let last: ImportProgress | null = null
  const id = await startImport(paths, how, folderId, false, origin, (p) => (last = p), 'skip', onAdded)
  const entry = imports.get(id)
  const stop = (): void => entry?.abort.abort()
  signal.addEventListener('abort', stop)
  try {
    await entry?.done
  } finally {
    signal.removeEventListener('abort', stop)
  }
  return last ?? { id, phase: 'done', found: 0, added: 0, already: 0, duplicates: 0, failed: paths.length, skipped: 0, bytesDone: 0, bytesTotal: 0, cancelled: signal.aborted, failedPaths: paths }
}

/** Adds finished outputs (exports, conversions, split pieces) as references. */
export async function addOutputs(files: string[], origin: Asset['origin']): Promise<void> {
  const s = await currentLibrary()
  // An encrypted Library holds only encrypted copies; outputs stay normal files there.
  if (!s || !files.length || s.manifest.mode === 'encrypted') return
  await startImport(files, 'reference', null, false, origin, () => {}, 'keep')
}

/**
 * Collect external sources: encrypted, verified copies of a project's outside files in a protected
 * folder, reusing exact copies already in that area. Originals are only read, never changed or
 * removed. A lock of the folder stops it; what finished is kept and listed.
 */
export async function collectSources(items: (MediaItem | AudioTrack)[], folderId: string, onProgress: (done: number, total: number) => void): Promise<CollectResult> {
  const s = await currentLibrary()
  if (!s) throw new Error('Create the Library first.')
  const domain = contentDomain(folderId, s.openIndexes())
  if (domain === null) throw new Error('Choose a protected folder.')
  if (!domain || !keyring.handleFor(domain, 'area')) throw new Error('That folder is locked or no longer exists.')
  const ix = s.index(domain)!
  const journal = await readJournal(s.root, domain, keyring.handleFor(domain, 'area')!)
  const updateJournal = async (fn: (j: ImportJournal) => void): Promise<void> => {
    fn(journal)
    const key = keyring.handleFor(domain, 'area')
    if (!key) throw new Error('That folder was locked.')
    await writeJournal(s.root, domain, key, journal)
  }
  const id = nextImport++
  const abort = new AbortController()
  let finish = (): void => {}
  imports.set(id, { abort, domains: [domain], locking: false, done: new Promise<void>((r) => (finish = r)) })
  const res: CollectResult = { refs: {}, copied: 0, reused: 0, failed: [], stopped: false }
  const unique = [...new Map(items.filter((i) => !isProtectedPath(i.path)).map((i) => [i.path.toLowerCase(), i])).values()]
  const total = unique.reduce((n, i) => n + (i.size ?? 0), 0)
  let done = 0
  try {
    for (const item of unique) {
      if (abort.signal.aborted) {
        res.failed.push(item.path)
        continue
      }
      try {
        const st = await stat(item.path)
        const sameSize = ix.assets.filter((a) => !a.missing && a.size === st.size && a.sha256)
        if (sameSize.length) {
          const sha256 = await hashFile(item.path, abort.signal)
          const same = sameSize.find((a) => a.sha256 === sha256)
          if (same) {
            res.refs[item.path] = protectedPath(same)
            res.reused++
            onProgress((done += st.size), total)
            continue
          }
        }
        const object = LibraryStore.newObjectName('')
        await updateJournal((j) => j.pending.push({ object, source: item.path, folderId }))
        try {
          const key = keyring.handleFor(domain, 'area')
          if (!key) throw new Error('That folder was locked.')
          const r = await encryptVerified(item.path, s.objectPath(object), key, domain, (d) => keyring.handleFor(d, 'area'), {
            signal: abort.signal,
            onBytes: (n) => onProgress((done += n), total)
          })
          const a = toAsset({ ...item, size: r.size, mtime: Math.round(st.mtimeMs) }, { type: 'object', object, encrypted: true }, folderId, 'import', r.sha256)
          ix.assets.push(a)
          // Listed in the index before the journal lets go of it, so a crash can't lose track of the copy.
          await s.saveIndex(domain, keyFor)
          res.refs[item.path] = protectedPath(a)
          res.copied++
        } finally {
          await updateJournal((j) => (j.pending = j.pending.filter((e) => e.object !== object))).catch(() => {})
        }
      } catch {
        res.failed.push(item.path)
      }
    }
  } finally {
    imports.delete(id)
    res.stopped = abort.signal.aborted
    notify()
    finish()
  }
  return res
}

/**
 * Exact duplicates among the accessible Library items (locked areas are never read). Only items
 * sharing a size are hashed; hashes are saved in each item's own index, so a protected area's
 * fingerprints stay encrypted. `scope` limits results to groups that include one of those items.
 */
export async function findDuplicates(scope: string[] | null, signal: AbortSignal, onProgress: (done: number, total: number) => void): Promise<DuplicateGroup[]> {
  const s = await currentLibrary()
  if (!s) return []
  const all = s.openIndexes().flatMap((ix) => ix.assets.map((a) => ({ ix, a })))
  const sizes = duplicateSizes(all.map((x) => x.a))
  const scopeSet = scope ? new Set(scope) : undefined
  const scopeSizes = scopeSet ? new Set(all.filter((x) => scopeSet.has(x.a.id)).map((x) => x.a.size)) : null
  const todo = all.filter((x) => sizes.has(x.a.size) && (!scopeSizes || scopeSizes.has(x.a.size)))
  const total = todo.reduce((n, x) => n + (x.a.sha256 ? 0 : x.a.size), 0)
  let done = 0
  const changed = new Set<string | null>()
  let last = 0
  try {
    for (const { ix, a } of todo) {
      if (signal.aborted) break
      const before = a.sha256
      const ok = await ensureHash(s, a, signal, (n) => {
        done += n
        if (Date.now() - last > 250) {
          last = Date.now()
          onProgress(done, total)
        }
      }).catch(() => false)
      if (ok && a.sha256 !== before) changed.add(ix.domain)
    }
  } finally {
    await saveChanged(s, [...changed])
  }
  onProgress(total, total)
  return signal.aborted ? [] : duplicateGroups(all.map((x) => x.a), scopeSet)
}

/**
 * Hashes the Library already recorded for these items (open areas only; a locked area has no open index).
 * Nothing is read or computed, so protected content is never hashed for project scans.
 */
export async function libraryHashes(assetIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const s = await currentLibrary()
  if (!s) return out
  const want = new Set(assetIds)
  for (const ix of s.openIndexes()) for (const a of ix.assets) if (want.has(a.id) && a.sha256 && !a.missing) out.set(a.id, a.sha256)
  return out
}

/** Loudness numbers from the Library's analysis for the pre-export check (main only; the window never gets the analysis). Open areas only. */
export async function libraryLoudness(assetIds: string[]): Promise<Record<string, { lufs: number | null; peak: number | null; silent?: boolean }>> {
  const out: Record<string, { lufs: number | null; peak: number | null; silent?: boolean }> = {}
  const s = await currentLibrary()
  if (!s) return out
  const want = new Set(assetIds.slice(0, 500))
  for (const ix of s.openIndexes())
    for (const a of ix.assets) {
      const l = want.has(a.id) ? a.analysis?.loudness : undefined
      if (l) out[a.id] = { lufs: l.lufs, peak: l.peak, ...(a.analysis?.silent ? { silent: true } : {}) }
    }
  return out
}

/**
 * The speech transcript of one Library item as SRT, for "Add captions". Items in a protected area never give one
 * (their transcripts stay inside their own encrypted index; protected captions are deferred and fail closed).
 */
export async function libraryTranscriptSrt(
  assetId: string
): Promise<{ srt: string; name: string; source: string; lang: string; by: string } | { error: string }> {
  const s = await currentLibrary()
  if (!s) return { error: 'The Library is not open.' }
  for (const ix of s.openIndexes())
    for (const a of ix.assets) {
      if (a.id !== assetId) continue
      if (ix.domain) return { error: 'Captions are not available for protected items yet.' }
      const t = a.analysis?.transcript
      if (!t?.segments.length) return { error: 'This item has no speech transcript yet. Turn on speech analysis, then analyse it again.' }
      const srt = toSrt(captionCues(t.segments))
      if (!srt) return { error: 'There is no readable speech in this item.' }
      return { srt, name: a.title || a.originalName || 'Captions', source: a.analysis?.source ?? '', lang: t.lang, by: t.by }
    }
  return { error: 'That item is not in the Library.' }
}

/** The raw transcript segments of one Library item, for the transcript panel. Protected items refuse (fail closed). */
export async function libraryTranscriptSegments(
  assetId: string
): Promise<{ segments: { start: number; end: number; text: string }[]; name: string; lang: string; by: string } | { error: string }> {
  const s = await currentLibrary()
  if (!s) return { error: 'The Library is not open.' }
  for (const ix of s.openIndexes())
    for (const a of ix.assets) {
      if (a.id !== assetId) continue
      if (ix.domain) return { error: 'Transcripts are not available for protected items yet.' }
      const t = a.analysis?.transcript
      if (!t?.segments.length) return { error: 'This item has no speech transcript yet. Turn on speech analysis, then analyse it again.' }
      return { segments: t.segments.map((g) => ({ start: g.start, end: g.end, text: g.text })), name: a.title || a.originalName || 'Transcript', lang: t.lang, by: t.by }
    }
  return { error: 'That item is not in the Library.' }
}

/** Current analysis `source` of Library items (for the "transcript changed" caption badge). Protected areas are never read. */
export async function libraryAnalysisSources(assetIds: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  const s = await currentLibrary()
  if (!s) return out
  const want = new Set(assetIds.slice(0, 500))
  for (const ix of s.openIndexes()) {
    if (ix.domain) continue
    for (const a of ix.assets) if (want.has(a.id) && a.analysis?.source) out[a.id] = a.analysis.source
  }
  return out
}

const pathHashes = new Map<string, string>()

/** Forgets fingerprints of project files (kept in memory only; on lock). */
export const forgetPathHashes = (): void => pathHashes.clear()

/**
 * Exact duplicates among files a project uses (by path), for "use one file for all of them".
 * Size first, then SHA-256; fingerprints are kept in memory for this session only.
 */
export async function findPathDuplicates(paths: string[], signal: AbortSignal): Promise<string[][]> {
  const unique = [...new Map(paths.map((p) => [p.toLowerCase(), p])).values()]
  const info = await Promise.all(unique.map(async (p) => ({ p, st: await stat(p).catch(() => null) })))
  const bySize = new Map<number, { p: string; key: string }[]>()
  for (const { p, st } of info) if (st?.isFile() && st.size > 0) bySize.set(st.size, [...(bySize.get(st.size) ?? []), { p, key: `${p}|${st.size}|${Math.round(st.mtimeMs)}` }])
  const groups = new Map<string, string[]>()
  for (const [size, list] of bySize) {
    if (list.length < 2) continue
    for (const { p, key } of list) {
      if (signal.aborted) return []
      let h = pathHashes.get(key)
      if (!h) {
        h = await hashFile(p, signal).catch(() => undefined)
        if (!h) continue
        pathHashes.set(key, h)
      }
      const g = `${size}|${h}`
      groups.set(g, [...(groups.get(g) ?? []), p])
    }
  }
  return [...groups.values()].filter((g) => g.length > 1)
}
