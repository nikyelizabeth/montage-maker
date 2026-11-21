/**
 * Capture save-last-N ring (CAP-markers-replay). Electron-free. A bounded rolling buffer of the encoder chunks the Capture controller
 * already receives, kept in whole time segments `<captureDir>/ring/r<N>.mmring` (+ `init.mmring`, the first chunk, which a playable clip
 * needs and which is never trimmed). It is the ONE shared buffer: Live replay adapters (P-replay-*) read it, they do not make a second.
 *
 * Same sealing contract as the path-B writer: a protected profile seals every record with AES-256-GCM BEFORE it touches the disk (no
 * plaintext temp, no shared cache); a locked profile refuses to buffer. Same record framing: u32 len + body + u32 crc32(body), body =
 * u32 seq + f64 tMs + chunk. The ring is disposable by design: `dispose` and `purgeRings` delete it; the recording itself is never
 * touched by ring failures (the controller turns a ring error into a notice and keeps recording).
 *
 * Saving a clip writes a NEW capture through `CaptureStore` (same writer, same journal, same encryption), never in place, and a cancelled
 * or failed save removes only that new partial capture.
 */
import { mkdir, open, readFile, rm, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { decryptBuffer, encryptBuffer } from './crypto'
import { crc32, type Protection } from './recordingStore'
import type { CaptureJournal, CaptureStore } from './captureStore'
import { REPLAY_DEFAULT_MAX_BYTES, REPLAY_SEGMENT_SECONDS, clampReplaySeconds, trimRing, type ReplayStatus, type RingSegmentInfo } from '../shared/captureReplay'

const MAGIC = Buffer.from('MMRNG1\0\0', 'latin1')
const HEADER = 8
const MAX_BODY = 16 * 1024 * 1024

export interface RingOptions { keepSeconds: number; maxBytes?: number; segmentSeconds?: number }
interface Seg extends RingSegmentInfo { index: number }
export interface RingClip { init: Uint8Array | null; chunks: { tMs: number; data: Uint8Array }[]; seconds: number; bytes: number }

export class CaptureRing {
  private readonly dir: string
  private readonly prot: Protection
  private readonly keepMs: number
  private readonly maxBytes: number
  private readonly segMs: number
  private segs: Seg[] = []
  private fh: FileHandle | null = null
  private seq = 0
  private base = -1
  private hasInit = false
  private truncated = false
  private disposed = false
  private lastNotice: string | null = null

  constructor(dir: string, prot: Protection, o: RingOptions) {
    this.dir = path.join(dir, 'ring')
    this.prot = prot
    this.keepMs = clampReplaySeconds(o.keepSeconds) * 1000
    this.maxBytes = o.maxBytes ?? REPLAY_DEFAULT_MAX_BYTES
    this.segMs = (o.segmentSeconds ?? REPLAY_SEGMENT_SECONDS) * 1000
  }

  private seal(body: Buffer): Buffer {
    let out = body
    if (this.prot.protected) {
      const key = this.prot.key()
      if (!key) throw new Error('The profile is locked; the buffer cannot be kept.')
      out = encryptBuffer(key, body)
      body.fill(0)
    }
    if (out.length > MAX_BODY) throw new Error('A recorded chunk is too large.')
    const rec = Buffer.alloc(8 + out.length)
    rec.writeUInt32LE(out.length, 0)
    out.copy(rec, 4)
    rec.writeUInt32LE(crc32(out), 4 + out.length)
    return rec
  }

  private frame(tMs: number, chunk: Uint8Array): Buffer {
    const body = Buffer.alloc(12 + chunk.length)
    body.writeUInt32LE(this.seq++, 0)
    body.writeDoubleLE(tMs, 4)
    Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).copy(body, 12)
    return this.seal(body)
  }

  private async openSegment(index: number): Promise<void> {
    if (this.fh) { await this.fh.sync().catch(() => {}); await this.fh.close() }
    this.fh = await open(path.join(this.dir, `r${index}.mmring`), 'wx')
    await this.fh.write(MAGIC)
  }

  /** Appends one chunk stamped `tMs` (recorded milliseconds). Throws on lock/disk errors; the caller turns that into a notice. */
  async push(chunk: Uint8Array, tMs: number): Promise<void> {
    if (this.disposed) return
    if (this.prot.protected && !this.prot.key()) throw new Error('The profile is locked; the buffer cannot be kept.')
    await mkdir(this.dir, { recursive: true })
    if (!this.hasInit) {
      const fh = await open(path.join(this.dir, 'init.mmring'), 'wx')
      try { const rec = this.frame(tMs, chunk); await fh.write(MAGIC); await fh.write(rec); await fh.sync() } finally { await fh.close() }
      this.hasInit = true
      this.base = tMs
      return
    }
    const index = Math.max(0, Math.floor((tMs - this.base) / this.segMs))
    const last = this.segs[this.segs.length - 1]
    if (!last || last.index !== index) {
      await this.openSegment(index)
      this.segs.push({ index, startMs: tMs, endMs: tMs, bytes: HEADER })
    }
    const cur = this.segs[this.segs.length - 1]!
    const rec = this.frame(tMs, chunk)
    await this.fh!.write(rec)
    cur.endMs = Math.max(cur.endMs, tMs)
    cur.bytes += rec.length
    await this.trim()
  }

  private async trim(): Promise<void> {
    const { drop, truncated } = trimRing(this.segs, this.keepMs, this.maxBytes)
    if (truncated) { this.truncated = true; this.lastNotice = 'The buffer hit its disk limit, so it keeps less than the time you asked for.' }
    for (let i = 0; i < drop; i++) {
      const s = this.segs[i]!
      await rm(path.join(this.dir, `r${s.index}.mmring`), { force: true })
    }
    if (drop) this.segs.splice(0, drop)
  }

  get status(): ReplayStatus {
    const first = this.segs[0]
    const lastSeg = this.segs[this.segs.length - 1]
    const held = first && lastSeg ? Math.max(0, lastSeg.endMs - first.startMs) / 1000 : 0
    return {
      enabled: !this.disposed, keepSeconds: this.keepMs / 1000, heldSeconds: Math.round(held * 100) / 100,
      heldBytes: this.segs.reduce((n, s) => n + s.bytes, 0), maxBytes: this.maxBytes, truncated: this.truncated, notice: this.lastNotice
    }
  }

  private async readFile(file: string): Promise<{ tMs: number; data: Uint8Array }[]> {
    const buf = await readFile(file)
    if (buf.length < HEADER || !buf.subarray(0, 8).equals(MAGIC)) throw new Error('The buffer file is damaged.')
    const out: { tMs: number; data: Uint8Array }[] = []
    let pos = HEADER
    const key = this.prot.protected ? this.prot.key() : null
    if (this.prot.protected && !key) throw new Error('The profile is locked; the buffer cannot be read.')
    while (pos + 4 <= buf.length) {
      const len = buf.readUInt32LE(pos)
      if (len < 12 || len > MAX_BODY || pos + 8 + len > buf.length) break // a half-written tail record is simply not part of the clip
      const body = buf.subarray(pos + 4, pos + 4 + len)
      if (buf.readUInt32LE(pos + 4 + len) !== crc32(body)) break
      const plain = key ? decryptBuffer(key, body) : body
      out.push({ tMs: plain.readDoubleLE(4), data: Uint8Array.from(plain.subarray(12)) })
      pos += 8 + len
    }
    return out
  }

  /** The retained clip (init chunk + whole segments). Reads closed and in-progress segments; capture keeps running. */
  async readClip(): Promise<RingClip> {
    const init = this.hasInit ? (await this.readFile(path.join(this.dir, 'init.mmring')))[0]?.data ?? null : null
    const chunks: { tMs: number; data: Uint8Array }[] = []
    for (const s of [...this.segs]) chunks.push(...(await this.readFile(path.join(this.dir, `r${s.index}.mmring`))))
    const seconds = chunks.length ? (chunks[chunks.length - 1]!.tMs - chunks[0]!.tMs) / 1000 : 0
    const bytes = chunks.reduce((n, c) => n + c.data.length, init?.length ?? 0)
    return { init, chunks, seconds: Math.round(seconds * 100) / 100, bytes }
  }

  /** Preview before commit: what a save would contain, without writing anything. */
  async preview(): Promise<{ seconds: number; chunks: number; bytes: number }> {
    const c = await this.readClip()
    return { seconds: c.seconds, chunks: c.chunks.length + (c.init ? 1 : 0), bytes: c.bytes }
  }

  /**
   * Saves the retained clip as a NEW capture through the shared writer. The live capture is untouched. A cancel or failure removes only
   * the partial new capture. Returns null when cancelled or when there is nothing to save.
   */
  async saveLast(store: CaptureStore, label: string, signal?: { aborted: boolean }): Promise<CaptureJournal | null> {
    const clip = await this.readClip()
    if (!clip.init || clip.chunks.length === 0) return null
    const w = await store.begin(label)
    try {
      await w.write(clip.init)
      for (const c of clip.chunks) {
        if (signal?.aborted) { await w.abandon(); await store.discardCapture(w.id); return null }
        await w.write(c.data)
      }
      return await w.finish()
    } catch (e) {
      await w.abandon()
      await store.discardCapture(w.id).catch(() => {})
      throw e
    }
  }

  /** Stops buffering and deletes the ring files (stop, lock or profile switch). */
  async dispose(): Promise<void> {
    this.disposed = true
    if (this.fh) await this.fh.close().catch(() => {})
    this.fh = null
    this.segs = []
    await rm(this.dir, { recursive: true, force: true })
  }
}
