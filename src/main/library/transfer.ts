import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import {
  contentDomain,
  dropDerived,
  extOfName,
  nextProtectedLabel,
  organizeForEncrypted,
  organizeForMixed,
  planTransferOf,
  sourceAfterTransfer,
  transferAction,
  type Asset,
  type DomainIndex,
  type ModePlan,
  type TransferPlan,
  type TransferProgress,
  type TransferResult
} from '../../shared/library'
import type { DomainKey } from '../chunked'
import { keyring } from '../keyring'
import { forgetProxies } from '../proxies'
import { forgetThumbnail } from '../thumbs'
import { freeBytes } from '../work'
import { indexGuard } from './commit'
import { copyVerified, decryptVerified, encryptVerified, reencryptVerified } from './copy'
import { readJournal, writeJournal } from './journal'
import { currentLibrary, lockableWork, notify, requestIndexing } from './service'
import { LibraryStore } from './store'

/**
 * Moving and copying items between protection areas (spec 21), and the whole-Library encryption mode
 * (spec 19 C). Every change of area makes a new verified copy first; the index entry follows (an item
 * moved keeps its id, so projects and collections still find it), and the old copy inside the Library
 * is set aside with removed items only afterwards. Files outside the Library are only ever read.
 */

const keyFor = (d: string): DomainKey | null => keyring.handleFor(d, 'area')
const keyForHex = (d: Buffer): DomainKey | null => keyring.handleFor(d.toString('hex'), 'area')

async function library(): Promise<LibraryStore> {
  const s = await currentLibrary()
  if (!s) throw new Error('There is no Library yet.')
  return s
}

function found(s: LibraryStore, ids: string[]): { ix: DomainIndex; a: Asset }[] {
  const want = new Set(ids)
  const seen = new Set<string>()
  const out: { ix: DomainIndex; a: Asset }[] = []
  // The entry an item was moving to comes first, so an interrupted move isn't copied twice.
  const indexes = s.openIndexes().filter((ix) => !ix.domain || keyring.isUnlocked(ix.domain, 'area'))
  for (const pass of [true, false]) {
    for (const ix of indexes) {
      for (const a of ix.assets) {
        if (!want.has(a.id) || seen.has(a.id) || !!a.moving !== pass) continue
        seen.add(a.id)
        out.push({ ix, a })
      }
    }
  }
  return out
}

function target(s: LibraryStore, folderId: string | null): string | null {
  const t = contentDomain(folderId, s.openIndexes(), s.rootDomain)
  if (t === undefined) throw new Error('That folder is locked or no longer exists.')
  if (t && !keyring.isUnlocked(t, 'area')) throw new Error('Unlock the destination first.')
  if (!s.index(t)) throw new Error('Unlock the destination first.')
  return t
}

export async function planTransfer(ids: string[], folderId: string | null, kind: 'move' | 'copy'): Promise<TransferPlan> {
  const s = await library()
  const to = target(s, folderId)
  const free = await freeBytes(s.root).catch(() => null)
  return planTransferOf(
    found(s, ids).map(({ ix, a }) => ({ a, domain: ix.domain })),
    to,
    kind,
    s.manifest.sharedDomain,
    free === null || !Number.isFinite(free) ? null : free
  )
}

/** The file holding an item's bytes now (a reference, or its copy inside the Library). */
const sourceFile = (s: LibraryStore, a: Asset): string => (a.storage.type === 'reference' ? a.storage.path : s.objectPath(a.storage.object))

/**
 * Makes the verified copy of one item in area `to` and lists it there. A move then takes the old entry
 * out of its index and sets its Library copy aside; a copy gets a new id and keeps the original.
 */
