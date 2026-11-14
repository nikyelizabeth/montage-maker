import { rm } from 'node:fs/promises'
import { areasInside, AUTO_LOCK_MINUTES, contentDomain, isObjectName, nextProtectedLabel, type AutoLock, type DomainStub, type ImportProgress } from '../../shared/library'
import { secretLength, wipingSecrets, type SecretInput } from '../../shared/secretBytes'
import type { DomainKey } from '../chunked'
import { keyring } from '../keyring'
import { clearStaging, closeReaders, isClosing, setClosing, stagedCount } from './access'
import { indexGuard } from './commit'
import { readJournal, recoverJournal, writeJournal, type ImportJournal } from './journal'
import { currentLibrary, notify, requestIndexing, setProtectionSource, startImport, stopImportsInto } from './service'
import { LibraryStore } from './store'
import { finishMoves } from './transfer'

/**
 * Protected folders (spec 19 B). The shared password opens every folder protected with it; a folder
 * with its own password is a separate area that no other password opens, not even the one of the
 * folder it sits in. Key wraps and neutral labels sit in library.json; real names, files and metadata
 * are only in each area's encrypted index. Nothing here moves or encrypts existing items.
 */

const keyFor = (d: string): DomainKey | null => keyring.handleFor(d, 'area')
const interrupted = new Map<string, ImportJournal['interrupted']>()

/** What the rest of the app does when areas lock. */
export interface LockHooks {
  /** First of all: the window stops playback and drops protected pictures and previews. */
  locking: (domains: string[]) => void
  /** Pauses jobs reading any of these Library items or saving into these areas; resolves once none of them is still running. */
  pauseJobs: (assetIds: Set<string>, domains: Set<string>) => Promise<void>
  /** Jobs paused because an area they read is locked. */
  waitingJobs: () => number
}

let hooks: LockHooks = { locking: () => {}, pauseJobs: async () => {}, waitingJobs: () => 0 }

export function setLockHooks(h: LockHooks): void {
  hooks = h
}

setProtectionSource(() => ({
  interrupted: [...interrupted.values()].flat().map((e) => e.source),
  staged: stagedCount(),
  closing: isClosing(),
  waitingJobs: hooks.waitingJobs()
}))

async function library(): Promise<LibraryStore> {
  const s = await currentLibrary()
  if (!s) throw new Error('Create the Library first.')
  return s
}

function area(s: LibraryStore, domain: string | null): DomainStub {
  const id = domain ?? s.manifest.sharedDomain
  if (!id) throw new Error('Protected folders have no password yet.')
  const d = s.manifest.domains.find((x) => x.id === id)
  if (!d) throw new Error('That protected folder no longer exists.')
  return d
}

export const MIN_PASSWORD = 8

