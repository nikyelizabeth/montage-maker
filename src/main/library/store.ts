import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rename } from 'node:fs/promises'
import path from 'node:path'
import {
  emptyIndex,
  isDomainId,
  isObjectName,
  mergeIndexes,
  migrateIndex,
  migrateManifest,
  newManifest,
  type DomainIndex,
  type LibraryManifest,
  type LibraryMode,
  type LibraryView
} from '../../shared/library'
import { writeAtomic } from '../atomic'
import { decryptChunked, encryptChunked } from '../chunked'

const MANIFEST = 'library.json'
const PLAIN_INDEX = 'index-plain.json'
const PLAIN = '<plain>'

export type KeyLookup = (domain: string) => Buffer | null

const hexId = (domain: string): Buffer => Buffer.from(domain, 'hex')

/** `p` resolved, when it lies inside `root` (never `root` itself); throws for anything outside. */
export function inside(root: string, p: string): string {
  const r = path.resolve(root)
  const q = path.resolve(p)
  const rel = path.relative(r, q)
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('A Library path points outside its folder.')
  return q
}

/** A domain id read from a file, checked before it becomes part of a path. */
export function domainName(domain: string): string {
  if (!isDomainId(domain)) throw new Error('A Library area id is not valid.')
  return domain
}

/**
 * A Library folder on disk:
 *   library.json        unencrypted: mode, protected-area stubs (labels and key wraps)
 *   index-plain.json    unencrypted folders, assets, collections
 *   index-<domain>.bin  each protected area's index, MMENC2-encrypted with that area's key
 *   objects/xx/<name>   files kept inside the Library, under random names (encrypted or not)
 *   backups/            copies of library.json and indexes taken before any migration
 */
export class LibraryStore {
  readonly root: string
  manifest: LibraryManifest
  private indexes = new Map<string, DomainIndex>()

  private constructor(root: string, manifest: LibraryManifest) {
    this.root = root
    this.manifest = manifest
  }

  static exists(root: string): boolean {
    return existsSync(path.join(root, MANIFEST))
  }

  /** Creates a new Library (refusing to replace an existing one). */
  static async create(root: string, mode: LibraryMode = 'plain'): Promise<LibraryStore> {
    if (LibraryStore.exists(root)) throw new Error('A Library already exists in this folder.')
    await mkdir(path.join(root, 'objects'), { recursive: true })
    const s = new LibraryStore(root, newManifest(mode))
    s.indexes.set(PLAIN, emptyIndex(null))
    await s.saveManifest()
    await s.saveIndex(null)
    return s
  }

  /** Opens an existing Library, upgrading its files (after backing them up) when they're older. */
  static async open(root: string): Promise<LibraryStore> {
    const file = path.join(root, MANIFEST)
    const { manifest, changed } = migrateManifest(JSON.parse(await readFile(file, 'utf8')))
    const s = new LibraryStore(root, manifest)
    if (changed) {
      await s.backup(MANIFEST)
      await s.saveManifest()
    }
    await s.loadIndex(null, () => null)
    return s
  }

  private indexFile(domain: string | null): string {
    return inside(this.root, path.join(this.root, domain ? `index-${domainName(domain)}.bin` : PLAIN_INDEX))
  }

