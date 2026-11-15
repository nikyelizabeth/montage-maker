/**
 * Optional sound-pack install jobs (SOUND-PACKS.md §7). Pure Node (no Electron) so tests drive a temp root
 * and a local fixture HTTP server. Production remote source stays disabled until an owner-approved URL is set.
 * Control-plane only — never call from the audio thread.
 */
import http from 'node:http'
import https from 'node:https'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { copyFile, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { loopsFromInstallRecord } from '../../shared/music/packLoopFeed'
import type { LoopEntry } from '../../shared/music/loopBrowser'
import {
  canonicalLicencePayload,
  isPinned,
  isSafePackPath,
  isSoundPackLicenceAllowed,
  type SoundPackFileEntry,
  type SoundPackInstallRecord,
  type SoundPackPin,
  type SoundPackRefusal,
  type SoundLibraryRootRecord
} from '../../shared/music/soundPacks'

export const PACK_JOB_CAPS = {
  maxEntries: 5_000,
  maxFileBytes: 64 * 1024 * 1024,
  maxTotalBytes: 1536 * 1024 * 1024,
  maxRedirects: 5,
  idleMs: 60_000
} as const

export type PackSource =
  | { kind: 'local' }
  | { kind: 'remote'; baseUrl: string | null }

export type PackJobPhase = 'downloading' | 'verifying' | 'extracting' | 'removing' | 'done' | 'failed'

export interface PackProgress {
  jobId: string
  packId: string
  phase: PackJobPhase
  bytesReceived?: number
  bytesTotal?: number
  reason?: SoundPackRefusal
}

export type PackJobResult = { ok: true; record?: SoundPackInstallRecord } | { ok: false; reason: SoundPackRefusal }

export interface PackJobDeps {
  /** Resolved sound-library root (already confined by caller). */
  root: string
  pins: readonly SoundPackPin[]
  /** Default `local`. Remote with null/empty baseUrl refuses (`remote-disabled`). */
  source?: PackSource
  /** Feature flag; default treated as on for unit tests of the job layer. */
  flagOn?: () => boolean
  blocked?: () => 'locked' | 'decoy' | null
  canManage?: () => boolean
  onProgress?: (p: PackProgress) => void
  /** Test seam: allow http://127.0.0.1 fixture servers. */
  urlPolicy?: (url: URL, hop: number, pin: SoundPackPin) => boolean
}

export class PackJobError extends Error {
  readonly reason: SoundPackRefusal
  constructor(reason: SoundPackRefusal, message?: string) {
    super(message ?? reason)
    this.reason = reason
  }
}

const within = (child: string, dir: string): boolean => {
  const c = child.toLowerCase()
  const d = dir.toLowerCase()
  return c === d || c.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
}

export function licenceDigest(licenceId: string, licenceText: string): string {
  return createHash('sha256').update(canonicalLicencePayload(licenceId, licenceText), 'utf8').digest('hex')
}

export async function hashFile(file: string): Promise<string> {
  const h = createHash('sha256')
  const fh = await open(file, 'r')
  try {
    const buf = Buffer.allocUnsafe(1 << 20)
    for (;;) {
      const { bytesRead } = await fh.read(buf, 0, buf.length, null)
      if (!bytesRead) break
      h.update(buf.subarray(0, bytesRead))
    }
  } finally {
    await fh.close()
  }
  return h.digest('hex')
}

function defaultUrlPolicy(url: URL, _hop: number, pin: SoundPackPin): boolean {
  if (url.protocol !== 'https:' || url.username || url.password) return false
  if (url.port && url.port !== '443') return false
  const host = url.hostname.toLowerCase()
  return pin.hostsAllowlist.map((h) => h.toLowerCase()).includes(host)
}

interface ZipEntry {
  name: string
  method: number
  csize: number
  usize: number
  offset: number
}

function readCentralDirectory(buf: Buffer): ZipEntry[] {
  const from = Math.max(0, buf.length - 22 - 65535)
  let eocd = -1
  for (let i = buf.length - 22; i >= from; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new PackJobError('extract', 'Not a zip file')
  const count = buf.readUInt16LE(eocd + 10)
  const cdSize = buf.readUInt32LE(eocd + 12)
  const cdOffset = buf.readUInt32LE(eocd + 16)
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new PackJobError('extract', 'ZIP64 refused')
  if (count > PACK_JOB_CAPS.maxEntries) throw new PackJobError('extract', 'Too many entries')
  if (cdOffset + cdSize > eocd) throw new PackJobError('extract', 'Bad central directory')
  const out: ZipEntry[] = []
  let p = cdOffset
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new PackJobError('extract', 'Bad central directory entry')
    const madeBy = buf.readUInt16LE(p + 4)
    const flags = buf.readUInt16LE(p + 8)
    const method = buf.readUInt16LE(p + 10)
    const csize = buf.readUInt32LE(p + 20)
    const usize = buf.readUInt32LE(p + 24)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const external = buf.readUInt32LE(p + 38)
    const offset = buf.readUInt32LE(p + 42)
    if (p + 46 + nameLen + extraLen + commentLen > buf.length) throw new PackJobError('extract', 'Bad central directory entry')
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen).replace(/\\/g, '/')
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/')) continue
    if (flags & 1) throw new PackJobError('extract', 'Encrypted entry')
    if (method !== 0 && method !== 8) throw new PackJobError('extract', 'Unsupported compression')
    const unixMode = madeBy >> 8 === 3 ? external >>> 16 : 0
    if ((unixMode & 0xf000) === 0xa000 || (external & 0x400) !== 0) throw new PackJobError('extract', 'Link entry refused')
    if (csize === 0xffffffff || usize === 0xffffffff) throw new PackJobError('extract', 'ZIP64 sizes refused')
    if (!isSafePackPath(name)) throw new PackJobError('bad-path', 'Unsafe zip entry path')
    out.push({ name, method, csize, usize, offset })
  }
  return out
}