function checkPassword(pw: SecretInput): void {
  if (secretLength(pw) < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`)
}

const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, 120)

/** Sets the shared password (once). The recovery key, when asked for, is returned only here. */
export function setupShared(password: SecretInput, recovery: boolean): Promise<{ recoveryKey?: string }> {
  return wipingSecrets([password], () => setupSharedWith(password, recovery))
}

async function setupSharedWith(password: SecretInput, recovery: boolean): Promise<{ recoveryKey?: string }> {
  const s = await library()
  if (s.manifest.sharedDomain) throw new Error('Protected folders already have a password.')
  checkPassword(password)
  const { record, recoveryKey } = await keyring.create('library', password, { recovery })
  await s.loadIndex(record.id, keyFor)
  await s.saveIndex(record.id, keyFor)
  s.manifest.domains.push({ id: record.id, label: 'Protected folders', visibleName: false, record })
  s.manifest.sharedDomain = record.id
  if (s.manifest.mode === 'plain') s.manifest.mode = 'mixed'
  await s.saveManifest()
  notify()
  return { recoveryKey }
}

function needsParent(s: LibraryStore, d: DomainStub): void {
  if (d.record.parent && !keyring.isUnlocked(d.record.parent, 'area')) throw new Error('Unlock the protected folder it is in first.')
  // In an encrypted Library every folder sits inside it, even one with its own password at the top.
  const root = s.rootDomain
  if (root && d.id !== root && !keyring.isUnlocked(root, 'area')) throw new Error('Unlock the Library first.')
}

/** Opens an area (the shared password when `domain` is null). Returns false for a wrong password. */
export function unlockArea(domain: string | null, password: SecretInput): Promise<boolean> {
  return wipingSecrets([password], () => unlockAreaWith(domain, password))
}

async function unlockAreaWith(domain: string | null, password: SecretInput): Promise<boolean> {
  const s = await library()
  const d = area(s, domain)
  needsParent(s, d)
  if (!(await keyring.unlock(d.record, password))) return false
  await opened(s, d.id)
  return true
}

/** Opens with the recovery key and sets a new password (the recovery key stays valid). */
export function recoverArea(domain: string | null, recoveryKey: string, next: SecretInput): Promise<boolean> {
  return wipingSecrets([next], () => recoverAreaWith(domain, recoveryKey, next))
}

async function recoverAreaWith(domain: string | null, recoveryKey: string, next: SecretInput): Promise<boolean> {
  const s = await library()
  const d = area(s, domain)
  checkPassword(next)
  needsParent(s, d)
  const rec = await keyring.recover(d.record, recoveryKey, next)
  if (!rec) return false
  d.record = rec
  await s.saveManifest()
  await opened(s, d.id)
  return true
}

/** A new password for an area; its files are not re-encrypted (the same key is wrapped again). */
export function changeAreaPassword(domain: string | null, current: SecretInput, next: SecretInput): Promise<boolean> {
  return wipingSecrets([current, next], () => changeAreaPasswordWith(domain, current, next))
}

async function changeAreaPasswordWith(domain: string | null, current: SecretInput, next: SecretInput): Promise<boolean> {
  const s = await library()
  const d = area(s, domain)
  checkPassword(next)
  const rec = await keyring.changePassword(d.record, current, next)
  if (!rec) return false
  d.record = rec
  await s.saveManifest()
  notify()
  return true
}

/** A new recovery key for an unlocked area, shown once; an earlier one stops working. */
export async function newRecoveryKey(domain: string | null): Promise<string> {
  const s = await library()
  const d = area(s, domain)
  if (!keyring.isUnlocked(d.id, 'area')) throw new Error('Unlock it first.')
  const { record, recoveryKey } = await keyring.setRecovery(d.record)
  d.record = record
  await s.saveManifest()
  notify()
  return recoveryKey
}

/**
 * After unlocking: loads the area's index and finishes off an interrupted import. Copies the index
 * doesn't list are set aside with removed items (not deleted) and their originals are offered for
 * "Import again".
 */
async function opened(s: LibraryStore, domain: string): Promise<void> {
  lastOpened = Date.now()
  const ix = await s.loadIndex(domain, keyFor)
  const key = keyring.handleFor(domain, 'area')!
  let j = await readJournal(s.root, domain, key)
  if (j.pending.length) {
    // A move or copy may have finished into another area's index.
    const listed = new Set([ix, ...s.openIndexes()].flatMap((x) => x.assets.flatMap((a) => (a.storage.type === 'object' ? [a.storage.object] : []))))
    const r = recoverJournal(j, listed)
    for (const o of r.orphans) {
      if (!isObjectName(o)) continue
      await rm(`${s.objectPath(o)}.part`, { force: true }).catch(() => {})
      await s.moveToRemoved(o).catch(() => {})
    }
    j = r.journal
    await writeJournal(s.root, domain, key, j)
  }
  if (j.interrupted.length) interrupted.set(domain, j.interrupted)
  else interrupted.delete(domain)
  await finishMoves()
  notify()
  // Items of the area that were waiting for analysis can go on now.
  requestIndexing()
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/**
 * Locks areas and every area inside them. In order: the window drops protected media; nothing new
 * is opened in them; open streams close; imports stop (files not imported yet are kept for "Import
 * again"); jobs reading them pause and their processes end; then the keys are zeroed and temporary
 * decrypted copies removed. Until all that is done the status says the lock is still closing.
 */
export async function lockAreas(ids: string[]): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  const all = [...new Set(ids.flatMap((id) => [id, ...areasInside(id, s.manifest.domains)]))].filter((id) => keyring.isUnlocked(id, 'area'))
  if (!all.length) return
  const assets = new Set(all.flatMap((d) => s.index(d)?.assets.map((a) => a.id) ?? []))
  setClosing(all, true)
  notify()
  try {
    hooks.locking(all)
    await closeReaders(all)
    await stopImportsInto(all)
    await Promise.race([hooks.pauseJobs(assets, new Set(all)), sleep(30_000)])
  } finally {
    keyring.lock(all)
    for (const d of all) await clearStaging(d).catch(() => {})
    setClosing(all, false)
    notify()
  }
}

/** Locks every protected folder of the Library. */
export async function lockAllAreas(): Promise<void> {
  const s = await currentLibrary()
  if (s) await lockAreas(s.manifest.domains.map((d) => d.id))
}

/**
 * Whatever locked them (lockAreas, the app's lock, quitting): imports stop, streams close, the
 * index is forgotten and temporary decrypted copies are removed.
 */
keyring.onLock((ids) => {
  // Analysis still running on an item of a locked area must not write its result.
  indexGuard.invalidate()
  void stopImportsInto(ids, 0)
  void closeReaders(ids)
  for (const id of ids) interrupted.delete(id)
  void (async () => {
    const s = await currentLibrary()
    for (const id of ids) {
      s?.unloadIndex(id)
      await clearStaging(id)
    }
    notify()
  })()
})

/**
 * A new folder protected with the shared password. Outside the protected area it's listed only
 * under a neutral label ("Protected folder 2"); its real name is in the area's encrypted index.
 */
export async function createProtectedFolder(name: string, parent: string | null): Promise<string> {
  const s = await library()
  if (s.rootDomain) throw new Error('Everything in this Library is encrypted with its password already; use New folder.')
  const domain = area(s, null).id
  if (!keyring.isUnlocked(domain, 'area')) throw new Error('Unlock protected folders first.')
  const clean = cleanName(name)
  if (!clean) throw new Error('Give the folder a name.')
  const where = parent ? contentDomain(parent, s.openIndexes()) : null
  if (where === undefined) throw new Error('That folder is locked or no longer exists.')
  if (where !== null) throw new Error('Folders inside a protected folder are protected already. Use New subfolder there, or give the new folder its own password.')
  const plain = s.index(null)!
  const inner = s.index(domain)!
  const id = LibraryStore.newId()
  const createdAt = new Date().toISOString()
  inner.folders.push({ id, name: clean, parent, protection: 'shared', domain, createdAt })
  plain.folders.push({ id, name: nextProtectedLabel(usedLabels(s)), parent, protection: 'shared', domain, createdAt })
  await s.saveIndex(domain, keyFor)
  await s.saveIndex(null)
  notify()
  return id
}

/** Neutral names already shown somewhere, so a new one doesn't repeat them. */
function usedLabels(s: LibraryStore): string[] {
  return [...s.manifest.domains.map((d) => d.label), ...s.openIndexes().flatMap((ix) => ix.folders.filter((f) => f.domain).map((f) => (ix.domain === f.domain ? '' : f.name)))]
}

/**
 * A folder with its own password, at the top level or inside any unlocked folder (a child is never
 * weaker than its parent: this is the strongest choice anywhere). Its key is separate; unlocking the
 * folder around it never opens it. The folder around it lists it only under a neutral label.
 */
export function createSeparateFolder(name: string, parent: string | null, password: SecretInput, recovery: boolean): Promise<{ id: string; recoveryKey?: string }> {
  return wipingSecrets([password], () => createSeparateFolderWith(name, parent, password, recovery))
}

async function createSeparateFolderWith(name: string, parent: string | null, password: SecretInput, recovery: boolean): Promise<{ id: string; recoveryKey?: string }> {
  const s = await library()
  checkPassword(password)
  const clean = cleanName(name)
  if (!clean) throw new Error('Give the folder a name.')
  const holderDomain = contentDomain(parent, s.openIndexes(), s.rootDomain)
  if (holderDomain === undefined) throw new Error('That folder is locked or no longer exists.')
  const holder = s.index(holderDomain)
  if (!holder || (holderDomain && !keyring.isUnlocked(holderDomain, 'area'))) throw new Error('Unlock the folder it goes in first.')
  const { record, recoveryKey } = await keyring.create('folder', password, { parent: holderDomain, recovery })
  const label = nextProtectedLabel(usedLabels(s))
  const id = LibraryStore.newId()
  const createdAt = new Date().toISOString()
  // The area is recorded first: if anything after fails, nothing points at a key that isn't stored.
  s.manifest.domains.push({ id: record.id, label, visibleName: false, record })
  if (s.manifest.mode === 'plain') s.manifest.mode = 'mixed'
  await s.saveManifest()
  const own = await s.loadIndex(record.id, keyFor)
  own.folders.push({ id, name: clean, parent, protection: 'separate', domain: record.id, createdAt })
  await s.saveIndex(record.id, keyFor)
  holder.folders.push({ id, name: label, parent, protection: 'separate', domain: record.id, createdAt })
  await s.saveIndex(holderDomain, keyFor)
  notify()
  return { id, recoveryKey }
}

/** Strict mode: nothing that needs a temporary decrypted copy runs for protected items. */
export async function setStrict(on: boolean): Promise<void> {
  const s = await library()
  s.manifest.strict = on
  await s.saveManifest()
  if (on) await clearStaging()
  notify()
}

export async function setAutoLock(a: AutoLock): Promise<void> {
  const s = await library()
  s.manifest.autoLock = { idleMinutes: AUTO_LOCK_MINUTES.includes(a.idleMinutes) ? a.idleMinutes : 15, onSleep: !!a.onSleep }
  await s.saveManifest()
  notify()
}

const anyOpen = (s: LibraryStore): boolean => s.manifest.domains.some((d) => keyring.isUnlocked(d.id, 'area'))
/** Unlocking counts as using the app, so a folder never locks again right after it was opened. */
let lastOpened = 0

/** Locks every protected folder after the chosen minutes without using the app. */
export function startAutoLock(lastActivity: () => number): void {
  setInterval(() => {
    void currentLibrary().then((s) => {
      const m = s?.manifest.autoLock.idleMinutes ?? 0
      const idle = Date.now() - Math.max(lastActivity(), lastOpened)
      if (s && m > 0 && !isClosing() && anyOpen(s) && idle > m * 60_000) void lockAllAreas()
    })
  }, 15_000)
}

/** The computer is going to sleep or its session was locked. */
export async function lockForSleep(): Promise<void> {
  const s = await currentLibrary()
  if (s?.manifest.autoLock.onSleep && anyOpen(s)) await lockAllAreas()
}

/** Imports the files of an interrupted import again (as encrypted copies into the same folders). */
export async function importInterruptedAgain(onProgress: (p: ImportProgress) => void): Promise<number[]> {
  const s = await library()
  const ids: number[] = []
  for (const [domain, list] of [...interrupted]) {
    if (!keyring.isUnlocked(domain, 'area')) continue
    const byFolder = new Map<string | null, string[]>()
    for (const e of list) byFolder.set(e.folderId, [...(byFolder.get(e.folderId) ?? []), e.source])
    await dismissInterrupted(s, domain)
    for (const [folderId, sources] of byFolder) ids.push(await startImport(sources, 'copy', folderId, false, 'import', onProgress, 'skip'))
  }
  return ids
}

async function dismissInterrupted(s: LibraryStore, domain: string): Promise<void> {
  const key = keyring.handleFor(domain, 'area')
  if (!key) return
  const j = await readJournal(s.root, domain, key)
  j.interrupted = []
  await writeJournal(s.root, domain, key, j)
  interrupted.delete(domain)
  notify()
}

/** Forgets the "Import again" list (the originals were never touched). */
export async function dismissAllInterrupted(): Promise<void> {
  const s = await library()
  for (const domain of [...interrupted.keys()]) await dismissInterrupted(s, domain)
}
