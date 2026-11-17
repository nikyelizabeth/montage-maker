import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { protectedId, type Asset } from '../../shared/library'
import { EncryptedReader, HEADER_LEN, decryptChunked, decryptFile, encryptChunked, parseHeader, type DomainKey } from '../chunked'
import { issueMmenc, revokeMmencDomain, type MmencLease } from '../mmencInput'
import { cryptoBackend } from '../vault/cryptoBackend'
import { keyring } from '../keyring'
import { markNotIndexed } from '../winTraces'
import { StrictModeError, registerProtectedAccess, type LocalFile, type LocalOptions } from '../protectedPaths'
import { ProtectedStreamRegistry, type StreamLease } from '../protectedStreams'
import { destroyScratch, resetScratch, setScratchRoot } from '../scratch'
import { workRoot } from '../work'
import { currentLibrary } from './service'
import { domainName, inside, type LibraryStore } from './store'

/**
 * Reading encrypted Library items without decrypting the Library:
 * - the preview streams them through the media protocol, decrypting only the chunks a range needs;
 * - photos are decrypted into memory for sharp;
 * - FFmpeg gets a temporary decrypted copy ("staging") in a folder per protected area that only this
 *   Windows account can open. Copies are tracked (in a list encrypted with the area's key), removed
 *   when no job has used them for a short while, when the area locks, and at the next start after a
 *   crash. Removing a file is not secure erasure. Strict mode refuses anything that needs a copy.
 * Thumbnails, preview copies and sound outlines made from protected items are stored encrypted with
 * the area's key in `<Library>/cache/<area>/`, so they are as protected as the items.
 */

export { StrictModeError }

export interface Resolved {
  s: LibraryStore
  a: Asset
  domain: string
  /** The encrypted object file. */
  file: string
}

/** Areas being locked: nothing new is opened in them while their jobs and imports stop. */
const closing = new Set<string>()

export function setClosing(ids: string[], on: boolean): void {
  for (const id of ids) on ? closing.add(id) : closing.delete(id)
}

export const isClosing = (): boolean => closing.size > 0

const usable = (d: Buffer | string): DomainKey | null => {
  const hex = typeof d === 'string' ? d : d.toString('hex')
  return closing.has(hex) ? null : keyring.handleFor(hex, 'area')
}
const keyFor = (d: Buffer): DomainKey | null => usable(d)

/** The encrypted item a `mmlib:` reference points at, while its area is unlocked. */
export async function resolveProtected(p: string): Promise<Resolved | null> {
  const id = protectedId(p)
  const s = id ? await currentLibrary() : null
  if (!s || !id) return null
  for (const ix of s.openIndexes()) {
    if (!ix.domain || !usable(ix.domain)) continue
    const a = ix.assets.find((x) => x.id === id)
    if (a?.storage.type === 'object' && a.storage.encrypted) return { s, a, domain: ix.domain, file: s.objectPath(a.storage.object) }
  }
  return null
}

const locked = (): Error => new Error('This item is in a locked protected folder. Unlock it in the Library first.')

/** Encrypted derived files (thumbnails, preview copies, sound outlines) for one area. */
export const cacheDir = (s: LibraryStore, domain: string, kind: 'thumbs' | 'proxies' | 'waves'): string =>
  inside(path.join(s.root, 'cache'), path.join(s.root, 'cache', domainName(domain), kind))

