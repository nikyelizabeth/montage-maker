/**
 * Capture path-B writer (CAP-record-core). Electron-free. Same crash/encryption contract as `recordingStore.ts` (MMREC1), but for
 * opaque encoder output chunks instead of audio frames: a capture is `<root>/<id>/` with `capture.json` and append-only segment
 * files `s<N>.mmcap`, each record flushed with fsync. Protected profiles seal every chunk with AES-256-GCM BEFORE it reaches the
 * disk (no plaintext temp, no shared cache); a locked profile refuses to record and never falls back to plain files.
 *
 *   header  "MMCAP1\0\0" + u32 segment index                      (12 bytes)
 *   record* u32 bodyLen + body + u32 crc32(body)
 *   body    u32 seq + chunk bytes (plain) | AES-256-GCM(that body) (protected)
 *
 * A crash can only damage the record being written. Recovery keeps every complete checksummed contiguous record, reports a damaged
 * tail, and never deletes or rewrites anything: the user decides (`discardCapture` is only called on an explicit request).
 */
import { mkdir, open, readdir, readFile, rename, rm, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import { crc32, type Protection } from './recordingStore'
import { cleanMarkers, type Marker } from '../shared/montage/markers'
import { cleanManifest, type AudioManifest } from '../shared/captureAudioTracks'

export type CaptureFileState = 'recording' | 'paused' | 'stopped'

export interface CaptureJournal {
  format: 1
  id: string
  createdAt: number
  sourceLabel: string
  protected: boolean
  domain?: string
  state: CaptureFileState
  /** Number of segments opened so far. */
  segments: number
  /** Chunks flushed when the capture was stopped normally. */
  chunks?: number
}

export interface SegmentScan { index: number; chunks: number; bytes: number; damagedBytes: number; problem?: string }

export interface CaptureScan {
  id: string
  journal: CaptureJournal | null
  problems: string[]
  segments: SegmentScan[]
  locked: boolean
}

const MAGIC = Buffer.from('MMCAP1\0\0', 'latin1')
const HEADER = 12
const MAX_BODY = 16 * 1024 * 1024
const ID_RE = /^[0-9a-f]{32}$/
const SEG_RE = /^s(\d{1,5})\.mmcap$/

const MARKERS_FILE = 'markers.json'
const AUDIO_FILE = 'audio-tracks.json'

async function writeAtomic(file: string, data: string | Buffer): Promise<void> {
  const tmp = `${file}.tmp`
  const fh = await open(tmp, 'w')
  try {
    await fh.writeFile(data)
    await fh.sync()
  } finally {
    await fh.close()
  }
  await rename(tmp, file)
}

function parseJournal(text: string, id: string): CaptureJournal | null {
  try {
    const j = JSON.parse(text) as Record<string, unknown>
    if (j['format'] !== 1 || j['id'] !== id || typeof j['protected'] !== 'boolean' || typeof j['sourceLabel'] !== 'string') return null
    if (j['state'] !== 'recording' && j['state'] !== 'paused' && j['state'] !== 'stopped') return null
    if (!Number.isInteger(j['segments']) || (j['segments'] as number) < 0) return null
    if (j['protected'] && (typeof j['domain'] !== 'string' || !/^[0-9a-f]{32}$/.test(j['domain']))) return null
    return j as unknown as CaptureJournal
  } catch {
    return null
  }
}

export class CaptureWriter {
  private fh: FileHandle | null = null
  private seq = 0
  private done = false

  private readonly dir: string
  private readonly j: CaptureJournal
  private readonly prot: Protection

  constructor(dir: string, j: CaptureJournal, prot: Protection) {
    this.dir = dir
    this.j = j
    this.prot = prot
  }

  get id(): string { return this.j.id }
  get chunksWritten(): number { return this.seq }

  async openSegment(): Promise<void> {
    if (this.done) throw new Error('The capture is already closed.')
    if (this.fh) await this.fh.close()
    const index = this.j.segments
    const fh = await open(path.join(this.dir, `s${index}.mmcap`), 'wx')
    const head = Buffer.alloc(HEADER)
    MAGIC.copy(head, 0)
    head.writeUInt32LE(index, 8)
    await fh.write(head)
    await fh.sync()
    this.fh = fh
    this.j.segments = index + 1
    await writeAtomic(path.join(this.dir, 'capture.json'), JSON.stringify(this.j))
  }

  /** Appends one encoder chunk and flushes it before resolving. */
  async write(chunk: Uint8Array): Promise<void> {
    if (this.done) throw new Error('The capture is already closed.')
    if (!this.fh) await this.openSegment()
    let body: Buffer = Buffer.alloc(4 + chunk.length)
    body.writeUInt32LE(this.seq, 0)
    Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).copy(body, 4)
    if (this.prot.protected) {
      const key = this.prot.key()
      if (!key) throw new Error('The profile is locked; the recording cannot be saved.')
      const sealed = encryptBuffer(key, body)
      body.fill(0)
      body = sealed
    }
    if (body.length > MAX_BODY) throw new Error('A recorded chunk is too large.')
    const rec = Buffer.alloc(8 + body.length)
    rec.writeUInt32LE(body.length, 0)
    body.copy(rec, 4)
    rec.writeUInt32LE(crc32(body), 4 + body.length)
    await this.fh!.write(rec)
    await this.fh!.sync()
    this.seq++
  }

  /** Pause: closes the open segment so a resume starts a fresh one; everything already written stays recoverable. */
  async pause(): Promise<void> {
    if (this.done) return
    if (this.fh) await this.fh.close()
    this.fh = null
    this.j.state = 'paused'
    await writeAtomic(path.join(this.dir, 'capture.json'), JSON.stringify(this.j))
  }

  async resume(): Promise<void> {
    if (this.done) throw new Error('The capture is already closed.')
    this.j.state = 'recording'
    await this.openSegment()
  }

  async finish(): Promise<CaptureJournal> {
    if (!this.done) {
      this.done = true
      if (this.fh) await this.fh.close().catch(() => {})
      this.fh = null
      this.j.state = 'stopped'
      this.j.chunks = this.seq
      await writeAtomic(path.join(this.dir, 'capture.json'), JSON.stringify(this.j))
    }
    return this.j
  }

  /** Closes files WITHOUT marking the capture stopped, so a failed capture stays recoverable. */
  async abandon(): Promise<void> {
    if (this.done) return
    this.done = true
    if (this.fh) await this.fh.close().catch(() => {})
    this.fh = null
  }
}