  private async backup(name: string): Promise<void> {
    const dir = path.join(this.root, 'backups')
    await mkdir(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    await copyFile(path.join(this.root, name), path.join(dir, `${stamp}-${name}`))
  }

  /**
   * A copy of library.json and the unencrypted index taken before a protection migration, encrypted
   * with that area's key (`<stamp>-<name>.mmenc`), so the backup doesn't keep in plain text what the
   * migration encrypts.
   */
  async backupSealed(domain: string, key: Buffer): Promise<void> {
    const dir = path.join(this.root, 'backups')
    await mkdir(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    for (const name of [MANIFEST, PLAIN_INDEX]) {
      const file = path.join(this.root, name)
      if (!existsSync(file)) continue
      await writeAtomic(path.join(dir, `${stamp}-${name}.mmenc`), encryptChunked(key, hexId(domain), await readFile(file)))
    }
  }

  /** The area holding what isn't in a folder: the shared one in an encrypted Library (mode C), otherwise none. */
  get rootDomain(): string | null {
    return this.manifest.mode === 'encrypted' ? this.manifest.sharedDomain : null
  }

  /** Replaces the unencrypted index with an empty one (after a migration moved everything out of it). */
  async clearPlainIndex(): Promise<void> {
    this.indexes.set(PLAIN, emptyIndex(null))
    await this.saveIndex(null)
  }

  async saveManifest(): Promise<void> {
    await writeAtomic(path.join(this.root, MANIFEST), JSON.stringify(this.manifest, null, 2))
  }

  /** Loads a domain's index (the unencrypted one when `domain` is null). Missing means empty. */
  async loadIndex(domain: string | null, keyFor: KeyLookup): Promise<DomainIndex> {
    const file = this.indexFile(domain)
    let ix: DomainIndex
    if (!existsSync(file)) ix = emptyIndex(domain)
    else {
      let text: string
      if (domain) {
        const key = keyFor(domain)
        if (!key) throw new Error('This area is locked.')
        text = decryptChunked(key, await readFile(file)).toString('utf8')
      } else text = await readFile(file, 'utf8')
      const m = migrateIndex(JSON.parse(text), domain)
      ix = m.index
      if (m.changed) {
        await this.backup(path.basename(file))
        this.indexes.set(domain ?? PLAIN, ix)
        await this.saveIndex(domain, keyFor)
      }
    }
    this.indexes.set(domain ?? PLAIN, ix)
    return ix
  }

  async saveIndex(domain: string | null, keyFor?: KeyLookup): Promise<void> {
    const ix = this.indexes.get(domain ?? PLAIN)
    if (!ix) throw new Error('That index is not open.')
    const text = JSON.stringify(ix)
    if (!domain) return writeAtomic(this.indexFile(null), text)
    const key = keyFor?.(domain)
    if (!key) throw new Error('This area is locked.')
    await writeAtomic(this.indexFile(domain), encryptChunked(key, hexId(domain), Buffer.from(text, 'utf8')))
  }

  /** Forgets a domain's index from memory (on lock). */
  unloadIndex(domain: string): void {
    this.indexes.delete(domain)
  }

  index(domain: string | null): DomainIndex | undefined {
    return this.indexes.get(domain ?? PLAIN)
  }

  openIndexes(): DomainIndex[] {
    return [...this.indexes.values()]
  }

  view(isUnlocked: (domain: string) => boolean): LibraryView {
    return mergeIndexes(
      this.openIndexes().filter((ix) => !ix.domain || isUnlocked(ix.domain)),
      this.manifest,
      isUnlocked
    )
  }

  /**
   * A fresh random object name. Unencrypted copies keep their extension so players and FFmpeg
   * recognise them; encrypted ones get none, so the name says nothing about the file.
   */
  static newObjectName(ext = ''): string {
    const clean = /^\.[a-z0-9]{1,8}$/i.test(ext) ? ext.toLowerCase() : ''
    return randomBytes(16).toString('hex') + clean
  }

  objectPath(name: string): string {
    if (!isObjectName(name)) throw new Error('A Library file name is not valid.')
    const objects = path.join(this.root, 'objects')
    return inside(objects, path.join(objects, name.slice(0, 2), name))
  }

  /** Files taken out of the Library wait here until "Empty removed items". */
  get removedDir(): string {
    return path.join(this.root, 'removed')
  }

  async moveToRemoved(name: string): Promise<void> {
    const from = this.objectPath(name)
    if (!existsSync(from)) return
    await mkdir(this.removedDir, { recursive: true })
    await rename(from, inside(this.removedDir, path.join(this.removedDir, name)))
  }

  static newId(): string {
    return randomUUID()
  }
}