/** Extracts a checksum-locked zip into destDir (replaced). Nested safe paths only. */
export async function extractPackZip(zipPath: string, destDir: string): Promise<{ files: SoundPackFileEntry[]; hashes: Record<string, string> }> {
  const buf = await readFile(zipPath)
  const entries = readCentralDirectory(buf)
  const seen = new Set<string>()
  let total = 0
  for (const e of entries) {
    const key = e.name.toLowerCase()
    if (seen.has(key)) throw new PackJobError('extract', 'Duplicate entry')
    seen.add(key)
    if (e.usize > PACK_JOB_CAPS.maxFileBytes) throw new PackJobError('extract', 'File too large')
    total += e.usize
    if (total > PACK_JOB_CAPS.maxTotalBytes) throw new PackJobError('extract', 'Unpack too large')
  }

  const decoded: Array<{ name: string; data: Buffer }> = []
  for (const e of entries) {
    if (e.offset + 30 > buf.length || buf.readUInt32LE(e.offset) !== 0x04034b50) throw new PackJobError('extract', 'Bad local header')
    const start = e.offset + 30 + buf.readUInt16LE(e.offset + 26) + buf.readUInt16LE(e.offset + 28)
    if (start + e.csize > buf.length) throw new PackJobError('extract', 'Truncated entry')
    const raw = buf.subarray(start, start + e.csize)
    let data: Buffer
    try {
      data = e.method === 0 ? Buffer.from(raw) : inflateRawSync(raw, { maxOutputLength: Math.max(1, e.usize) })
    } catch {
      throw new PackJobError('extract', 'Corrupt entry')
    }
    if (data.length !== e.usize) throw new PackJobError('extract', 'Size mismatch')
    decoded.push({ name: e.name, data })
  }

  const tmp = `${destDir}.tmp-${process.pid}-${Date.now()}`
  await rm(tmp, { recursive: true, force: true })
  await mkdir(tmp, { recursive: true })
  const hashes: Record<string, string> = {}
  const files: SoundPackFileEntry[] = []
  try {
    for (const f of decoded) {
      const out = path.join(tmp, ...f.name.split('/'))
      if (!within(path.resolve(out), path.resolve(tmp))) throw new PackJobError('bad-path', 'Path escaped extract root')
      await mkdir(path.dirname(out), { recursive: true })
      await writeFile(out, f.data, { flag: 'wx' })
      const sha = createHash('sha256').update(f.data).digest('hex')
      hashes[f.name] = sha
      files.push({
        path: f.name,
        size: f.data.length,
        sha256: sha,
        licenceId: 'CC0-1.0',
        sourceUrl: '',
        publisher: '',
        creator: '',
        libraryName: '',
        libraryVersion: '',
        licenceName: 'CC0',
        licenceVersion: '1.0',
        licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attribution: '',
        originalFilename: path.posix.basename(f.name),
        modifications: [],
        destination: '',
        approval: 'approved'
      })
    }
    await rm(destDir, { recursive: true, force: true })
    await rename(tmp, destDir)
  } catch (err) {
    await rm(tmp, { recursive: true, force: true }).catch(() => {})
    throw err
  }
  return { files, hashes }
}