export class CaptureStore {
  private readonly root: string
  private readonly protection: () => Protection

  constructor(root: string, protection: () => Protection) {
    this.root = root
    this.protection = protection
  }

  private dirOf(id: string): string {
    if (!ID_RE.test(id)) throw new Error('Bad capture id.')
    return path.join(this.root, id)
  }

  async begin(sourceLabel: string): Promise<CaptureWriter> {
    const prot = this.protection()
    if (prot.protected && !prot.key()) throw new Error('The profile is locked; unlock it to record.')
    const id = randomBytes(16).toString('hex')
    const dir = this.dirOf(id)
    await mkdir(dir, { recursive: true })
    const j: CaptureJournal = {
      format: 1, id, createdAt: Date.now(), sourceLabel, protected: prot.protected,
      ...(prot.protected ? { domain: prot.domain } : {}), state: 'recording', segments: 0
    }
    await writeAtomic(path.join(dir, 'capture.json'), JSON.stringify(j))
    const w = new CaptureWriter(dir, j, prot)
    await w.openSegment()
    return w
  }

  /** Lists captures with their state; touches nothing. A protected capture is `locked` while its key is unavailable. */
  async scan(): Promise<CaptureScan[]> {
    let ids: string[]
    try { ids = (await readdir(this.root)).filter((n) => ID_RE.test(n)) } catch { return [] }
    const out: CaptureScan[] = []
    for (const id of ids) out.push(await this.scanOne(id))
    return out
  }

  async scanOne(id: string): Promise<CaptureScan> {
    const dir = this.dirOf(id)
    const problems: string[] = []
    let journal: CaptureJournal | null = null
    try { journal = parseJournal(await readFile(path.join(dir, 'capture.json'), 'utf8'), id) } catch { /* reported below */ }
    if (!journal) problems.push('The capture journal is missing or damaged; the segment files are kept untouched.')
    const prot = this.protection()
    const key = prot.protected ? prot.key() : null
    const locked = !!(journal?.protected && (!prot.protected || prot.domain !== journal.domain || !key))
    if (locked) problems.push('This capture belongs to a locked profile.')
    const names = (await readdir(dir).catch(() => [] as string[])).filter((n) => SEG_RE.test(n))
    names.sort((a, b) => Number(SEG_RE.exec(a)![1]) - Number(SEG_RE.exec(b)![1]))
    const segments: SegmentScan[] = []
    for (const n of names) segments.push(await this.scanSegment(path.join(dir, n), Number(SEG_RE.exec(n)![1]), journal?.protected ? (locked ? 'locked' : key) : null))
    for (const s of segments) if (s.problem) problems.push(`Segment ${s.index}: ${s.problem}`)
    return { id, journal, problems, segments, locked }
  }