async function transferOne(
  s: LibraryStore,
  ix: DomainIndex,
  a: Asset,
  to: string | null,
  folderId: string | null,
  kind: 'move' | 'copy',
  signal: AbortSignal,
  onBytes: (n: number) => void
): Promise<void> {
  const from = ix.domain
  const act = transferAction(a, from, to, kind)
  const dstIx = s.index(to)
  if (!dstIx) throw new Error('Unlock the destination first.')
  if (act === 'folder') {
    a.folderId = folderId
    await s.saveIndex(from, keyFor)
    return
  }
  if (a.missing) throw new Error('The file is missing.')
  const src = sourceFile(s, a)
  const object = LibraryStore.newObjectName(to ? '' : extOfName(a.originalName))
  const dst = s.objectPath(object)
  // An unencrypted destination is tracked in the source area's journal, so a crash can't leave a decrypted copy nobody lists.
  const jd = to ?? from
  const journal = jd ? await readJournal(s.root, jd, keyring.handleFor(jd, 'area')!) : null
  const updateJournal = async (fn: (j: NonNullable<typeof journal>) => void): Promise<void> => {
    if (!jd || !journal) return
    const key = keyring.handleFor(jd, 'area')
    if (!key) throw new Error('A folder involved was locked.')
    fn(journal)
    await writeJournal(s.root, jd, key, journal)
  }
  await updateJournal((j) => j.pending.push({ object, source: src, folderId, transfer: true }))
  try {
    const opts = { signal, onBytes }
    const key = to ? keyring.handleFor(to, 'area') : null
    if (to && !key) throw new Error('The destination was locked.')
    const r =
      act === 'encrypt'
        ? await encryptVerified(src, dst, key!, to!, keyForHex, opts)
        : act === 'reencrypt'
          ? await reencryptVerified(src, dst, key!, to!, keyForHex, opts)
          : act === 'decrypt'
            ? await decryptVerified(src, dst, keyForHex, opts)
            : await copyVerified(src, dst, opts)
    if (a.storage.type === 'object' && a.sha256 && a.sha256 !== r.sha256) throw new Error('The copy did not match the item (it may be damaged).')
    const next: Asset = {
      ...structuredClone(a),
      id: kind === 'move' ? a.id : randomUUID(),
      storage: { type: 'object', object, encrypted: !!to },
      folderId,
      size: r.size,
      sha256: r.sha256,
      version: a.version + 1,
      prep: 'queued'
    }
    dropDerived(next)
    // The page address a download came from stays encrypted: it never goes into the unencrypted index.
    next.source = sourceAfterTransfer(a.source, to)
    if (!next.source) delete next.source
    if (!to && (from || a.plainCopy)) next.plainCopy = true
    if (kind === 'copy') next.importedAt = new Date().toISOString()
    if (kind === 'move') next.moving = { from }
    dstIx.assets.push(next)
    // Listed before the journal lets go of the copy, so a crash can't lose track of it.
    await s.saveIndex(to, keyFor)
    await updateJournal((j) => (j.pending = j.pending.filter((e) => e.object !== object)))
    if (kind === 'move') await finishMove(s, dstIx, next, a)
    // The old entry's analysis is gone with it; work still running on it must not write back. The new one is queued.
    indexGuard.invalidate([a.id])
    requestIndexing()
  } catch (err) {
    await updateJournal((j) => (j.pending = j.pending.filter((e) => e.object !== object))).catch(() => {})
    throw err
  }
}

/**
 * The second half of a move: the old entry leaves its index (with the uses it recorded, which only an
 * encrypted destination takes over), its Library copy is set aside, and caches made from it in plain
 * text are deleted when the item is now encrypted. `old` is that entry when the caller has it.
 */
async function finishMove(s: LibraryStore, dstIx: DomainIndex, next: Asset, old?: Asset): Promise<void> {
  const from = next.moving?.from ?? null
  const srcIx = s.index(from)
  if (!srcIx || (from && !keyring.isUnlocked(from, 'area'))) return
  const prev = old ?? srcIx.assets.find((a) => a.id === next.id)
  if (prev && srcIx !== dstIx) {
    // Embeddings don't follow the item (the new entry is embedded again in its own area): protecting must not
    // leave them in the plain file, nor unprotecting in the protected one. Idempotent, so a retry repeats it.
    await s.purgeVectors([from], [next.id], keyFor).catch(() => {})
    srcIx.assets =srcIx.assets.filter((a) => a !== prev)
    for (const r of srcIx.references) {
      if (!r.assetIds.includes(next.id)) continue
      r.assetIds = r.assetIds.filter((id) => id !== next.id)
      if (dstIx.domain) {
        const there = dstIx.references.find((x) => x.path.toLowerCase() === r.path.toLowerCase())
        if (there) there.assetIds = [...new Set([...there.assetIds, next.id])]
        else dstIx.references.push({ ...r, assetIds: [next.id] })
      }
    }
    srcIx.references = srcIx.references.filter((r) => r.assetIds.length)
    const recent = srcIx.recent.filter((r) => r.assetId === next.id)
    srcIx.recent = srcIx.recent.filter((r) => r.assetId !== next.id)
    dstIx.recent = [...recent, ...dstIx.recent.filter((r) => r.assetId !== next.id)].sort((a, b) => b.at.localeCompare(a.at))
    await s.saveIndex(from, keyFor)
    if (!from && dstIx.domain) {
      await forgetThumbnail(sourceFile(s, prev))
      await forgetProxies(sourceFile(s, prev))
    }
    if (prev.storage.type === 'object') await s.moveToRemoved(prev.storage.object).catch(() => {})
  }
  delete next.moving
  await s.saveIndex(dstIx.domain, keyFor)
}