export async function writeEncrypted(file: string, domain: string, data: Buffer): Promise<void> {
  const key = usable(domain)
  if (!key) throw locked()
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.part`
  await writeFile(tmp, encryptChunked(key, Buffer.from(domain, 'hex'), data))
  await rename(tmp, file)
}

export async function readEncrypted(file: string, domain: string): Promise<Buffer | null> {
  const key = usable(domain)
  if (!key || !existsSync(file)) return null
  return decryptChunked(key, await readFile(file))
}

const readers = new Set<EncryptedReader>()

/** Opens an encrypted file (an item or a derived `.mmenc` file) for range reads; throws while locked. */
export async function openEncrypted(file: string): Promise<EncryptedReader> {
  const r = await EncryptedReader.open(file, keyFor)
  readers.add(r)
  const close = r.close.bind(r)
  r.close = async () => {
    readers.delete(r)
    await close()
  }
  return r
}

/** Closes every open reader of these areas (streams being played stop with an error). */
export async function closeReaders(domains: string[]): Promise<void> {
  // First, synchronously: no stream of these areas serves another byte (a key wipe alone would not stop them).
  for (const d of domains) {
    streams.revokeDomain(d)
    revokeMmencDomain(d)
  }
  await Promise.all([...readers].filter((r) => domains.includes(r.domain)).map((r) => r.close()))
}

/** Loopback streams for FFmpeg/ffprobe inputs: decrypted on the fly, never written to disk. */
export const streams = new ProtectedStreamRegistry(openEncrypted)

/**
 * An `mmenc:` input for FFmpeg: the per-file key is derived on demand (HKDF with the area's key handle,
 * so it works the same with the vault backend) and only when the pipe is written. Null when the header
 * can't be read: the caller falls back to an HTTP stream.
 */
async function mmencInput(r: Resolved): Promise<MmencLease | null> {
  let fileId: Buffer
  try {
    const fh = await open(r.file, 'r')
    try {
      const raw = Buffer.alloc(HEADER_LEN)
      const { bytesRead } = await fh.read(raw, 0, HEADER_LEN, 0)
      fileId = parseHeader(raw.subarray(0, bytesRead)).fileId
    } finally {
      await fh.close().catch(() => {})
    }
  } catch {
    return null
  }
  return issueMmenc({
    file: r.file,
    domain: r.domain,
    key: () => {
      const h = closing.has(r.domain) ? null : keyring.handleFor(r.domain, 'area')
      if (!h) throw locked()
      return cryptoBackend.derive(h, fileId, 'mm-file-v2', 32)
    }
  })
}

/** `MM_PROTECTED_STREAMS=0` returns to temporary decrypted copies for every input (fallback switch). */
const streamsEnabled = (): boolean => process.env['MM_PROTECTED_STREAMS'] !== '0'

async function localOrStage(p: string, signal?: AbortSignal, opts?: LocalOptions): Promise<LocalFile> {
  if (!opts?.stream || !streamsEnabled()) return stage(p, signal)
  const r = await resolveProtected(p)
  if (!r) throw locked()
  if (opts.mmenc) {
    const m = await mmencInput(r)
    if (m) return { file: r.file, release: m.release, revoked: m.revoked, mmenc: m }
  }
  let lease: StreamLease
  try {
    lease = await streams.issue(r.file, r.domain, opts.ext)
  } catch (err) {
    // A lock is final; anything else (an input the stream can't serve) falls back to a copy, when strict mode allows one.
    if (closing.has(r.domain) || !usable(r.domain)) throw err
    return stage(p, signal)
  }
  return { file: lease.url, release: lease.release, revoked: lease.revoked }
}

// ---------------------------------------------------------------------------------------------
// Staging.

const IDLE_MS = 90_000
const stagingRoot = (): string => path.join(workRoot(), 'staging')
setScratchRoot(() => path.join(workRoot(), 'scratch'))
/** An area's staging folder; the id is checked so the folder is always inside staging. */
const stagingDir = (domain: string): string => inside(stagingRoot(), path.join(stagingRoot(), domainName(domain)))

interface Staged {
  file: string
  domain: string
  asset: string
  refs: number
  timer: NodeJS.Timeout | null
  making: Promise<void> | null
}

const staged = new Map<string, Staged>()
const restricted = new Set<string>()
let strictCheck: () => Promise<boolean> = async () => false

export const stagedCount = (): number => staged.size

/** Limits a staging folder to this Windows account (the temp folder usually is already). */
function restrict(dir: string): Promise<void> {
  if (restricted.has(dir) || process.platform !== 'win32') return Promise.resolve()
  restricted.add(dir)
  markNotIndexed(dir)
  const user = process.env['USERDOMAIN'] ? `${process.env['USERDOMAIN']}\\${os.userInfo().username}` : os.userInfo().username
  return new Promise((resolve) => {
    execFile('icacls', [dir, '/inheritance:r', '/grant:r', `${user}:(OI)(CI)F`], { windowsHide: true }, () => resolve())
  })
}

async function saveManifest(domain: string): Promise<void> {
  const key = keyring.handleFor(domain, 'area')
  if (!key) return
  const list = [...staged.values()].filter((x) => x.domain === domain).map((x) => ({ file: path.basename(x.file), asset: x.asset }))
  const file = path.join(stagingDir(domain), 'staged.mmenc')
  if (!list.length) return void (await rm(file, { force: true }).catch(() => {}))
  await writeFile(file, encryptChunked(key, Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(list), 'utf8'))).catch(() => {})
}

async function removeStaged(key: string): Promise<void> {
  const x = staged.get(key)
  if (!x) return
  staged.delete(key)
  if (x.timer) clearTimeout(x.timer)
  await x.making?.catch(() => {})
  await rm(x.file, { force: true }).catch(() => {})
  await saveManifest(x.domain)
}

async function stage(p: string, signal?: AbortSignal): Promise<LocalFile> {
  const r = await resolveProtected(p)
  if (!r) throw locked()
  if (await strictCheck()) throw new StrictModeError()
  const key = `${r.a.id}|${r.a.version}`
  let x = staged.get(key)
  if (!x) {
    const dir = stagingDir(r.domain)
    await mkdir(dir, { recursive: true })
    await restrict(dir)
    const ext = /\.[a-z0-9]{1,8}$/i.exec(r.a.originalName)?.[0].toLowerCase() ?? ''
    const file = path.join(dir, randomBytes(12).toString('hex') + ext)
    const entry: Staged = { file, domain: r.domain, asset: r.a.id, refs: 0, timer: null, making: null }
    entry.making = decryptFile(r.file, file, keyFor, signal).then(() => saveManifest(r.domain))
    staged.set(key, entry)
    x = entry
    try {
      await entry.making
    } catch (err) {
      staged.delete(key)
      await rm(file, { force: true }).catch(() => {})
      throw err
    } finally {
      entry.making = null
    }
  } else if (x.making) await x.making
  const held = x
  held.refs++
  if (held.timer) clearTimeout(held.timer)
  held.timer = null
  let released = false
  return {
    file: held.file,
    release: () => {
      if (released) return
      released = true
      held.refs--
      if (held.refs <= 0) held.timer = setTimeout(() => void removeStaged(key), IDLE_MS)
    }
  }
}

/**
 * A path for a short-lived plaintext file made from a protected item (a thumbnail or preview copy
 * before it's encrypted) in the area's restricted folder. The caller removes it; locking removes it too.
 */
export async function stagingTemp(domain: string, ext: string): Promise<string> {
  if (await strictCheck()) throw new StrictModeError()
  const dir = stagingDir(domain)
  await mkdir(dir, { recursive: true })
  await restrict(dir)
  return path.join(dir, `tmp-${randomBytes(12).toString('hex')}${ext}`)
}

/**
 * A folder in the area's restricted staging for a job's outputs that go only into that area: they're
 * plain files until the Library has its encrypted copies. Locking the area or a restart removes it.
 */
export async function outputStaging(domain: string): Promise<string> {
  if (await strictCheck()) throw new StrictModeError()
  const dir = stagingDir(domain)
  await mkdir(dir, { recursive: true })
  await restrict(dir)
  return path.join(dir, `out-${randomBytes(8).toString('hex')}`)
}

/** Makes a job's output folder in the area's staging again (a lock or restart removed it). */
export async function reopenOutputStaging(domain: string, dir: string): Promise<void> {
  if (await strictCheck()) throw new StrictModeError()
  const root = stagingDir(domain)
  if (path.dirname(path.resolve(dir)).toLowerCase() !== path.resolve(root).toLowerCase()) throw new Error('That output folder is not in the protected staging area.')
  await mkdir(root, { recursive: true })
  await restrict(root)
  await mkdir(dir, { recursive: true })
}

/**
 * A restricted folder for one export's intermediate files made from protected content (clips, scene
 * composites, panel streams, sound, text images). It belongs to no area, since the export may read
 * several or be a password-protected project: the job removes it when its run ends (finished, failed,
 * paused, cancelled or stopped by a lock), and the next start removes it with the rest of staging.
 * Not refused in strict mode: it holds no decrypted copy of an item, only what FFmpeg makes from one.
 */
export async function privateJobDir(): Promise<string> {
  const root = path.join(stagingRoot(), 'jobs')
  // Removed since it was restricted (a restart, or a cleanup): restricted again when made again.
  if (!existsSync(root)) restricted.delete(root)
  await mkdir(root, { recursive: true })
  await restrict(root)
  const dir = path.join(root, `job-${randomBytes(8).toString('hex')}`)
  await mkdir(dir)
  return dir
}

/** Removes every temporary decrypted copy of an area (on lock), or of all areas. */
export async function clearStaging(domain?: string): Promise<void> {
  // Crypto-erase the session's scratch files first (key zeroed synchronously). Scratch is session-wide, so a lock of any
  // area ends it; later work starts a new session with a new key. Safe over convenient: a job of another area re-runs.
  const erased = destroyScratch().then(resetScratch)
  for (const [k, x] of [...staged]) if (!domain || x.domain === domain) await removeStaged(k)
  await erased.catch(() => {})
  if (domain) {
    let dir: string
    try {
      dir = stagingDir(domain)
    } catch {
      return
    }
    await rm(dir, { recursive: true, force: true }).catch(() => {})
    // Made again later, it must be restricted again.
    restricted.delete(dir)
  }
}

/** At start-up: copies left by a crash are removed (their list can't be read without the key anyway). */
export async function cleanStaleStaging(): Promise<void> {
  restricted.clear()
  await rm(stagingRoot(), { recursive: true, force: true }).catch(() => {})
  await rm(path.join(workRoot(), 'scratch'), { recursive: true, force: true }).catch(() => {})
}

const MAX_BUFFER = 512 * 1024 * 1024

registerProtectedAccess({
  local: localOrStage,
  buffer: async (p) => {
    const r = await resolveProtected(p)
    if (!r) throw locked()
    if (r.a.size > MAX_BUFFER) throw new Error('This protected file is too large to open in memory.')
    const reader = await openEncrypted(r.file)
    try {
      return reader.size ? await reader.read(0, reader.size - 1) : Buffer.alloc(0)
    } finally {
      await reader.close()
    }
  },
  stat: async (p) => {
    const r = await resolveProtected(p)
    return r ? { size: r.a.size, mtimeMs: r.a.mtimeMs } : null
  }
})

export function configureAccess(o: { strict: () => Promise<boolean> }): void {
  strictCheck = o.strict
}