  private async scanSegment(file: string, index: number, key: BufferKey | 'locked' | null): Promise<SegmentScan> {
    const buf = await readFile(file)
    if (buf.length < HEADER || !buf.subarray(0, 8).equals(MAGIC)) return { index, chunks: 0, bytes: 0, damagedBytes: buf.length, problem: 'unreadable header' }
    let pos = HEADER
    let chunks = 0
    let bytes = 0
    let first = -1 // sequence numbers run across segments; within one they must be contiguous
    let problem: string | undefined
    while (pos + 4 <= buf.length) {
      const len = buf.readUInt32LE(pos)
      if (len < 4 || len > MAX_BODY || pos + 8 + len > buf.length) { problem = 'cut-off or damaged tail'; break }
      const body = buf.subarray(pos + 4, pos + 4 + len)
      if (buf.readUInt32LE(pos + 4 + len) !== crc32(body)) { problem = 'checksum mismatch'; break }
      if (key && key !== 'locked') {
        try {
          const plain = decryptBuffer(key, body)
          const seq = plain.readUInt32LE(0)
          if (first >= 0 && seq !== first + chunks) { problem = 'chunk out of order'; break }
          if (first < 0) first = seq
          bytes += plain.length - 4
        } catch { problem = 'chunk could not be decrypted'; break }
      } else if (!key) {
        const seq = body.readUInt32LE(0)
        if (first >= 0 && seq !== first + chunks) { problem = 'chunk out of order'; break }
        if (first < 0) first = seq
        bytes += body.length - 4
      }
      chunks++
      pos += 8 + len
    }
    if (!problem && pos < buf.length) problem = 'cut-off or damaged tail'
    return { index, chunks, bytes, damagedBytes: buf.length - pos, ...(problem ? { problem } : {}) }
  }

  currentProtection(): Protection { return this.protection() }

  /** Capture directory (for the replay ring, which lives beside the segments). */
  captureDir(id: string): string { return this.dirOf(id) }

  /**
   * Markers saved with the capture (shared `Marker` model, same cleaner as project markers). Atomic replace; a protected profile seals
   * the file (names are user content) and a locked one refuses rather than writing plaintext.
   */
  async saveMarkers(id: string, markers: readonly Marker[]): Promise<void> {
    const prot = this.protection()
    const text = JSON.stringify({ format: 1, markers })
    if (prot.protected) {
      const key = prot.key()
      if (!key) throw new Error('The profile is locked; markers cannot be saved.')
      await writeAtomic(path.join(this.dirOf(id), MARKERS_FILE), encryptBuffer(key, Buffer.from(text, 'utf8')))
    } else {
      await writeAtomic(path.join(this.dirOf(id), MARKERS_FILE), text)
    }
  }

  async loadMarkers(id: string): Promise<Marker[]> {
    let raw: Buffer
    try { raw = await readFile(path.join(this.dirOf(id), MARKERS_FILE)) } catch { return [] }
    const prot = this.protection()
    try {
      const text = prot.protected ? decryptBuffer(prot.key() ?? (() => { throw new Error('locked') })(), raw).toString('utf8') : raw.toString('utf8')
      const j = JSON.parse(text) as { markers?: unknown }
      return cleanMarkers(j.markers) ?? []
    } catch { return [] }
  }

  /** Audio-track layout of a capture (CAP-audio-tracks). Same sealing rule as markers: protected profiles never get a plaintext file. */
  async saveAudioManifest(id: string, manifest: AudioManifest): Promise<void> {
    const prot = this.protection()
    const text = JSON.stringify(manifest)
    if (prot.protected) {
      const key = prot.key()
      if (!key) throw new Error('The profile is locked; the audio track layout cannot be saved.')
      await writeAtomic(path.join(this.dirOf(id), AUDIO_FILE), encryptBuffer(key, Buffer.from(text, 'utf8')))
    } else {
      await writeAtomic(path.join(this.dirOf(id), AUDIO_FILE), text)
    }
  }

  async loadAudioManifest(id: string): Promise<AudioManifest | null> {
    let raw: Buffer
    try { raw = await readFile(path.join(this.dirOf(id), AUDIO_FILE)) } catch { return null }
    const prot = this.protection()
    try {
      const text = prot.protected ? decryptBuffer(prot.key() ?? (() => { throw new Error('locked') })(), raw).toString('utf8') : raw.toString('utf8')
      return cleanManifest(JSON.parse(text))
    } catch { return null }
  }

  /** Deletes leftover replay rings (disposable buffers) of every capture, e.g. after a crash. Recordings and markers are untouched. */
  async purgeRings(): Promise<void> {
    let ids: string[]
    try { ids = (await readdir(this.root)).filter((n) => ID_RE.test(n)) } catch { return }
    for (const id of ids) await rm(path.join(this.root, id, 'ring'), { recursive: true, force: true })
  }

  /** Only for an explicit user request. */
  async discardCapture(id: string): Promise<void> {
    await rm(this.dirOf(id), { recursive: true, force: true })
  }
}