async function downloadToFile(
  url: URL,
  dest: string,
  pin: SoundPackPin,
  policy: (u: URL, hop: number, pin: SoundPackPin) => boolean,
  signal: AbortSignal | undefined,
  onBytes: (n: number) => void
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    let req: http.ClientRequest | undefined
    const fail = (reason: SoundPackRefusal, msg?: string): void => {
      req?.destroy()
      reject(new PackJobError(reason, msg))
    }
    const go = (u: URL, hop: number): void => {
      if (hop > PACK_JOB_CAPS.maxRedirects) return fail('bad-url', 'Too many redirects')
      if (!policy(u, hop, pin)) return fail('bad-host', `Host not allowed: ${u.hostname}`)
      const lib = u.protocol === 'https:' ? https : http
      req = lib.get(u, { headers: { 'user-agent': 'MontageMaker-pack-jobs', accept: '*/*', 'accept-encoding': 'identity' }, signal }, (res) => {
        const status = res.statusCode ?? 0
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          try {
            return go(new URL(res.headers.location, u), hop + 1)
          } catch {
            return fail('bad-url', 'Bad redirect')
          }
        }
        if (status !== 200) {
          res.resume()
          return fail('network', `HTTP ${status}`)
        }
        const out = createWriteStream(dest)
        let got = 0
        res.on('data', (chunk: Buffer) => {
          got += chunk.length
          onBytes(got)
        })
        res.pipe(out)
        out.on('finish', () => resolve())
        out.on('error', (e) => fail('disk-full', e.message))
        res.on('error', (e) => fail('network', e.message))
      })
      req.setTimeout(PACK_JOB_CAPS.idleMs, () => fail('network', 'Timed out'))
      req.on('error', (e) => {
        if (signal?.aborted) reject(new PackJobError('cancelled'))
        else fail('network', (e as Error).message)
      })
    }
    go(url, 0)
  })
}

async function readLibrary(root: string): Promise<SoundLibraryRootRecord> {
  const p = path.join(root, 'library.json')
  try {
    const raw = JSON.parse(await readFile(p, 'utf8')) as SoundLibraryRootRecord
    if (raw.schemaVersion === 1 && Array.isArray(raw.packs)) return raw
  } catch {
    /* create */
  }
  return { schemaVersion: 1, rootPath: root, updatedAt: new Date(0).toISOString(), packs: [] }
}

async function writeLibrary(root: string, rec: SoundLibraryRootRecord): Promise<void> {
  rec.updatedAt = new Date().toISOString()
  rec.rootPath = root
  await mkdir(root, { recursive: true })
  await writeFile(path.join(root, 'library.json'), JSON.stringify(rec, null, 2), 'utf8')
}

export class PackJobManager {
  private active: AbortController | null = null
  private activePack: string | null = null
  private jobSeq = 0
  private readonly d: PackJobDeps

  constructor(deps: PackJobDeps) {
    this.d = deps
  }

  private find(id: unknown): SoundPackPin | null {
    return typeof id === 'string' ? (this.d.pins.find((p) => p.id === id) ?? null) : null
  }

