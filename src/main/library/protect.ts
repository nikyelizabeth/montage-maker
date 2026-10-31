import { rm } from 'node:fs/promises'
import { contentDomain, type ImportProgress } from '../../shared/library'
import { keyring } from '../keyring'
import { clearStaging, stagedCount } from './access'
import { readJournal, recoverJournal, writeJournal, type ImportJournal } from './journal'
import { cancelImportsInto, currentLibrary, notify, setProtectionSource, startImport } from './service'
import { LibraryStore } from './store'

/**
 * Shared-password protected folders (spec 19 B): one password opens every folder protected with
 * it. The key wrap and a neutral label sit in library.json; the folders' real names, files and
 * metadata are only in that area's encrypted index. Nothing here moves or encrypts existing items.
 */

const keyFor = (d: string): Buffer | null => keyring.keyFor(d)
const interrupted = new Map<string, ImportJournal['interrupted']>()

setProtectionSource(() => ({ interrupted: [...interrupted.values()].flat().map((e) => e.source), staged: stagedCount() }))

async function library(): Promise<LibraryStore> {
  const s = await currentLibrary()
  if (!s) throw new Error('Create the Library first.')
  return s
}

function sharedStub(s: LibraryStore): { id: string; stub: LibraryStore['manifest']['domains'][number] } {
  const id = s.manifest.sharedDomain
  const stub = id ? s.manifest.domains.find((d) => d.id === id) : undefined
  if (!id || !stub) throw new Error('Protected folders have no password yet.')
  return { id, stub }
}

export const MIN_PASSWORD = 8

/** Sets the shared password (once). The recovery key, when asked for, is returned only here. */
export async function setupShared(password: string, recovery: boolean): Promise<{ recoveryKey?: string }> {
  const s = await library()
  if (s.manifest.sharedDomain) throw new Error('Protected folders already have a password.')
  if (password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`)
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

/** Opens the shared-password folders. Returns false for a wrong password. */
export async function unlockShared(password: string): Promise<boolean> {
  const s = await library()
  const { id, stub } = sharedStub(s)
  if (!(await keyring.unlock(stub.record, password))) return false
  await opened(s, id)
  return true
}

/** Opens with the recovery key and sets a new password (the recovery key stays valid). */
export async function recoverShared(recoveryKey: string, next: string): Promise<boolean> {
  const s = await library()
  const { id, stub } = sharedStub(s)
  if (next.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`)
  const rec = await keyring.recover(stub.record, recoveryKey, next)
  if (!rec) return false
  stub.record = rec
  await s.saveManifest()
  await opened(s, id)
  return true
}

/**
 * After unlocking: loads the area's index and finishes off an interrupted import. Copies the index
 * doesn't list are set aside with removed items (not deleted) and their originals are offered for
 * "Import again".
 */
async function opened(s: LibraryStore, domain: string): Promise<void> {
  const ix = await s.loadIndex(domain, keyFor)
  const key = keyring.keyFor(domain)!
  let j = await readJournal(s.root, domain, key)
  if (j.pending.length) {
    const listed = new Set(ix.assets.flatMap((a) => (a.storage.type === 'object' ? [a.storage.object] : [])))
    const r = recoverJournal(j, listed)
    for (const o of r.orphans) {
      await rm(`${s.objectPath(o)}.part`, { force: true }).catch(() => {})
      await s.moveToRemoved(o).catch(() => {})
    }
    j = r.journal
    await writeJournal(s.root, domain, key, j)
  }
  if (j.interrupted.length) interrupted.set(domain, j.interrupted)
  else interrupted.delete(domain)
  notify()
}

export async function lockShared(): Promise<void> {
  const id = (await currentLibrary())?.manifest.sharedDomain
  if (id) keyring.lock([id])
}

/**
 * Locking an area stops imports into it, forgets its index, and removes its temporary decrypted
 * copies. Previews reading it fail from then on: the key is gone.
 */
keyring.onLock((ids) => {
  cancelImportsInto(ids)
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
  const { id: domain } = sharedStub(s)
  if (!keyring.isUnlocked(domain)) throw new Error('Unlock protected folders first.')
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 120)
  if (!clean) throw new Error('Give the folder a name.')
  const where = parent ? contentDomain(parent, s.openIndexes()) : null
  if (where === undefined) throw new Error('That folder is locked or no longer exists.')
  if (where !== null) throw new Error('Folders inside a protected folder are protected already. Use New folder there.')
  const plain = s.index(null)!
  const inner = s.index(domain)!
  const count = plain.folders.filter((f) => f.domain === domain && f.protection === 'shared').length
  const id = LibraryStore.newId()
  const createdAt = new Date().toISOString()
  inner.folders.push({ id, name: clean, parent, protection: 'shared', domain, createdAt })
  plain.folders.push({ id, name: count ? `Protected folder ${count + 1}` : 'Protected folder', parent, protection: 'shared', domain, createdAt })
  await s.saveIndex(domain, keyFor)
  await s.saveIndex(null)
  notify()
  return id
}

/** Strict mode: nothing that needs a temporary decrypted copy runs for protected items. */
export async function setStrict(on: boolean): Promise<void> {
  const s = await library()
  s.manifest.strict = on
  await s.saveManifest()
  if (on) await clearStaging()
  notify()
}

/** Imports the files of an interrupted import again (as encrypted copies into the same folders). */
export async function importInterruptedAgain(onProgress: (p: ImportProgress) => void): Promise<number[]> {
  const s = await library()
  const ids: number[] = []
  for (const [domain, list] of [...interrupted]) {
    if (!keyring.isUnlocked(domain)) continue
    const byFolder = new Map<string | null, string[]>()
    for (const e of list) byFolder.set(e.folderId, [...(byFolder.get(e.folderId) ?? []), e.source])
    await dismissInterrupted(s, domain)
    for (const [folderId, sources] of byFolder) ids.push(await startImport(sources, 'copy', folderId, false, 'import', onProgress, 'skip'))
  }
  return ids
}

async function dismissInterrupted(s: LibraryStore, domain: string): Promise<void> {
  const key = keyring.keyFor(domain)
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
