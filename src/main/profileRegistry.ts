// The profile registry (`profiles.bin`): visible profiles in the clear, hidden profiles as AES-GCM slots under a key
// derived from username + password. Format, threat model and limits: docs/spec/2026-11-02-profiles-registry-crypto-design.md.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mkdir, open, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { renameRetrying, writeAtomic } from './atomic'
import { nfkcBytes, secretFromText, secretLength, wipeSecret, type SecretInput } from '../shared/secretBytes'
import { ARGON2_DEFAULT, deriveArgon2, isAcceptedArgon2, type Argon2Spec } from './kdf'
import { tryAcquire, type HeldLock } from './ipcLock'
import {
  HIDDEN_PASSWORD_MIN, HIDDEN_SLOTS, VISIBLE_SLOTS, RegistryError, checkAvatar, cleanDisplayName, cleanLocation, isProfileId,
  normalizeUsername, normalizeVisibility, type HiddenEntry, type NewVisible, type VisibleEntry
} from '../shared/profiles'

/** A hidden-profile password is text or bytes of at least HIDDEN_PASSWORD_MIN characters (same rule as `isHiddenPasswordOk`). */
export const hiddenPasswordOk = (p: unknown): p is SecretInput =>
  (typeof p === 'string' || p instanceof Uint8Array) && secretLength(p) >= HIDDEN_PASSWORD_MIN

const MAGIC = Buffer.from('MMPR')
const VIS_MAGIC = Buffer.from('MMV1')
const HEADER = 64
const VIS_SIZE = 36864
const HID_SIZE = 2048
const FOOTER = 32
const TOTAL = HEADER + VISIBLE_SLOTS * VIS_SIZE + HIDDEN_SLOTS * HID_SIZE + FOOTER
const HID_CONTEXT = Buffer.from('mm:registry:hidden:v1')

interface State {
  counter: bigint
  kdf: Argon2Spec
  salt: Buffer
  visible: Array<VisibleEntry | null>
  /** Raw hidden region slots (random-looking); entries changed by this process are replaced here. */
  hidden: Buffer[]
}

/** Slot copies per hidden profile: a creation that lands on another hidden profile's slot cannot destroy it (all copies would have to collide). */
const REPLICAS = 3

/** Credentials already run through Argon2id, outside the registry lock (a derivation takes about a second). */
interface Prepared {
  salt: Buffer
  key: Buffer
  indexes: number[]
}

/** The caller's proof of a hidden profile: its slot positions and cipher key. Keep in memory only; call zero() on lock. */
export class HiddenHandle {
  readonly indexes: number[]
  private key: Buffer
  entry: HiddenEntry
  constructor(indexes: number[], key: Buffer, entry: HiddenEntry) {
    this.indexes = indexes
    this.key = key
    this.entry = entry
  }
  /** @internal */
  cipherKey(): Buffer {
    return this.key
  }
  zero(): void {
    this.key.fill(0)
  }
}

export interface RegistryOptions {
  /** Argon2id parameters for a NEW registry (tests use cheap ones); an existing file keeps its own. */
  kdf?: Argon2Spec
  lockTimeoutMs?: number
  /** Counters for tests: Argon2id derivations and hidden-slot decryption attempts. */
  stats?: { derivations: number; trials: number }
}

const mac = (salt: Buffer, body: Buffer): Buffer =>
  createHmac('sha256', createHash('sha256').update('mm:registry:mac:v1').update(salt).digest()).update(body).digest()