/** Finishes moves an interruption left half done, once both areas are open (on opening and unlocking). */
export async function finishMoves(): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  for (const ix of s.openIndexes()) {
    if (ix.domain && !keyring.isUnlocked(ix.domain, 'area')) continue
    for (const a of ix.assets.filter((x) => x.moving)) {
      const from = a.moving!.from
      if (from && !keyring.isUnlocked(from, 'area')) continue
      await finishMove(s, ix, a).catch(() => {})
    }
  }
}

/** Moves or copies items into a folder, changing their protection where the folder's area differs. */
export async function runTransfer(ids: string[], folderId: string | null, kind: 'move' | 'copy', onProgress: (p: TransferProgress) => void): Promise<TransferResult> {
  const s = await library()
  await finishMoves()
  const to = target(s, folderId)
  const list = found(s, ids)
  const plan = planTransferOf(list.map(({ ix, a }) => ({ a, domain: ix.domain })), to, kind, s.manifest.sharedDomain, await freeBytes(s.root).catch(() => null))
  if (plan.short) throw new Error('There is not enough free space on the Library’s drive for this.')
  const res: TransferResult = { moved: 0, copied: 0, refiled: 0, failed: 0, stopped: false }
  const domains = [...new Set([to, ...list.map(({ ix }) => ix.domain)])]
  await lockableWork(domains, async (w) => {
    const p: TransferProgress = { done: 0, total: plan.bytes, items: 0, of: list.length }
    let last = 0
    for (const { ix, a } of list) {
      if (w.abort.signal.aborted) break
      try {
        const act = transferAction(a, ix.domain, to, kind)
        await transferOne(s, ix, a, to, folderId, kind, w.abort.signal, (n) => {
          p.done += n
          if (Date.now() - last > 250) {
            last = Date.now()
            onProgress({ ...p })
          }
        })
        if (act === 'folder') res.refiled++
        else if (kind === 'move') res.moved++
        else res.copied++
      } catch {
        res.failed++
      }
      p.items++
      onProgress({ ...p })
    }
    res.stopped = w.abort.signal.aborted
  })
  notify()
  return res
}

// ---------------------------------------------------------------------------------------------
// Whole-Library encryption (mode C).

export async function planEncryptLibrary(): Promise<ModePlan> {
  const s = await library()
  const shared = s.manifest.sharedDomain
  const plain = s.index(null)!
  const items = plain.assets
  const free = await freeBytes(s.root).catch(() => null)
  const plan = planTransferOf(items.map((a) => ({ a, domain: null })), shared, 'move', shared, free === null || !Number.isFinite(free) ? null : free)
  return {
    ready: !!shared && keyring.isUnlocked(shared, 'area'),
    items: items.length,
    references: items.filter((a) => a.storage.type === 'reference').length,
    plainCopies: items.filter((a) => a.storage.type === 'object').length,
    missing: plan.missing,
    bytes: plan.bytes,
    need: plan.need,
    free: plan.free,
    short: plan.short,
    folders: plain.folders.filter((f) => f.domain === null).length,
    collections: plain.collections.length,
    separate: s.manifest.domains.filter((d) => d.id !== shared).length
  }
}

/**
 * Encrypts the whole Library with the shared password: every item of the unencrypted index gets a
 * verified encrypted copy (moved, keeping its id), then folders, collections and uses follow and the
 * mode changes. Anything that fails (a missing file, a lock) leaves the Library mixed; running it
 * again continues. A sealed backup of library.json and the unencrypted index is taken first.
 */
