// Shared area (P11): <registry root>\shared\ with shared.idx and projects\<itemId>.mmproj.
// Design: docs/spec/2026-11-02-profiles-plan.md section 5.6. Unencrypted shares only; encrypted items are refused.
import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { tryAcquire, ask, type HeldLock } from './ipcLock'
import {
  newFolderKey,
  openBundle,
  makeBundle,
  openSharedFile,
  publicOf,
  sealSharedFile,
  sharedFileGen,
  unwrapFolderKey,
  wrapFolderKey,
  type BundleFile
} from './shareCrypto'
import {
  SHARED_FILE_MAX_BYTES,
  SHARED_PROJECT_MAX_BYTES,
  SHARE_MAX_FILES,
  SHARE_MAX_GENS,
  SHARE_MAX_ITEMS,
  SHARE_MAX_MEMBERS,
  ShareError,
  can,
  cleanShareName,
  emptyIndex,
  isItemId,
  memberMode,
  normalizeMode,
  sanitizeIndex,
  type ShareAction,
  type ShareIndex,
  type ShareItem,
  type ShareMode
} from '../shared/sharing'
import { isProfileId } from '../shared/profiles'

const INDEX_MAX_BYTES = 1024 * 1024
function cleanFileName(s: unknown): string | null {
  if (typeof s !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const t = s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  return t.length >= 1 && t.length <= 200 ? t : null
}
const sleep =(ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export interface SharedAreaOptions {
  /** True for ids of visible registry profiles. Hidden ids must never reach the index. */
  isVisible: (profileId: string) => boolean
  /** How long a writer waits for the index mutex (ms). */
  timeoutMs?: number
}

export interface EditSession {
  readonly itemId: string
  /** Replaces the shared project. Re-checks the actor's rights against the current index first. */
  write(bytes: Buffer): Promise<void>
  release(): Promise<void>
}

export class SharedArea {
  private readonly dir: string
  private readonly file: string
  private readonly bak: string
  private tagPromise: Promise<string> | null = null
  private readonly timeout: number

  private readonly opts: SharedAreaOptions

  constructor(root: string, opts: SharedAreaOptions) {
    this.opts = opts
    this.dir = path.join(root, 'shared')
    this.file = path.join(this.dir, 'shared.idx')
    this.bak = path.join(this.dir, 'shared.idx.bak')
    this.timeout = opts.timeoutMs ?? 5000
  }

  /**
   * Pipe names come from a random id stored in the shared folder, not from the path string, so a junction,
   * 8.3 name or case change of the root cannot give two processes different mutexes (review blocker 1).
   */
  private tag(): Promise<string> {
    this.tagPromise ??= (async () => {
      await mkdir(path.join(this.dir, 'projects'), { recursive: true })
      const f = path.join(this.dir, 'root.id')
      const fresh = randomBytes(8).toString('hex')
      try {
        await writeFile(f, fresh, { flag: 'wx' })
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
      }
      const id = (await readFile(f, 'utf8')).trim()
      return isItemId(id) ? id : createHash('sha256').update(id).digest('hex').slice(0, 16)
    })()
    return this.tagPromise
  }

  private projectFile(itemId: string): string {
    if (!isItemId(itemId)) throw new ShareError('invalid', 'Bad item id.')
    const p = path.join(this.dir, 'projects', `${itemId}.mmproj`)
    if (path.dirname(p) !== path.join(this.dir, 'projects')) throw new ShareError('invalid', 'Bad item id.')
    return p
  }

  private async editPipe(itemId: string): Promise<string> {
    return `mm-sedit-${await this.tag()}-${itemId}`
  }

  /** Refuses links and oversize files before reading shared bytes (the area is writable by every profile). */
  private async readSharedFile(f: string, max: number): Promise<Buffer> {
    const st = await lstat(f)
    if (!st.isFile() || st.isSymbolicLink()) throw new ShareError('corrupt', 'The shared file is not a normal file.')
    if (st.size > max) throw new ShareError('corrupt', 'The shared file is too large.')
    return readFile(f)
  }

  /** Short stable digest of a profile id: what the edit pipe answers, so it never states an id outright. */
  private idDigest(profileId: string): string {
    return createHash('sha256').update(`mm-sedit-who|${profileId}`).digest('hex').slice(0, 16)
  }

  private needVisible(actor: string): void {
    if (!isProfileId(actor) || !this.opts.isVisible(actor)) throw new ShareError('denied', 'Sharing is not available for this profile.')
  }

  // ---- index I/O ----

  /** 'missing' when the file does not exist, null when it exists but is unusable. */
  private async readFileIndex(f: string): Promise<ShareIndex | null | 'missing'> {
    let buf: Buffer
    try {
      buf = await this.readSharedFile(f, INDEX_MAX_BYTES)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return 'missing'
      if (err instanceof ShareError) return null
      throw err
    }
    try {
      return sanitizeIndex(JSON.parse(buf.toString('utf8')))?.index ?? null
    } catch {
      return null
    }
  }

  /**
   * Current index. Both files missing is an empty list; an unusable main file falls back to .bak
   * (reported through `recoveredFromBak`); both unusable is 'corrupt' and nothing is overwritten.
   */
  private async load(): Promise<ShareIndex> {
    await this.tag()
    const main = await this.readFileIndex(this.file)
    if (main && main !== 'missing') return main
    const bak = await this.readFileIndex(this.bak)
    if (bak && bak !== 'missing') {
      this.recoveredFromBak = true
      return bak
    }
    if (main === 'missing' && bak === 'missing') return emptyIndex()
    throw new ShareError('corrupt', 'The shared list is damaged and was left untouched.')
  }

  /** Set when the last load had to use the backup (it may be older: revoked members could reappear until checked). */
  recoveredFromBak = false

  private async acquire(): Promise<HeldLock> {
    const name = `mm-shared-${await this.tag()}`
    const end = Date.now() + this.timeout
    for (;;) {
      const l = await tryAcquire(name)
      if (l) return l
      if (Date.now() > end) throw new ShareError('busy', 'Another profile is updating the shared list. Try again.')
      await sleep(15 + Math.floor(Math.random() * 40))
    }
  }

  /** Read-modify-write of the index under the machine-wide mutex. `fn` may be async (it runs while the mutex is held). */
  private async mutate<T>(fn: (idx: ShareIndex) => T | Promise<T>): Promise<T> {
    const lock = await this.acquire()
    try {
      const idx = await this.load()
      // Hidden or removed profiles never stay in the file (their old bytes are replaced in both copies below).
      for (const it of idx.items) {
        it.members = it.members.filter((m) => this.opts.isVisible(m.profileId))
        // A wrap exists only for the owner and current members (revoked or removed profiles lose theirs).
        it.wraps = it.wraps.filter((w) => w.profileId === it.ownerId || it.members.some((m) => m.profileId === w.profileId))
      }
      for (const id of Object.keys(idx.keys)) if (!this.opts.isVisible(id)) delete idx.keys[id]
      const out = await fn(idx)
      idx.rev += 1
      const bytes = JSON.stringify(idx)
      // Backup first, then main: a crash can never leave a bad main with no good backup.
      await writeAtomic(this.bak, bytes)
      await writeAtomic(this.file, bytes)
      return out
    } finally {
      await lock.release()
    }
  }

  private find(idx: ShareIndex, itemId: string): ShareItem {
    const it = idx.items.find((i) => i.itemId === itemId)
    if (!it) throw new ShareError('not-found', 'That shared item no longer exists.')
    return it
  }

  private check(it: ShareItem, actor: string, action: ShareAction): void {
    // Non-members learn nothing: same error as a missing item.
    if (!can(it, actor, 'see')) throw new ShareError('not-found', 'That shared item no longer exists.')
    if (!can(it, actor, action)) throw new ShareError('denied', 'You do not have permission to do that.')
  }

  // ---- queries ----

  /** Items the actor owns or is a member of. Hidden/unknown actors see nothing. */
  async list(actor: string): Promise<ShareItem[]> {
    if (!isProfileId(actor) || !this.opts.isVisible(actor)) return []
    const idx = await this.load()
    return idx.items.filter((i) => can(i, actor, 'see'))
  }

  async readProject(actor: string, itemId: string): Promise<Buffer> {
    const it = this.find(await this.load(), itemId)
    this.check(it, actor, 'read')
    if (it.kind !== 'project') throw new ShareError('invalid', 'That item is not a project.')
    return this.readSharedFile(this.projectFile(itemId), SHARED_PROJECT_MAX_BYTES)
  }

  // ---- publishing and membership ----

  async publishProject(actor: string, name: unknown, bytes: Buffer): Promise<ShareItem> {
    this.needVisible(actor)
    const clean = cleanShareName(name)
    if (!clean) throw new ShareError('invalid', 'Give the shared project a name (1-60 characters).')
    this.checkProjectBytes(bytes)
    const item: ShareItem = {
      itemId: randomBytes(8).toString('hex'),
      ownerId: actor,
      kind: 'project',
      name: clean,
      members: [],
      encrypted: false,
      created: Date.now(),
      updated: 0,
      gen: 0,
      wraps: []
    }
    // File first, entry second: a crash leaves an unreferenced file, never an entry without a file.
    await mkdir(path.join(this.dir, 'projects'), { recursive: true })
    await writeAtomic(this.projectFile(item.itemId), bytes)
    try {
      await this.mutate((idx) => {
        if (idx.items.length >= SHARE_MAX_ITEMS) throw new ShareError('full', 'Too many shared items.')
        idx.items.push(item)
      })
    } catch (err) {
      await rm(this.projectFile(item.itemId), { force: true })
      throw err
    }
    return item
  }

  /** For an encrypted item the owner passes their private sharing key: it unwraps every generation to wrap for the new member. */
  async addMember(actor: string, itemId: string, profileId: string, mode: ShareMode, privateKey?: Buffer): Promise<void> {
    this.needVisible(actor)
    const m = normalizeMode(mode)
    if (!m) throw new ShareError('invalid', 'Choose view or edit.')
    if (!isProfileId(profileId) || !this.opts.isVisible(profileId)) throw new ShareError('invalid', 'That profile cannot be added.')
    await this.mutate((idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'members')
      if (profileId === it.ownerId || memberMode(it, profileId)) throw new ShareError('duplicate', 'That profile already has access.')
      if (it.members.length >= SHARE_MAX_MEMBERS) throw new ShareError('full', 'Too many members.')
      if (it.encrypted) {
        const pub = idx.keys[profileId]
        if (!pub) throw new ShareError('unsupported', 'That profile has no sharing key yet. It needs a password or PIN lock and one sign-in.')
        const keys = this.folderKeys(it, actor, this.needKey(privateKey))
        try {
          for (const [gen, key] of keys) {
            const wrap = wrapFolderKey(key, { itemId, ownerId: it.ownerId, memberId: profileId, gen }, Buffer.from(pub, 'base64'))
            it.wraps.push({ profileId, gen, wrap: wrap.toString('base64') })
          }
        } finally {
          for (const k of keys.values()) k.fill(0)
        }
      }
      it.members.push({ profileId, mode: m })
    })
  }

  async setMode(actor: string, itemId: string, profileId: string, mode: ShareMode): Promise<void> {
    this.needVisible(actor)
    const m = normalizeMode(mode)
    if (!m) throw new ShareError('invalid', 'Choose view or edit.')
    await this.mutate((idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'members')
      const mem = it.members.find((x) => x.profileId === profileId)
      if (!mem) throw new ShareError('not-found', 'That profile is not a member.')
      mem.mode = m
    })
  }

  async removeMember(actor: string, itemId: string, profileId: string): Promise<void> {
    this.needVisible(actor)
    await this.mutate((idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'members')
      if (!it.members.some((x) => x.profileId === profileId)) return
      it.members = it.members.filter((x) => x.profileId !== profileId)
      if (it.encrypted) this.rekey(idx, it)
    })
  }

  async leave(actor: string, itemId: string): Promise<void> {
    await this.mutate((idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'leave')
      it.members = it.members.filter((x) => x.profileId !== actor)
      // Leaving also re-keys: the leaver keeps what they could already read, but not new files.
      if (it.encrypted) this.rekey(idx, it)
    })
  }

  // ---- encrypted shared Library folders (P12) ----

  private libDir(itemId: string): string {
    if (!isItemId(itemId)) throw new ShareError('invalid', 'Bad item id.')
    return path.join(this.dir, 'library', itemId)
  }

  private libFile(itemId: string, fileId: string): string {
    if (!isItemId(fileId)) throw new ShareError('invalid', 'Bad file id.')
    return path.join(this.libDir(itemId), `${fileId}.mm`)
  }

  private needKey(k: Buffer | undefined): Buffer {
    if (!k || k.length !== 32) throw new ShareError('unsupported', 'Unlock this profile with its password or PIN to use encrypted shared folders.')
    return k
  }

  /** Every generation's folder key this holder can unwrap. Callers must zero the returned keys. */
  private folderKeys(it: ShareItem, holder: string, privateKey: Buffer): Map<number, Buffer> {
    const out = new Map<number, Buffer>()
    for (const w of it.wraps) {
      if (w.profileId !== holder) continue
      const key = unwrapFolderKey(Buffer.from(w.wrap, 'base64'), { itemId: it.itemId, ownerId: it.ownerId, memberId: holder, gen: w.gen }, privateKey)
      if (key) out.set(w.gen, key)
    }
    return out
  }

  /** New generation for the remaining holders; the removed holder's wraps are gone (done by the caller's filter). */
  private rekey(idx: ShareIndex, it: ShareItem): void {
    if (it.gen >= SHARE_MAX_GENS) throw new ShareError('full', 'This folder has been re-keyed too many times.')
    it.wraps = it.wraps.filter((w) => w.profileId === it.ownerId || it.members.some((m) => m.profileId === w.profileId))
    const gen = it.gen + 1
    const key = newFolderKey()
    try {
      for (const id of [it.ownerId, ...it.members.map((m) => m.profileId)]) {
        const pub = idx.keys[id]
        if (!pub) continue
        it.wraps.push({ profileId: id, gen, wrap: wrapFolderKey(key, { itemId: it.itemId, ownerId: it.ownerId, memberId: id, gen }, Buffer.from(pub, 'base64')).toString('base64') })
      }
    } finally {
      key.fill(0)
    }
    it.gen = gen
  }

  /** Registers this profile's public sharing key. Set once: a different key for the same profile is refused. */
  async registerKey(actor: string, publicKey: Buffer): Promise<void> {
    this.needVisible(actor)
    if (publicKey.length !== 32) throw new ShareError('invalid', 'Bad sharing key.')
    const b = publicKey.toString('base64')
    await this.mutate((idx) => {
      if (idx.keys[actor] && idx.keys[actor] !== b) throw new ShareError('duplicate', 'This profile already has a different sharing key.')
      idx.keys[actor] = b
    })
  }

  async publicKeyOf(profileId: string): Promise<Buffer | null> {
    if (!isProfileId(profileId) || !this.opts.isVisible(profileId)) return null
    const k = (await this.load()).keys[profileId]
    return k ? Buffer.from(k, 'base64') : null
  }

  async publishLibrary(actor: string, name: unknown, privateKey: Buffer): Promise<ShareItem> {
    this.needVisible(actor)
    const clean = cleanShareName(name)
    if (!clean) throw new ShareError('invalid', 'Give the shared folder a name (1-60 characters).')
    this.needKey(privateKey)
    const itemId = randomBytes(8).toString('hex')
    const folder = newFolderKey()
    try {
      return await this.mutate(async (idx) => {
        if (idx.items.length >= SHARE_MAX_ITEMS) throw new ShareError('full', 'Too many shared items.')
        const pub = idx.keys[actor]
        if (!pub || !publicOf(privateKey).equals(Buffer.from(pub, 'base64'))) {
          throw new ShareError('unsupported', 'This profile has no sharing key yet. Set a password or PIN lock first.')
        }
        const item: ShareItem = {
          itemId,
          ownerId: actor,
          kind: 'library',
          name: clean,
          members: [],
          encrypted: true,
          created: Date.now(),
          updated: 0,
          gen: 1,
          wraps: [{ profileId: actor, gen: 1, wrap: wrapFolderKey(folder, { itemId, ownerId: actor, memberId: actor, gen: 1 }, Buffer.from(pub, 'base64')).toString('base64') }]
        }
        await mkdir(this.libDir(itemId), { recursive: true })
        idx.items.push(item)
        return item
      })
    } finally {
      folder.fill(0)
    }
  }

  private needLibrary(it: ShareItem): void {
    if (it.kind !== 'library' || !it.encrypted) throw new ShareError('invalid', 'That item is not a shared folder.')
  }

  async putFile(actor: string, itemId: string, name: unknown, data: Buffer, privateKey: Buffer): Promise<string> {
    this.needVisible(actor)
    const clean = cleanFileName(name)
    if (!clean) throw new ShareError('invalid', 'That file name cannot be used.')
    if (data.length > SHARED_FILE_MAX_BYTES) throw new ShareError('invalid', 'That file is too large to put in a shared folder.')
    this.needKey(privateKey)
    const fileId = randomBytes(8).toString('hex')
    await this.mutate(async (idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'write')
      this.needLibrary(it)
      const keys = this.folderKeys(it, actor, privateKey)
      try {
        const key = keys.get(it.gen)
        if (!key) throw new ShareError('denied', 'You do not have the current key for this folder.')
        await mkdir(this.libDir(itemId), { recursive: true })
        if ((await readdir(this.libDir(itemId))).length >= SHARE_MAX_FILES) throw new ShareError('full', 'This shared folder is full.')
        await writeAtomic(this.libFile(itemId, fileId), sealSharedFile(key, itemId, it.gen, clean, data))
        it.updated += 1
      } finally {
        for (const k of keys.values()) k.fill(0)
      }
    })
    return fileId
  }

  /** Reads one file with the generation key it was sealed under; revoked members have no wrap and no membership. */
  async readFile(actor: string, itemId: string, fileId: string, privateKey: Buffer): Promise<{ name: string; data: Buffer }> {
    const it = this.find(await this.load(), itemId)
    this.check(it, actor, 'read')
    this.needLibrary(it)
    this.needKey(privateKey)
    const sealed = await this.readSharedFile(this.libFile(itemId, fileId), SHARED_FILE_MAX_BYTES + 4096 + Math.ceil(SHARED_FILE_MAX_BYTES / 4096) * 16)
    const gen = sharedFileGen(sealed, itemId)
    const keys = this.folderKeys(it, actor, privateKey)
    try {
      const key = gen === null ? undefined : keys.get(gen)
      if (!key) throw new ShareError('denied', 'You do not have the key for this file.')
      try {
        return openSharedFile(key, sealed)
      } catch {
        throw new ShareError('corrupt', 'The shared file is damaged.')
      }
    } finally {
      for (const k of keys.values()) k.fill(0)
    }
  }

  async listFiles(actor: string, itemId: string, privateKey: Buffer): Promise<Array<{ fileId: string; name: string; bytes: number }>> {
    const it = this.find(await this.load(), itemId)
    this.check(it, actor, 'read')
    this.needLibrary(it)
    const out: Array<{ fileId: string; name: string; bytes: number }> = []
    let names: string[] = []
    try {
      names = await readdir(this.libDir(itemId))
    } catch {
      return out
    }
    for (const n of names) {
      const m = /^([0-9a-f]{16})\.mm$/.exec(n)
      if (!m) continue
      try {
        const f = await this.readFile(actor, itemId, m[1], privateKey)
        out.push({ fileId: m[1], name: f.name, bytes: f.data.length })
      } catch (err) {
        // Files from a generation this member never had are simply not listed.
        if (!(err instanceof ShareError) || err.code === 'unsupported') throw err
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name))
  }

  async deleteFile(actor: string, itemId: string, fileId: string): Promise<void> {
    this.needVisible(actor)
    await this.mutate((idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'write')
      this.needLibrary(it)
      it.updated += 1
    })
    await rm(this.libFile(itemId, fileId), { force: true })
  }

  /** A passphrase-protected bundle of every file the actor can read: the explicit way to copy between profiles. */
  async exportBundle(actor: string, itemId: string, privateKey: Buffer, passphrase: string): Promise<Buffer> {
    const files: BundleFile[] = []
    for (const f of await this.listFiles(actor, itemId, privateKey)) files.push(await this.readFile(actor, itemId, f.fileId, privateKey))
    try {
      return makeBundle(files, passphrase)
    } catch (err) {
      throw new ShareError('invalid', (err as Error).message)
    }
  }

  async importBundle(actor: string, itemId: string, bundle: Buffer, passphrase: string, privateKey: Buffer): Promise<number> {
    const files = openBundle(bundle, passphrase)
    if (!files) throw new ShareError('invalid', 'That bundle could not be opened (wrong passphrase or damaged file).')
    for (const f of files) await this.putFile(actor, itemId, f.name, f.data, privateKey)
    return files.length
  }

  async deleteItem(actor: string, itemId: string): Promise<void> {
    this.needVisible(actor)
    const file = this.projectFile(itemId)
    const libDir = this.libDir(itemId)
    const pipe = await this.editPipe(itemId)
    let kind: ShareItem['kind'] = 'project'
    await this.mutate(async (idx) => {
      const it = this.find(idx, itemId)
      this.check(it, actor, 'delete')
      // Bind failure is the liveness oracle: if we can take the edit pipe nobody is editing, and while we hold
      // it (inside the index mutex) nobody can start. Editors bind before they re-read the item.
      const probe = await tryAcquire(pipe)
      if (!probe) throw new ShareError('in-use', 'Someone is editing this right now.')
      try {
        kind = it.kind
        idx.items = idx.items.filter((i) => i.itemId !== itemId)
      } finally {
        await probe.release()
      }
    })
    if (kind === 'project') await rm(file, { force: true })
    else await rm(libDir, { recursive: true, force: true })
  }

  /** Removes a profile that left the registry from every item; its own items are returned for the caller to settle. */
  async sweepProfile(profileId: string): Promise<{ ownedItems: string[] }> {
    return this.mutate((idx) => {
      const owned: string[] = []
      for (const it of idx.items) {
        it.members = it.members.filter((m) => m.profileId !== profileId)
        if (it.ownerId === profileId) owned.push(it.itemId)
      }
      return { ownedItems: owned }
    })
  }

  // ---- editing ----

  private checkProjectBytes(bytes: Buffer): void {
    if (bytes.length === 0 || bytes.length > SHARED_PROJECT_MAX_BYTES) throw new ShareError('invalid', 'The project file is empty or too large to share.')
    try {
      const v: unknown = JSON.parse(bytes.toString('utf8'))
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('shape')
    } catch {
      throw new ShareError('invalid', 'The project file is not valid.')
    }
  }

  /** Takes the single edit lock of a shared project. Fails with 'in-use' when another live process holds it. */
  async openEditor(actor: string, itemId: string): Promise<EditSession> {
    this.needVisible(actor)
    const pre = this.find(await this.load(), itemId)
    this.check(pre, actor, 'write')
    if (pre.kind !== 'project') throw new ShareError('invalid', 'That item is not a project.')
    const digest = this.idDigest(actor)
    // Bind first, then re-read the item: a delete that ran in between is seen below.
    const lock = await tryAcquire(await this.editPipe(itemId), (msg, reply) => reply(msg === 'who' ? digest : 'ok'))
    if (!lock) throw new ShareError('in-use', 'Someone else is editing this project.')
    let baseUpdated: number
    try {
      const it = this.find(await this.load(), itemId)
      this.check(it, actor, 'write')
      baseUpdated = it.updated
    } catch (err) {
      await lock.release()
      throw err
    }
    let released = false
    return {
      itemId,
      write: async (bytes: Buffer): Promise<void> => {
        if (released) throw new ShareError('invalid', 'The edit session is closed.')
        this.checkProjectBytes(bytes)
        const file = this.projectFile(itemId)
        // Check and write happen under the index mutex, so a revoke cannot land between them.
        await this.mutate(async (idx) => {
          const it = this.find(idx, itemId)
          if (!can(it, actor, 'write')) throw new ShareError('revoked', 'Your edit access was removed.')
          if (it.updated !== baseUpdated) throw new ShareError('in-use', 'The project changed under this edit session.')
          await writeAtomic(file, bytes)
          it.updated += 1
          baseUpdated = it.updated
        })
      },
      release: async (): Promise<void> => {
        if (released) return
        released = true
        await lock.release()
      }
    }
  }

  /** The member currently editing, or null. Only members may ask; the pipe answers with a digest that is matched against the item's own members. */
  async currentEditor(actor: string, itemId: string): Promise<string | null> {
    const it = this.find(await this.load(), itemId)
    this.check(it, actor, 'read')
    const who = await ask(await this.editPipe(itemId), 'who', 500)
    if (!who) return null
    return [it.ownerId, ...it.members.map((m) => m.profileId)].find((id) => this.idDigest(id) === who) ?? null
  }
}