const hid = (salt: Buffer, i: number, k: Argon2Spec): Buffer =>
  Buffer.from(`mm:registry:hidden:v1|${salt.toString('hex')}|${i}|${k.m},${k.t},${k.p}`)

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export class ProfileRegistry {
  private readonly file: string
  private readonly bak: string
  private readonly next: string
  private readonly kdfNew: Argon2Spec
  private readonly lockName: string
  private readonly timeout: number
  private readonly stats: { derivations: number; trials: number }
  private queue: Promise<unknown> = Promise.resolve()

  readonly root: string

  constructor(root: string, opts: RegistryOptions = {}) {
    this.root = root
    this.file = path.join(root, 'profiles.bin')
    this.bak = path.join(root, 'profiles.bin.bak')
    this.next = path.join(root, 'profiles.bin.new')
    this.kdfNew = opts.kdf ?? ARGON2_DEFAULT
    this.timeout = opts.lockTimeoutMs ?? 10_000
    this.stats = opts.stats ?? { derivations: 0, trials: 0 }
    this.lockName = `mm-registry-${createHash('sha256').update(path.resolve(root).toLowerCase()).digest('hex').slice(0, 16)}`
  }

  // ---- public operations (each is one transaction) ----

  /** Creates the folder, three decoy folders and an empty registry when none exists. */
  async init(): Promise<void> {
    await this.tx(async (_s, fresh) => {
      if (fresh) await this.makeDecoys()
      return { write: true, result: undefined }
    })
  }

  /** Visible profiles, no write. */
  async peekVisible(): Promise<VisibleEntry[]> {
    const { state } = await this.load()
    return (state?.visible ?? []).filter((e): e is VisibleEntry => !!e).map((e) => ({ ...e }))
  }

  /**
   * Synchronous read of the visible profiles for start-up (userData must be set before anything async can run).
   * Same validity rules as `load`: the valid copy with the highest counter wins. Empty when there is no usable file.
   */
  peekVisibleSync(): VisibleEntry[] {
    let state: State | null = null
    for (const f of [this.file, this.next, this.bak]) {
      let buf: Buffer
      try {
        buf = readFileSync(f)
      } catch {
        continue
      }
      const st = this.decode(buf)
      if (st && (!state || st.counter > state.counter)) state = st
    }
    return (state?.visible ?? []).filter((e): e is VisibleEntry => !!e).map((e) => ({ ...e }))
  }

  /** The visible profile with this sign-in name (uniqueness is enforced at creation), or null. Never reveals hidden profiles. */
  async findVisibleByUsername(username: string): Promise<VisibleEntry | null> {
    const u = normalizeUsername(username)
    const { state } = await this.load()
    if (!u || !state) return null
    const h = createHash('sha256').update(state.salt).update(u).digest('base64')
    const e = state.visible.find((o) => o?.usernameHash === h)
    return e ? { ...e } : null
  }

  /** Rewrites the whole file with fresh randomness and no content change. */
  async touch(): Promise<void> {
    await this.tx(async () => ({ write: true, result: undefined }))
  }

  async addVisible(input: NewVisible): Promise<VisibleEntry> {
    return this.tx(async (s) => {
      const entry = this.buildVisible(s, input)
      const free = s.visible.indexOf(null)
      if (free < 0) throw new RegistryError('full', 'All 16 profile places are used.')
      s.visible[free] = entry
      return { write: true, result: { ...entry } }
    })
  }

  async updateVisible(id: string, patch: Partial<Pick<VisibleEntry, 'displayName' | 'avatar' | 'location' | 'isAdmin' | 'visibility' | 'visibleDays' | 'lastUsed'>> & { username?: string | null }): Promise<VisibleEntry> {
    return this.tx(async (s) => {
      const i = s.visible.findIndex((e) => e?.id === id)
      if (i < 0) throw new RegistryError('not-found', 'No such profile.')
      const next = { ...s.visible[i]! }
      const clean = this.applyPatch(s, next, patch, i)
      s.visible[i] = clean
      return { write: true, result: { ...clean } }
    })
  }

  /** Removes a visible profile; the old bytes are overwritten (scrubbing write). */
  async removeVisible(id: string): Promise<void> {
    await this.tx(async (s) => {
      const i = s.visible.findIndex((e) => e?.id === id)
      if (i < 0) throw new RegistryError('not-found', 'No such profile.')
      s.visible[i] = null
      return { write: true, result: undefined }
    })
  }

  /** A byte-array `password` is zeroed before this settles (success or failure). */
  async createHidden(username: string, password: SecretInput, input: { displayName: string; location: string; id?: string }): Promise<HiddenHandle> {
    try {
      const prep = await this.prepare(username, password)
      return await this.tx(async (s) => this.addHidden(s, prep, username, password, input))
    } finally {
      wipeSecret(password)
    }
  }

  /**
   * Finds the hidden profile for these credentials. One derivation and three decryption attempts (no early exit) whatever
   * the outcome; null when wrong or unknown. The lookup runs outside the lock; the sign-in rewrite (fresh nonce, lastUsed,
   * healing of missing copies) is best effort and never blocks the sign-in.
   */
  async openHidden(username: string, password: SecretInput): Promise<HiddenHandle | null> {
    try {
      return await this.openHiddenWith(username, password)
    } finally {
      wipeSecret(password)
    }
  }

  private async openHiddenWith(username: string, password: SecretInput): Promise<HiddenHandle | null> {
    const prep = await this.prepare(username, password)
    const { state } = await this.load()
    const found = state && state.salt.equals(prep.salt) ? this.lookup(state, prep, username) : null
    if (!found) {
      prep.key.fill(0)
      return null
    }
    const handle = found
    await this.tx(async (s) => {
      handle.entry = { ...this.readHidden(s, handle), lastUsed: Date.now() }
      this.storeHidden(s, handle)
      return { write: true, result: undefined }
    }).catch(() => {
      handle.entry = { ...handle.entry, lastUsed: Date.now() }
    })
    return handle
  }

  async updateHidden(handle: HiddenHandle, patch: Partial<Pick<HiddenEntry, 'displayName' | 'location' | 'lastUsed'>>): Promise<HiddenEntry> {
    return this.tx(async (s) => {
      const cur = this.readHidden(s, handle)
      const next: HiddenEntry = { ...cur }
      if (patch.displayName !== undefined) {
        const n = cleanDisplayName(patch.displayName)
        if (!n) throw new RegistryError('invalid', 'The name is not valid.')
        next.displayName = n
      }
      if (patch.location !== undefined) {
        const l = cleanLocation(patch.location)
        if (!l) throw new RegistryError('invalid', 'The location is not valid.')
        next.location = l
      }
      if (patch.lastUsed !== undefined) next.lastUsed = patch.lastUsed
      handle.entry = next
      this.storeHidden(s, handle)
      return { write: true, result: next }
    })
  }

  /** Replaces the slot with random bytes. */
  async removeHidden(handle: HiddenHandle): Promise<void> {
    await this.tx(async (s) => {
      this.readHidden(s, handle)
      for (const i of handle.indexes) s.hidden[i] = randomBytes(HID_SIZE)
      handle.zero()
      return { write: true, result: undefined }
    })
  }

  /** Visible to hidden in one write; the visible bytes are scrubbed from the file and the backup. */
  async makeHidden(id: string, username: string, password: SecretInput): Promise<HiddenHandle> {
    try {
      const prep = await this.prepare(username, password)
      return await this.tx(async (s) => {
        const i = s.visible.findIndex((e) => e?.id === id)
        if (i < 0) throw new RegistryError('not-found', 'No such profile.')
        const v = s.visible[i]!
        const r = this.addHidden(s, prep, username, password, { displayName: v.displayName, location: v.location, id: v.id, lastUsed: v.lastUsed })
        s.visible[i] = null
        return { write: true, result: r.result }
      })
    } finally {
      wipeSecret(password)
    }
  }

  /** Hidden to visible (needs a free visible place); the hidden slot becomes random bytes. */
  async makeVisible(handle: HiddenHandle, opts: { isAdmin?: boolean } = {}): Promise<VisibleEntry> {
    return this.tx(async (s) => {
      const cur = this.readHidden(s, handle)
      const free = s.visible.indexOf(null)
      if (free < 0) throw new RegistryError('full', 'All 16 profile places are used.')
      const entry = this.buildVisible(s, { id: cur.id, displayName: cur.displayName, location: cur.location, lastUsed: cur.lastUsed, username: cur.username, isAdmin: opts.isAdmin ?? false })
      s.visible[free] = entry
      for (const i of handle.indexes) s.hidden[i] = randomBytes(HID_SIZE)
      handle.zero()
      return { write: true, result: { ...entry } }
    })
  }

  // ---- building blocks ----

  private buildVisible(s: State, input: NewVisible): VisibleEntry {
    const displayName = cleanDisplayName(input.displayName)
    const location = cleanLocation(input.location)
    if (!displayName || !location) throw new RegistryError('invalid', 'The name or location is not valid.')
    const id = input.id ?? randomBytes(8).toString('hex')
    if (!isProfileId(id)) throw new RegistryError('invalid', 'The profile id is not valid.')
    if (s.visible.some((e) => e?.id === id)) throw new RegistryError('duplicate', 'That profile already exists.')
    const e: VisibleEntry = {
      id, displayName, location, isAdmin: input.isAdmin === true, visibility: normalizeVisibility(input.visibility),
      lastUsed: Number.isFinite(input.lastUsed) ? (input.lastUsed as number) : Date.now()
    }
    if (e.visibility === 'for-a-while') e.visibleDays = clampDays(input.visibleDays)
    return this.applyPatch(s, e, { avatar: input.avatar, username: input.username }, -1)
  }

  private applyPatch(s: State, e: VisibleEntry, patch: Record<string, unknown>, selfIndex: number): VisibleEntry {
    const out = { ...e }
    if (patch['displayName'] !== undefined) {
      const n = cleanDisplayName(patch['displayName'])
      if (!n) throw new RegistryError('invalid', 'The name is not valid.')
      out.displayName = n
    }
    if (patch['location'] !== undefined) {
      const l = cleanLocation(patch['location'])
      if (!l) throw new RegistryError('invalid', 'The location is not valid.')
      out.location = l
    }
    if (patch['isAdmin'] !== undefined) out.isAdmin = patch['isAdmin'] === true
    if (patch['visibility'] !== undefined) {
      out.visibility = normalizeVisibility(patch['visibility'])
      if (out.visibility !== 'for-a-while') delete out.visibleDays
      else out.visibleDays = clampDays(patch['visibleDays'] ?? out.visibleDays)
    } else if (patch['visibleDays'] !== undefined && out.visibility === 'for-a-while') out.visibleDays = clampDays(patch['visibleDays'])
    if (patch['lastUsed'] !== undefined && Number.isFinite(patch['lastUsed'])) out.lastUsed = patch['lastUsed'] as number
    if (patch['avatar'] !== undefined) {
      if (patch['avatar'] === null || patch['avatar'] === '') delete out.avatar
      else {
        const bytes = typeof patch['avatar'] === 'string' && /^[A-Za-z0-9+/]+=*$/.test(patch['avatar']) ? Buffer.from(patch['avatar'], 'base64') : null
        const bad = bytes ? checkAvatar(bytes) : 'The picture is not valid.'
        if (bad) throw new RegistryError('invalid', bad)
        out.avatar = patch['avatar'] as string
      }
    }
    if (patch['username'] !== undefined) {
      if (patch['username'] === null) delete out.usernameHash
      else {
        const u = normalizeUsername(patch['username'])
        if (!u) throw new RegistryError('invalid', 'The username is not valid.')
        const h = createHash('sha256').update(s.salt).update(u).digest('base64')
        if (s.visible.some((o, i) => o && i !== selfIndex && o.usernameHash === h)) throw new RegistryError('duplicate', 'Choose another username.')
        out.usernameHash = h
      }
    }
    return out
  }

  /** Reads the file's salt and parameters (creating the registry if needed) and derives the keys; runs outside the lock. */
  private async prepare(username: string, password: SecretInput): Promise<Prepared> {
    let { state } = await this.load()
    if (!state) {
      await this.init()
      state = (await this.load()).state
    }
    if (!state) throw new RegistryError('corrupt', 'The profile list could not be read.')
    // One derivation per attempt, run even for unusable input so the work never depends on the answer.
    const u = normalizeUsername(username) ?? '\u0001invalid'
    this.stats.derivations++
    // NFKC(username NUL password) as bytes, built without a joined string: the NUL starts a new segment, so the
    // parts normalise independently to the same bytes the joined text would give.
    const head = secretFromText(`${u}\u0000`)
    const pw = typeof password === 'string' ? secretFromText(password) : password instanceof Uint8Array ? nfkcBytes(password) : new Uint8Array(0)
    const joined = new Uint8Array(head.length + pw.length)
    joined.set(head)
    joined.set(pw, head.length)
    let root: Buffer
    try {
      root = await deriveArgon2(joined, state.salt, state.kdf, HID_CONTEXT)
    } finally {
      wipeSecret(joined)
      wipeSecret(head)
      if (pw !== password) wipeSecret(pw)
    }
    const indexes: number[] = []
    for (let j = 0; indexes.length < REPLICAS; j++) {
      const i = Buffer.from(hkdfSync('sha256', root, Buffer.alloc(0), `mm:registry:slotindex:v1:${j}`, 4)).readUInt32BE(0) % HIDDEN_SLOTS
      if (!indexes.includes(i)) indexes.push(i)
    }
    const key = Buffer.from(hkdfSync('sha256', root, Buffer.alloc(0), 'mm:registry:slotkey:v1', 32))
    root.fill(0)
    return { salt: state.salt, key, indexes }
  }

  /** All copies are always tried (no early exit), so a hit, a miss and a wrong password cost the same. */
  private lookup(s: State, prep: Prepared, username: string): HiddenHandle | null {
    let entry: HiddenEntry | null = null
    for (const i of prep.indexes) {
      this.stats.trials++
      const e = this.openSlot(s, i, prep.key)
      entry = entry ?? e
    }
    if (!entry || normalizeUsername(username) !== entry.username) {
      prep.key.fill(0)
      return null
    }
    return new HiddenHandle(prep.indexes, prep.key, entry)
  }

  private addHidden(s: State, prep: Prepared, username: string, password: SecretInput, input: { displayName: string; location: string; id?: string; lastUsed?: number }) {
    if (!s.salt.equals(prep.salt)) throw new RegistryError('corrupt', 'The profile list changed while signing in. Try again.')
    const u = normalizeUsername(username)
    const displayName = cleanDisplayName(input.displayName)
    const location = cleanLocation(input.location)
    if (!u || !displayName || !location || !hiddenPasswordOk(password)) throw new RegistryError('invalid', 'The name, username, password (8 or more characters) or location is not valid.')
    const id = input.id ?? randomBytes(8).toString('hex')
    if (!isProfileId(id)) throw new RegistryError('invalid', 'The profile id is not valid.')
    if (s.visible.some((e) => e?.id === id)) {
      // visible-to-hidden keeps the id; the visible entry is removed by the caller in the same write
      if (!input.id) throw new RegistryError('duplicate', 'That profile already exists.')
    }
    const hash = createHash('sha256').update(s.salt).update(u).digest('base64')
    // (the visible entry being converted, same id, may carry the same username)
    if (s.visible.some((e) => e && e.id !== input.id && e.usernameHash === hash)) throw new RegistryError('duplicate', 'Choose another username.')
    if (prep.indexes.some((i) => this.openSlot(s, i, prep.key))) {
      prep.key.fill(0)
      throw new RegistryError('duplicate', 'Choose another username or password.')
    }
    const entry: HiddenEntry = { id, displayName, location, username: u, lastUsed: Number.isFinite(input.lastUsed) ? (input.lastUsed as number) : Date.now() }
    const h = new HiddenHandle(prep.indexes, prep.key, entry)
    this.storeHidden(s, h)
    return { write: true, result: h }
  }

  private openSlot(s: State, index: number, key: Buffer): HiddenEntry | null {
    const raw = s.hidden[index]
    try {
      const dec = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12))
      dec.setAAD(hid(s.salt, index, s.kdf))
      dec.setAuthTag(raw.subarray(HID_SIZE - 16))
      const plain = Buffer.concat([dec.update(raw.subarray(12, HID_SIZE - 16)), dec.final()])
      const len = plain.readUInt32BE(0)
      if (len > plain.length - 4) return null
      const o = JSON.parse(plain.subarray(4, 4 + len).toString('utf8')) as Partial<HiddenEntry>
      if (!isProfileId(o.id) || typeof o.displayName !== 'string' || typeof o.location !== 'string' || typeof o.username !== 'string') return null
      return { id: o.id, displayName: o.displayName, location: o.location, username: o.username, lastUsed: Number(o.lastUsed) || 0 }
    } catch {
      return null
    }
  }

  private readHidden(s: State, h: HiddenHandle): HiddenEntry {
    let e: HiddenEntry | null = null
    for (const i of h.indexes) e = e ?? this.openSlot(s, i, h.cipherKey())
    if (!e) throw new RegistryError('not-found', 'That profile is no longer in the registry.')
    return e
  }

  private storeHidden(s: State, h: HiddenHandle): void {
    const json = Buffer.from(JSON.stringify(h.entry), 'utf8')
    const room = HID_SIZE - 12 - 16
    if (json.length + 4 > room) throw new RegistryError('invalid', 'The profile details are too long.')
    // Every copy gets its own nonce and padding.
    for (const index of h.indexes) {
      const plain = Buffer.concat([Buffer.alloc(4), json, randomBytes(room - 4 - json.length)])
      plain.writeUInt32BE(json.length, 0)
      const iv = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', h.cipherKey(), iv)
      c.setAAD(hid(s.salt, index, s.kdf))
      const ct = Buffer.concat([c.update(plain), c.final()])
      s.hidden[index] = Buffer.concat([iv, ct, c.getAuthTag()])
    }
  }

  // ---- file handling ----

  private encode(s: State): Buffer {
    const head = Buffer.alloc(HEADER)
    MAGIC.copy(head, 0)
    head[4] = 1
    head.writeBigUInt64BE(s.counter, 8)
    head.writeUInt32BE(s.kdf.m, 16)
    head.writeUInt32BE(s.kdf.t, 20)
    head.writeUInt32BE(s.kdf.p, 24)
    s.salt.copy(head, 28)
    randomBytes(HEADER - 44).copy(head, 44)
    const parts: Buffer[] = [head]
    for (let i = 0; i < VISIBLE_SLOTS; i++) {
      const e = s.visible[i]
      if (!e) {
        parts.push(randomBytes(VIS_SIZE))
        continue
      }
      const json = Buffer.from(JSON.stringify(e), 'utf8')
      if (json.length + 8 > VIS_SIZE) throw new RegistryError('invalid', 'The profile details are too long.')
      const slot = Buffer.concat([VIS_MAGIC, Buffer.alloc(4), json, randomBytes(VIS_SIZE - 8 - json.length)])
      slot.writeUInt32BE(json.length, 4)
      parts.push(slot)
    }
    for (let i = 0; i < HIDDEN_SLOTS; i++) parts.push(s.hidden[i])
    const body = Buffer.concat(parts)
    return Buffer.concat([body, mac(s.salt, body)])
  }

  private decode(buf: Buffer): State | null {
    try {
      if (buf.length !== TOTAL || !buf.subarray(0, 4).equals(MAGIC) || buf[4] !== 1) return null
      const body = buf.subarray(0, TOTAL - FOOTER)
      const salt = Buffer.from(buf.subarray(28, 44))
      const want = mac(salt, body)
      if (!timingSafeEqual(want, buf.subarray(TOTAL - FOOTER))) return null
      const kdf: Argon2Spec = { alg: 'argon2id', v: 19, m: buf.readUInt32BE(16), t: buf.readUInt32BE(20), p: buf.readUInt32BE(24) }
      if (!isAcceptedArgon2(kdf)) return null
      const visible: Array<VisibleEntry | null> = []
      for (let i = 0; i < VISIBLE_SLOTS; i++) {
        const o = HEADER + i * VIS_SIZE
        visible.push(this.parseVisible(buf.subarray(o, o + VIS_SIZE)))
      }
      const hidden: Buffer[] = []
      for (let i = 0; i < HIDDEN_SLOTS; i++) {
        const o = HEADER + VISIBLE_SLOTS * VIS_SIZE + i * HID_SIZE
        hidden.push(Buffer.from(buf.subarray(o, o + HID_SIZE)))
      }
      return { counter: buf.readBigUInt64BE(8), kdf, salt, visible, hidden }
    } catch {
      return null
    }
  }

  private parseVisible(slot: Buffer): VisibleEntry | null {
    if (!slot.subarray(0, 4).equals(VIS_MAGIC)) return null
    const len = slot.readUInt32BE(4)
    if (len > VIS_SIZE - 8) return null
    try {
      const o = JSON.parse(slot.subarray(8, 8 + len).toString('utf8')) as Partial<VisibleEntry>
      if (!isProfileId(o.id) || typeof o.displayName !== 'string' || typeof o.location !== 'string') return null
      return { ...(o as VisibleEntry), isAdmin: o.isAdmin === true, lastUsed: Number(o.lastUsed) || 0, visibility: normalizeVisibility(o.visibility) }
    } catch {
      return null
    }
  }

  /** Reads main, backup and a leftover `.new`; the valid one with the highest counter wins (main wins ties). `state` null = no usable file. */
  private async load(): Promise<{ state: State | null; any: boolean }> {
    const read = async (f: string): Promise<{ buf: Buffer | null; st: State | null }> => {
      const buf = await readFile(f).catch(() => null)
      return { buf, st: buf ? this.decode(buf) : null }
    }
    const all = await Promise.all([read(this.file), read(this.next), read(this.bak)])
    let state: State | null = null
    for (const c of all) if (c.st && (!state || c.st.counter > state.counter)) state = c.st
    return { state, any: all.some((c) => c.buf) }
  }

  private async makeDecoys(): Promise<void> {
    for (let i = 0; i < 3; i++) await mkdir(path.join(this.root, randomBytes(8).toString('hex')), { recursive: true })
  }

  /** Overwrites a file in place with random bytes and flushes it (best effort: NTFS may keep old clusters or copies). */
  private async scrubFile(f: string): Promise<void> {
    let fh
    try {
      fh = await open(f, 'r+')
      const size = (await fh.stat()).size
      await fh.write(randomBytes(size), 0, size, 0)
      await fh.sync()
    } catch {
      // missing file or locked: nothing to scrub
    } finally {
      await fh?.close().catch(() => {})
    }
  }

  /** Leftover temp files of a crashed write can hold old bytes: scrub and remove them. */
  private async sweepTemp(): Promise<void> {
    for (const n of await readdir(this.root).catch(() => [] as string[])) {
      if (/^profiles\.bin(\.bak)?\.\d+\.tmp$/.test(n)) {
        await this.scrubFile(path.join(this.root, n))
        await rm(path.join(this.root, n), { force: true }).catch(() => {})
      }
    }
  }

  /** lock -> read -> change -> write -> unlock; in-process calls run one at a time. */
  private tx<T>(fn: (s: State, fresh: boolean) => Promise<{ write: boolean; result: T }>): Promise<T> {
    const run = async (): Promise<T> => {
      await mkdir(this.root, { recursive: true })
      const lock = await this.acquire()
      try {
        await this.sweepTemp()
        const { state, any } = await this.load()
        if (!state && any) throw new RegistryError('corrupt', 'The profile list is damaged and no backup could be read.')
        const fresh = !state
        const s: State = state ?? { counter: 0n, kdf: { ...this.kdfNew }, salt: randomBytes(16), visible: new Array(VISIBLE_SLOTS).fill(null), hidden: Array.from({ length: HIDDEN_SLOTS }, () => randomBytes(HID_SIZE)) }
        const r = await fn(s, fresh)
        if (r.write) await this.persist(s)
        return r.result
      } finally {
        await lock.release()
      }
    }
    const next = this.queue.then(run, run)
    this.queue = next.catch(() => {})
    return next
  }

  /**
   * Every write scrubs: the new generation is made durable first (`.new`), then the old main and backup are overwritten in
   * place, then `.new` replaces main and the backup is rewritten. A crash at any point leaves a valid file (the loader also
   * reads `.new`). The backup is a copy of the same generation (it protects against damage, not against rollback).
   */
  private async persist(s: State): Promise<void> {
    s.counter += 1n
    const bytes = this.encode(s)
    const fh = await open(this.next, 'w')
    try {
      await fh.writeFile(bytes)
      await fh.sync()
    } finally {
      await fh.close()
    }
    await this.scrubFile(this.file)
    await this.scrubFile(this.bak)
    await renameRetrying(this.next, this.file)
    await writeAtomic(this.bak, bytes)
  }

  private async acquire(): Promise<HeldLock> {
    const end = Date.now() + this.timeout
    for (;;) {
      const l = await tryAcquire(this.lockName)
      if (l) return l
      if (Date.now() > end) throw new RegistryError('busy', 'Another Montage Maker window is updating the profile list. Try again.')
      await sleep(15 + Math.floor(Math.random() * 40))
    }
  }
}

const clampDays = (v: unknown): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 7
  return Math.min(365, Math.max(1, n))
}