export async function encryptLibrary(onProgress: (p: TransferProgress) => void): Promise<TransferResult> {
  const s = await library()
  const shared = s.manifest.sharedDomain
  if (!shared || !keyring.isUnlocked(shared, 'area')) throw new Error('Unlock protected folders (the shared password) first.')
  await finishMoves()
  const plan = await planEncryptLibrary()
  if (plan.short) throw new Error('There is not enough free space on the Library’s drive for this.')
  await s.backupSealed(shared, keyring.handleFor(shared, 'area')!)
  const plain = s.index(null)!
  const sharedIx = s.index(shared)!
  const res: TransferResult = { moved: 0, copied: 0, refiled: 0, failed: 0, stopped: false, done: false }
  await lockableWork([shared], async (w) => {
    const list = [...plain.assets]
    const p: TransferProgress = { done: 0, total: plan.bytes, items: 0, of: list.length }
    let last = 0
    for (const a of list) {
      if (w.abort.signal.aborted) break
      try {
        await transferOne(s, plain, a, shared, a.folderId, 'move', w.abort.signal, (n) => {
          p.done += n
          if (Date.now() - last > 250) {
            last = Date.now()
            onProgress({ ...p })
          }
        })
        res.moved++
      } catch {
        res.failed++
      }
      p.items++
      onProgress({ ...p })
    }
    res.stopped = w.abort.signal.aborted
    if (res.stopped || plain.assets.length || !keyring.isUnlocked(shared, 'area')) return
    organizeForEncrypted(plain, sharedIx, shared)
    await s.saveIndex(shared, keyFor)
    await s.clearPlainIndex()
    s.manifest.mode = 'encrypted'
    await s.saveManifest()
    res.done = true
  })
  notify()
  return res
}

/**
 * Back to mixed folders without decrypting anything: items not in a folder go into a new folder
 * encrypted with the shared password, and top-level folders get neutral entries in the unencrypted
 * index again. Unencrypted folders can then be made, and items moved there one confirmed step at a time.
 */
export async function leaveEncryptedMode(): Promise<void> {
  const s = await library()
  const shared = s.manifest.sharedDomain
  if (s.manifest.mode !== 'encrypted' || !shared) return
  if (!keyring.isUnlocked(shared, 'area')) throw new Error('Unlock the Library first.')
  await s.backupSealed(shared, keyring.handleFor(shared, 'area')!)
  const plain = s.index(null)!
  const sharedIx = s.index(shared)!
  const used = new Set([...s.manifest.domains.map((d) => d.label), ...plain.folders.map((f) => f.name)])
  organizeForMixed(sharedIx, plain, shared, () => {
    const l = nextProtectedLabel(used)
    used.add(l)
    return l
  }, randomUUID)
  await s.saveIndex(shared, keyFor)
  await s.saveIndex(null)
  s.manifest.mode = 'mixed'
  await s.saveManifest()
  notify()
}

// ---------------------------------------------------------------------------------------------
// A separate unencrypted destination: copies written to a normal folder, outside the Library.

function freeName(dir: string, name: string, taken: Set<string>): string {
  const ext = path.extname(name)
  const stem = path.basename(name, ext) || 'item'
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? `${stem}${ext}` : `${stem} (${n})${ext}`
    const full = path.join(dir, candidate)
    if (!taken.has(full.toLowerCase()) && !existsSync(full) && !existsSync(`${full}.part`)) {
      taken.add(full.toLowerCase())
      return full
    }
  }
}

/**
 * Writes unencrypted copies of items into `dir` under their original names (never replacing a file
 * there). They are not added to the Library. Each copy is verified before it gets its name.
 */
export async function saveUnencryptedCopies(ids: string[], dir: string, onProgress: (p: TransferProgress) => void): Promise<TransferResult> {
  const s = await library()
  const list = found(s, ids)
  const res: TransferResult = { moved: 0, copied: 0, refiled: 0, failed: 0, stopped: false }
  const taken = new Set<string>()
  await lockableWork([...new Set(list.map(({ ix }) => ix.domain))], async (w) => {
    const p: TransferProgress = { done: 0, total: list.reduce((n, { a }) => n + a.size, 0), items: 0, of: list.length }
    for (const { a } of list) {
      if (w.abort.signal.aborted) break
      try {
        const out = freeName(dir, a.originalName, taken)
        const opts = { signal: w.abort.signal, onBytes: (n: number) => (p.done += n) }
        const r =
          a.storage.type === 'object' && a.storage.encrypted ? await decryptVerified(sourceFile(s, a), out, keyForHex, opts) : await copyVerified(sourceFile(s, a), out, opts)
        if (a.storage.type === 'object' && a.sha256 && a.sha256 !== r.sha256) {
          await rm(out, { force: true })
          throw new Error('The copy did not match the item.')
        }
        res.copied++
      } catch {
        res.failed++
      }
      p.items++
      onProgress({ ...p })
    }
    res.stopped = w.abort.signal.aborted
  })
  return res
}
