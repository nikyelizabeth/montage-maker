/**
 * Plain-Library combine engine (no Jobs / Electron). Source indexes are never written.
 * Protected Libraries are refused — see task report MISSING for unlock-without-switch.
 */
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import {
  dropDerived,
  extOfName,
  type Asset,
  type Collection,
  type DomainIndex,
  type Folder
} from '../../shared/library'
import type { SmartCollection } from '../../shared/smart'
import { samePath } from '../../shared/projectName'
import { copyVerified, hashFile } from './copy'
import { LibraryStore } from './store'

export type CombineHow = 'reference' | 'copy'

export interface CombineReport {
  addedIds: string[]
  duplicates: number
  foldersAdded: number
  collectionsAdded: number
  smartAdded: number
  sourceRoot: string
  destRoot: string
}

/** Unique folder/collection/smart name when the destination already has that name under the same parent. */
export function uniqueName(existing: string[], want: string): string {
  if (!existing.includes(want)) return want
  let n = 2
  while (existing.includes(`${want} (${n})`)) n += 1
  return `${want} (${n})`
}

export function assertPlainLibrary(store: LibraryStore, label: string): void {
  if (store.manifest.domains.length > 0 || store.manifest.mode !== 'plain') {
    throw new Error(
      `${label} has protected areas. Combine only works between unlocked plain Libraries for now; unlock-and-combine for protected Libraries is not available yet.`
    )
  }
}

function sourceFile(s: LibraryStore, a: Asset): string | null {
  if (a.storage.type === 'reference') return a.storage.path
  if (a.storage.encrypted) return null
  return s.objectPath(a.storage.object)
}

async function isDuplicate(dest: DomainIndex, size: number, sha256: string | undefined, file: string | null, signal: AbortSignal): Promise<boolean> {
  if (!sha256 && file) {
    try {
      sha256 = await hashFile(file, signal)
    } catch {
      return false
    }
  }
  if (!sha256) return false
  for (const a of dest.assets) {
    if (a.size === size && a.sha256 === sha256) return true
  }
  return false
}

/** Build parent-before-child folder order. */
export function folderOrder(folders: Folder[]): Folder[] {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const out: Folder[] = []
  const seen = new Set<string>()
  const visit = (id: string): void => {
    if (seen.has(id)) return
    const f = byId.get(id)
    if (!f) return
    if (f.parent) visit(f.parent)
    seen.add(id)
    out.push(f)
  }
  for (const f of folders) visit(f.id)
  return out
}

/**
 * Core combine: copies organisation + items from source into dest. Source indexes are never written.
 */
export async function runCombineInto(
  source: LibraryStore,
  dest: LibraryStore,
  how: CombineHow,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void
): Promise<CombineReport> {
  assertPlainLibrary(source, 'The source Library')
  assertPlainLibrary(dest, 'The destination Library')
  if (samePath(source.root, dest.root)) throw new Error('Choose two different Library folders.')

  const srcIx = source.index(null)
  const dstIx = dest.index(null)
  if (!srcIx || !dstIx) throw new Error('Both Libraries must be open.')

  const folderMap = new Map<string, string | null>()
  let foldersAdded = 0
  for (const f of folderOrder(srcIx.folders.filter((x) => x.protection === 'none' || x.protection === 'inherit'))) {
    if (signal.aborted) throw new Error('Cancelled.')
    const parentNew = f.parent ? folderMap.get(f.parent) : null
    if (f.parent && parentNew === undefined) continue
    const siblings = dstIx.folders.filter((x) => x.parent === (parentNew ?? null)).map((x) => x.name)
    const name = uniqueName(siblings, f.name)
    const id = LibraryStore.newId()
    dstIx.folders.push({
      id,
      name,
      parent: parentNew ?? null,
      protection: 'none',
      domain: null,
      createdAt: new Date().toISOString()
    })
    folderMap.set(f.id, id)
    foldersAdded += 1
  }
  await dest.saveIndex(null)

  const assets = srcIx.assets.filter((a) => !a.missing)
  const total = assets.length
  let done = 0
  let duplicates = 0
  const addedIds: string[] = []
  const assetMap = new Map<string, string>()

  for (const a of assets) {
    if (signal.aborted) throw new Error('Cancelled.')
    const file = sourceFile(source, a)
    if (a.storage.type === 'object' && a.storage.encrypted) {
      throw new Error('The source Library has protected items that cannot be combined safely yet.')
    }
    if (await isDuplicate(dstIx, a.size, a.sha256, file, signal)) {
      duplicates += 1
      done += 1
      onProgress(done, total)
      continue
    }

    const folderId = a.folderId ? (folderMap.get(a.folderId) ?? null) : null
    let next: Asset

    if (how === 'reference' && a.storage.type === 'reference' && file) {
      next = {
        ...structuredClone(a),
        id: randomUUID(),
        folderId,
        importedAt: new Date().toISOString(),
        prep: 'queued',
        version: 1
      }
      dropDerived(next)
    } else {
      if (!file || !existsSync(file)) {
        done += 1
        onProgress(done, total)
        continue
      }
      const object = LibraryStore.newObjectName(extOfName(a.originalName))
      const dst = dest.objectPath(object)
      const r = await copyVerified(file, dst, { signal })
      next = {
        ...structuredClone(a),
        id: randomUUID(),
        storage: { type: 'object', object, encrypted: false },
        folderId,
        size: r.size,
        sha256: r.sha256,
        importedAt: new Date().toISOString(),
        prep: 'queued',
        version: 1
      }
      dropDerived(next)
    }

    dstIx.assets.push(next)
    addedIds.push(next.id)
    assetMap.set(a.id, next.id)
    await dest.saveIndex(null)
    done += 1
    onProgress(done, total)
  }

  let collectionsAdded = 0
  for (const c of srcIx.collections) {
    if (signal.aborted) throw new Error('Cancelled.')
    const mapped = c.assetIds.map((id) => assetMap.get(id)).filter((id): id is string => !!id)
    if (mapped.length === 0) continue
    const name = uniqueName(
      dstIx.collections.map((x) => x.name),
      c.name
    )
    const col: Collection = { id: LibraryStore.newId(), name, assetIds: mapped, createdAt: new Date().toISOString() }
    dstIx.collections.push(col)
    collectionsAdded += 1
  }

  let smartAdded = 0
  const srcSmart = srcIx.smartCollections ?? []
  const dstSmart = dstIx.smartCollections ?? (dstIx.smartCollections = [])
  for (const s of srcSmart) {
    if (signal.aborted) throw new Error('Cancelled.')
    const name = uniqueName(
      dstSmart.map((x) => x.name),
      s.name
    )
    const copy: SmartCollection = {
      ...structuredClone(s),
      id: LibraryStore.newId(),
      name,
      createdAt: new Date().toISOString()
    }
    dstSmart.push(copy)
    smartAdded += 1
  }
  await dest.saveIndex(null)

  return {
    addedIds,
    duplicates,
    foldersAdded,
    collectionsAdded,
    smartAdded,
    sourceRoot: source.root,
    destRoot: dest.root
  }
}