  private gate(packId: string): PackJobResult | null {
    if (this.d.flagOn && !this.d.flagOn()) return { ok: false, reason: 'flag-off' }
    const blocked = this.d.blocked?.()
    if (blocked) return { ok: false, reason: blocked }
    if (this.d.canManage && !this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (this.active) return { ok: false, reason: 'busy' }
    const pin = this.find(packId)
    if (!pin) return { ok: false, reason: 'unknown-pack' }
    if (!isPinned(pin)) return { ok: false, reason: 'unpinned' }
    if (!isSoundPackLicenceAllowed(pin.licenceId)) return { ok: false, reason: 'licence-denied' }
    if (pin.requiresAttribution) return { ok: false, reason: 'attribution-required' }
    return null
  }

  cancel(): PackJobResult {
    if (!this.active) return { ok: false, reason: 'cancelled' }
    this.active.abort()
    return { ok: true }
  }

  /**
   * Install from a local zip already on disk (primary path; no hosting required).
   * Archive size + sha256 must match the catalogue pin (checksum lock).
   */
  async installLocal(packId: string, archivePath: string): Promise<PackJobResult> {
    const gated = this.gate(packId)
    if (gated) return gated
    const pin = this.find(packId)!
    const jobId = `pack-${++this.jobSeq}`
    const ac = new AbortController()
    this.active = ac
    this.activePack = packId
    try {
      return await this.installArchive(jobId, pin, archivePath, 'local', ac.signal)
    } catch (err) {
      const reason: SoundPackRefusal = err instanceof PackJobError ? err.reason : 'checksum'
      this.d.onProgress?.({ jobId, packId, phase: 'failed', reason })
      return { ok: false, reason }
    } finally {
      this.active = null
      this.activePack = null
    }
  }

  /**
   * Install via pluggable source. Remote with no baseUrl → `remote-disabled`.
   * Local source without archivePath → `bad-url` (use installLocal).
   */
  async install(packId: string, opts?: { archivePath?: string }): Promise<PackJobResult> {
    const source = this.d.source ?? { kind: 'local' }
    if (source.kind === 'local') {
      if (!opts?.archivePath) return { ok: false, reason: 'bad-url' }
      return this.installLocal(packId, opts.archivePath)
    }
    if (!source.baseUrl || !source.baseUrl.trim()) return { ok: false, reason: 'remote-disabled' }

    const gated = this.gate(packId)
    if (gated) return gated
    const pin = this.find(packId)!
    const urlRaw = pin.urls[0]
      ? (pin.urls[0].startsWith('http') ? pin.urls[0] : new URL(pin.urls[0], source.baseUrl).toString())
      : new URL(`${pin.id}-${pin.version}.zip`, source.baseUrl).toString()
    let url: URL
    try {
      url = new URL(urlRaw)
    } catch {
      return { ok: false, reason: 'bad-url' }
    }
    const jobId = `pack-${++this.jobSeq}`
    const ac = new AbortController()
    this.active = ac
    this.activePack = packId
    const staging = path.join(this.d.root, 'staging', pin.id)
    const part = path.join(staging, `${pin.id}-${pin.version}.zip.part`)
    const finalZip = path.join(staging, `${pin.id}-${pin.version}.zip`)
    try {
      await mkdir(staging, { recursive: true })
      this.d.onProgress?.({ jobId, packId, phase: 'downloading', bytesReceived: 0, bytesTotal: pin.bytes })
      const policy = this.d.urlPolicy ?? defaultUrlPolicy
      await downloadToFile(url, part, pin, policy, ac.signal, (n) => this.d.onProgress?.({ jobId, packId, phase: 'downloading', bytesReceived: n, bytesTotal: pin.bytes }))
      if (ac.signal.aborted) return { ok: false, reason: 'cancelled' }
      await rm(finalZip, { force: true }).catch(() => {})
      await rename(part, finalZip)
      return await this.installArchive(jobId, pin, finalZip, url.hostname, ac.signal)
    } catch (err) {
      await rm(part, { force: true }).catch(() => {})
      const reason: SoundPackRefusal = err instanceof PackJobError ? err.reason : ac.signal.aborted ? 'cancelled' : 'network'
      this.d.onProgress?.({ jobId, packId, phase: 'failed', reason })
      return { ok: false, reason }
    } finally {
      this.active = null
      this.activePack = null
    }
  }

  private async installArchive(
    jobId: string,
    pin: SoundPackPin,
    archivePath: string,
    sourceHost: string,
    signal: AbortSignal
  ): Promise<PackJobResult> {
    this.d.onProgress?.({ jobId, packId: pin.id, phase: 'verifying', bytesTotal: pin.bytes })
    const st = await stat(archivePath)
    if (st.size !== pin.bytes) throw new PackJobError('checksum', 'Archive size does not match pin')
    const sha = await hashFile(archivePath)
    if (sha !== pin.sha256) throw new PackJobError('checksum', 'Archive hash does not match pin')
    if (signal.aborted) throw new PackJobError('cancelled')

    this.d.onProgress?.({ jobId, packId: pin.id, phase: 'extracting' })
    const packDir = path.join(this.d.root, 'packs', pin.id)
    const extractDir = path.join(this.d.root, 'staging', pin.id, 'extract')
    await rm(extractDir, { recursive: true, force: true })
    const { files } = await extractPackZip(archivePath, extractDir)
    if (signal.aborted) throw new PackJobError('cancelled')

    const digest = licenceDigest(pin.licenceId, pin.licenceText)
    const record: SoundPackInstallRecord = {
      schemaVersion: 1,
      id: pin.id,
      version: pin.version,
      installedAt: new Date().toISOString(),
      archiveSha256: pin.sha256,
      archiveBytes: pin.bytes,
      state: 'installed',
      sourceUrlHost: sourceHost,
      licenceDigest: digest,
      files: files.map((f) => ({ ...f, licenceId: pin.licenceId }))
    }
    await writeFile(path.join(extractDir, 'mirage-pack.json'), JSON.stringify(record, null, 2), 'utf8')
    await writeFile(path.join(extractDir, 'NOTICE'), pin.licenceText || pin.licenceSummary, 'utf8')

    await rm(packDir, { recursive: true, force: true })
    await mkdir(path.dirname(packDir), { recursive: true })
    await rename(extractDir, packDir)

    const lib = await readLibrary(this.d.root)
    lib.packs = lib.packs.filter((p) => p.id !== pin.id)
    lib.packs.push({ id: pin.id, version: pin.version, state: 'installed', dir: `packs/${pin.id}` })
    await writeLibrary(this.d.root, lib)

    // Staging archive may be the source file for local import — only delete under staging/.
    const stagingArchive = path.join(this.d.root, 'staging', pin.id, `${pin.id}-${pin.version}.zip`)
    if (path.resolve(archivePath) === path.resolve(stagingArchive)) {
      await rm(archivePath, { force: true }).catch(() => {})
    }

    this.d.onProgress?.({ jobId, packId: pin.id, phase: 'done' })
    return { ok: true, record }
  }

  /** Re-hash installed files listed in mirage-pack.json. No network. */
  async verify(packId: string): Promise<PackJobResult> {
    if (this.d.flagOn && !this.d.flagOn()) return { ok: false, reason: 'flag-off' }
    const blocked = this.d.blocked?.()
    if (blocked) return { ok: false, reason: blocked }
    const pin = this.find(packId)
    if (!pin) return { ok: false, reason: 'unknown-pack' }
    const packDir = path.join(this.d.root, 'packs', packId)
    let record: SoundPackInstallRecord
    try {
      record = JSON.parse(await readFile(path.join(packDir, 'mirage-pack.json'), 'utf8')) as SoundPackInstallRecord
    } catch {
      return { ok: false, reason: 'corrupt' }
    }
    if (record.licenceDigest !== licenceDigest(pin.licenceId, pin.licenceText)) {
      record.state = 'corrupt'
      await writeFile(path.join(packDir, 'mirage-pack.json'), JSON.stringify(record, null, 2), 'utf8').catch(() => {})
      return { ok: false, reason: 'corrupt' }
    }
    for (const f of record.files) {
      if (!isSafePackPath(f.path)) return { ok: false, reason: 'bad-path' }
      const fp = path.join(packDir, ...f.path.split('/'))
      if (!within(path.resolve(fp), path.resolve(packDir))) return { ok: false, reason: 'bad-path' }
      try {
        if ((await stat(fp)).size !== f.size) throw new Error('size')
        if ((await hashFile(fp)) !== f.sha256) throw new Error('hash')
      } catch {
        record.state = 'corrupt'
        await writeFile(path.join(packDir, 'mirage-pack.json'), JSON.stringify(record, null, 2), 'utf8').catch(() => {})
        return { ok: false, reason: 'corrupt' }
      }
    }
    return { ok: true, record }
  }

  /**
   * Deletes only `<root>/packs/<id>/` after explicit confirm, then drops the library.json row.
   * Never touches factory content or paths outside that pack folder.
   */
  async remove(packId: string, opts: { confirmed: boolean }): Promise<PackJobResult> {
    if (!opts.confirmed) return { ok: false, reason: 'confirm-required' }
    if (this.d.flagOn && !this.d.flagOn()) return { ok: false, reason: 'flag-off' }
    const blocked = this.d.blocked?.()
    if (blocked) return { ok: false, reason: blocked }
    if (this.d.canManage && !this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (this.active) return { ok: false, reason: 'busy' }
    const pin = this.find(packId)
    if (!pin && !(await packDirExists(this.d.root, packId))) return { ok: false, reason: 'unknown-pack' }

    const jobId = `pack-${++this.jobSeq}`
    this.d.onProgress?.({ jobId, packId, phase: 'removing' })
    const packDir = path.join(this.d.root, 'packs', packId)
    const rootPacks = path.join(this.d.root, 'packs')
    if (!within(path.resolve(packDir), path.resolve(rootPacks)) || path.resolve(packDir) === path.resolve(rootPacks)) {
      return { ok: false, reason: 'root-excluded' }
    }
    await rm(packDir, { recursive: true, force: true })
    const lib = await readLibrary(this.d.root)
    lib.packs = lib.packs.filter((p) => p.id !== packId)
    await writeLibrary(this.d.root, lib)
    this.d.onProgress?.({ jobId, packId, phase: 'done' })
    return { ok: true }
  }

  /** Copy a local archive into staging then install (keeps source file intact). */
  async importLocalCopy(packId: string, archivePath: string): Promise<PackJobResult> {
    const gated = this.gate(packId)
    if (gated) return gated
    const pin = this.find(packId)!
    const staging = path.join(this.d.root, 'staging', pin.id)
    await mkdir(staging, { recursive: true })
    const dest = path.join(staging, `${pin.id}-${pin.version}.zip`)
    await copyFile(archivePath, dest)
    return this.installLocal(packId, dest)
  }
}

async function packDirExists(root: string, packId: string): Promise<boolean> {
  try {
    await stat(path.join(root, 'packs', packId, 'mirage-pack.json'))
    return true
  } catch {
    return false
  }
}

/** List installed pack ids from library.json (no absolute paths beyond root-relative dirs). */
export async function listInstalledPackIds(root: string): Promise<string[]> {
  const lib = await readLibrary(root)
  return lib.packs.map((p) => p.id)
}

export async function listPackDirNames(root: string): Promise<string[]> {
  try {
    return await readdir(path.join(root, 'packs'))
  } catch {
    return []
  }
}

/**
 * Loop browser feed: audio files from installed packs under `<root>/packs/<id>/`.
 * Skips missing/corrupt records; confines each `src` with `within` + safe relative paths.
 */
export async function listInstalledPackLoops(root: string): Promise<LoopEntry[]> {
  const lib = await readLibrary(root)
  const rootAbs = path.resolve(root)
  const out: LoopEntry[] = []
  for (const row of lib.packs) {
    if (row.state !== 'installed') continue
    const packDir = path.resolve(rootAbs, 'packs', row.id)
    if (!within(packDir, path.resolve(rootAbs, 'packs')) || packDir === path.resolve(rootAbs, 'packs')) continue
    let record: SoundPackInstallRecord
    try {
      record = JSON.parse(await readFile(path.join(packDir, 'mirage-pack.json'), 'utf8')) as SoundPackInstallRecord
    } catch {
      continue
    }
    if (record.id !== row.id || !Array.isArray(record.files)) continue
    const loops = loopsFromInstallRecord(record, packDir, {
      join: (dir, ...parts) => path.join(dir, ...parts)
    })
    for (const L of loops) {
      const abs = path.resolve(L.src)
      if (!within(abs, packDir)) continue
      out.push({ ...L, src: abs })
    }
  }
  return out
}

/** Catalogue ∪ installed rows for `soundPacks:list` (no absolute filesystem paths). */
export async function listSoundPackStatuses(
  root: string,
  pins: readonly SoundPackPin[]
): Promise<
  Array<{
    id: string
    displayName: string
    version: string
    state: string
    licenceSummary: string
    tags: string[]
    installedVersion: string | null
  }>
> {
  const lib = await readLibrary(root)
  const installed = new Map(lib.packs.map((p) => [p.id, p]))
  const seen = new Set<string>()
  const out: Array<{
    id: string
    displayName: string
    version: string
    state: string
    licenceSummary: string
    tags: string[]
    installedVersion: string | null
  }> = []
  for (const pin of pins) {
    seen.add(pin.id)
    const row = installed.get(pin.id)
    out.push({
      id: pin.id,
      displayName: pin.displayName,
      version: pin.version,
      state: row?.state ?? 'absent',
      licenceSummary: pin.licenceSummary,
      tags: [...pin.tags],
      installedVersion: row?.version ?? null
    })
  }
  for (const row of lib.packs) {
    if (seen.has(row.id)) continue
    out.push({
      id: row.id,
      displayName: row.id,
      version: row.version,
      state: row.state,
      licenceSummary: '',
      tags: ['pack'],
      installedVersion: row.version
    })
  }
  return out
}
