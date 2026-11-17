/**
 * Main side of disk-streamed sampler samples (protocol 42). Electron-free.
 *
 * A big UNPROTECTED sample is decoded once (same `decodeToStereo` path and project rate as a RAM clip) into a cache file in a
 * private per-session directory under the profile's userData (`<root>/<session>/<random>.pcm`, exclusive create; never the shared
 * cache). The service gets only the head (`streamClip` + clip chunks + `endClip`) and asks for further blocks with `streamNeed`
 * events; this class answers each ask with an `fs.read` at `frame * 8` sent as a binary chunk with flags 1. The service never
 * opens files or holds keys.
 *
 * Protected samples (source, protected folder, protected project or encrypted profile) never come here: the caller keeps them on
 * the RAM path (an encrypted decoded cache needs an owner decision). Offline renders keep the RAM path too (the service refuses
 * streamed zones offline). A streamed handle's service clip is only the head: it must only ever be used as a sampler zone.
 *
 * Cache files are kept for the session (identity = ref, size, mtime, rate, resampler quality) so a re-seeded host does not decode
 * again; unused files are evicted oldest first when the disk quota is reached; `dispose()` (lock, logout, quit, session change)
 * deletes the session directory, and the first use in a process purges whatever an earlier run left under the root.
 */
import { randomBytes } from 'node:crypto'
import { mkdir, open, rm, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { CHUNK_FLAG_STREAM_ANSWER, STREAM_BLOCK_FRAMES, STREAM_MAX_FRAMES, STREAM_MAX_HEAD_FRAMES, STREAM_MIN_BUDGET_BYTES, STREAM_MAX_BUDGET_BYTES, STREAM_PROTOCOL, type AudioEvent } from '../shared/audioProtocol'
import { encodeClipChunk } from '../shared/audioStream'
import type { SrcQuality } from '../shared/srcQuality'
import { decodeToStereo, type DecodeInput } from './audioDecode'
import type { AudioService } from './audioService'

/** Stereo float32: bytes per frame in the cache file and on the wire. */
const FRAME_BYTES = 8
/** Samples whose decoded size is above this stream from disk (bytes). 16 MiB = about 44 s of stereo at 48 kHz. */
export const DEFAULT_STREAM_THRESHOLD_BYTES = 16 * 1024 * 1024
/** Preloaded head per streamed sample (frames): 16 blocks = 1.37 s at 48 kHz, covers the reader's first asks. */
export const DEFAULT_STREAM_HEAD_FRAMES = STREAM_BLOCK_FRAMES * 16
/** RAM budget of the service's stream pool when no setting is given (bytes). */
export const DEFAULT_STREAM_BUDGET_BYTES = 512 * 1024 * 1024
/** Disk quota of one session's cache directory (bytes). */
export const DEFAULT_STREAM_QUOTA_BYTES = 8 * 1024 * 1024 * 1024
/** Head chunks sent per binary frame (frames; 256 KiB). */
const HEAD_CHUNK_FRAMES = 32768

export type StreamService = Pick<AudioService, 'request' | 'sendBinary' | 'addEventListener' | 'addReadyListener' | 'status' | 'protocolVersion'>

export interface SamplerStreamOptions {
  service: StreamService
  /** ffmpeg executable. */
  bin: string
  /** Root of the private cache (per profile, e.g. userData/tmp/sampler-stream). One subdirectory per session. */
  root: string
  decode?: typeof decodeToStereo
  srcQuality?: () => SrcQuality | undefined
  /** Decoded size above which a sample streams (bytes). */
  thresholdBytes?: number
  headFrames?: number
  /** RAM budget of the stream pool (bytes), read when the first sample streams on a (re)started service. */
  budgetBytes?: () => number
  quotaBytes?: number
}

export interface StreamSpec {
  handle: number
  /** Checked, UNPROTECTED media reference (a plain absolute path); part of the cache identity. */
  ref: string
  input: () => Promise<DecodeInput>
  sampleRate: number
  sourceChannels: number
  /** Estimated length in project frames (from the probe). */
  frames: number
}

interface CacheEntry {
  id: string
  file: string
  fh: FileHandle
  frames: number
  bytes: number
  sampleRate: number
  users: number
  lastUsed: number
}

const purgedRoots = new Map<string, Promise<void>>()

export class SamplerStreamer {
  private readonly o: SamplerStreamOptions
  private readonly dir: string
  private readonly decode: typeof decodeToStereo
  private readonly entries = new Map<string, CacheEntry>()
  private readonly pending = new Map<string, Promise<CacheEntry>>()
  private readonly handles = new Map<number, CacheEntry>()
  private readonly abort = new AbortController()
  private prepared: Promise<void> | null = null
  private budgetSent = false
  private closed = false
  private clock = 0
  private reserved = 0 // bytes of decodes in progress (quota)

  constructor(o: SamplerStreamOptions) {
    this.o = o
    this.dir = path.join(o.root, randomBytes(8).toString('hex'))
    this.decode = o.decode ?? decodeToStereo
    o.service.addEventListener((e) => this.onEvent(e))
    o.service.addReadyListener((restarted) => { if (restarted) void this.onRestart() })
  }

  /** True when a sample of `frames` project frames should stream (service speaks protocol 42, size above the threshold). */
  wants(frames: number): boolean {
    if (this.closed || this.o.service.protocolVersion < STREAM_PROTOCOL) return false
    if (!Number.isFinite(frames) || frames > STREAM_MAX_FRAMES) return false
    return frames * FRAME_BYTES > (this.o.thresholdBytes ?? DEFAULT_STREAM_THRESHOLD_BYTES)
  }

  has(handle: number): boolean { return this.handles.has(handle) }

  /** Session cache directory (tests, diagnostics). */
  get directory(): string { return this.dir }

  /**
   * Decodes (or reuses) the cache file and announces the handle to the service. Resolves when the head is in the service.
   * A failure leaves no service clip and no reference; the caller then falls back to the RAM path.
   */
  async load(spec: StreamSpec): Promise<{ ok: true; frames: number } | { ok: false; error: string }> {
    if (this.closed) return { ok: false, error: 'streaming is closed' }
    let entry: CacheEntry
    try {
      entry = await this.entryFor(spec)
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
    if (this.closed) return { ok: false, error: 'streaming is closed' }
    entry.users++
    entry.lastUsed = ++this.clock
    this.handles.set(spec.handle, entry)
    const r = await this.announce(spec.handle, entry)
    if (!r.ok) {
      this.handles.delete(spec.handle)
      entry.users--
      return r
    }
    return { ok: true, frames: entry.frames }
  }

  async unload(handle: number): Promise<void> {
    const entry = this.handles.get(handle)
    if (!entry) return
    this.handles.delete(handle)
    entry.users--
    entry.lastUsed = ++this.clock
    if (this.o.service.status === 'ready') await this.o.service.request({ type: 'unloadClip', handle })
  }

  /** Lock, logout, quit or a new session: stop answering, close and delete every cache file of this session. */
  async dispose(): Promise<void> {
    if (this.closed) return
    this.closed = true
    this.abort.abort()
    this.handles.clear()
    await Promise.allSettled([...this.pending.values()])
    for (const e of this.entries.values()) await e.fh.close().catch(() => undefined)
    this.entries.clear()
    await rm(this.dir, { recursive: true, force: true }).catch(() => undefined)
  }

  // ---------------------------------------------------------------- cache

  private async prepare(): Promise<void> {
    this.prepared ??= (async () => {
      let purge = purgedRoots.get(this.o.root)
      if (!purge) { // files of an earlier run; every streamer of this process waits for the same purge before creating its dir
        purge = rm(this.o.root, { recursive: true, force: true }).catch(() => undefined)
        purgedRoots.set(this.o.root, purge)
      }
      await purge
      await mkdir(this.dir, { recursive: true })
    })()
    return this.prepared
  }

  private async identity(spec: StreamSpec): Promise<string> {
    const st = await stat(spec.ref)
    return JSON.stringify([path.resolve(spec.ref).toLowerCase(), st.size, st.mtimeMs, spec.sampleRate, this.o.srcQuality?.() ?? null])
  }

  private async entryFor(spec: StreamSpec): Promise<CacheEntry> {
    const id = await this.identity(spec)
    const have = this.entries.get(id)
    if (have) return have
    let p = this.pending.get(id)
    if (!p) {
      p = this.decodeToFile(id, spec).finally(() => this.pending.delete(id))
      this.pending.set(id, p)
    }
    return p
  }

  private usedBytes(): number {
    let n = this.reserved
    for (const e of this.entries.values()) n += e.bytes
    return n
  }

  /** Makes room for `bytes` by deleting unused files, oldest first. False when the quota cannot hold it. */
  private async reserve(bytes: number): Promise<boolean> {
    const quota = this.o.quotaBytes ?? DEFAULT_STREAM_QUOTA_BYTES
    if (bytes > quota) return false
    const unused = [...this.entries.values()].filter((e) => e.users === 0).sort((a, b) => a.lastUsed - b.lastUsed)
    while (this.usedBytes() + bytes > quota) {
      const e = unused.shift()
      if (!e) return false
      this.entries.delete(e.id)
      await e.fh.close().catch(() => undefined)
      await rm(e.file, { force: true }).catch(() => undefined)
    }
    this.reserved += bytes
    return true
  }

  private async decodeToFile(id: string, spec: StreamSpec): Promise<CacheEntry> {
    await this.prepare()
    const estimate = (spec.frames + STREAM_BLOCK_FRAMES) * FRAME_BYTES
    if (!(await this.reserve(estimate))) throw new Error('the sample stream cache is full')
    const file = path.join(this.dir, `${randomBytes(16).toString('hex')}.pcm`)
    let w: FileHandle | null = null
    let total = 0
    try {
      w = await open(file, 'wx', 0o600)
      const gen = this.decode({ bin: this.o.bin, input: await spec.input(), sampleRate: spec.sampleRate, sourceChannels: spec.sourceChannels, signal: this.abort.signal, quality: this.o.srcQuality?.() })
      try {
        for (;;) {
          const n = await gen.next()
          if (n.done) { total = n.value; break }
          if (this.closed) throw new Error('cancelled')
          const s = n.value.samples
          await w.write(Buffer.from(s.buffer, s.byteOffset, s.byteLength), 0, s.byteLength, n.value.offsetFrames * FRAME_BYTES)
        }
      } finally {
        await gen.return(0).catch(() => undefined)
      }
      await w.close()
      w = null
      if (total < 1) throw new Error('the file has no audio')
      if (total > STREAM_MAX_FRAMES) throw new Error('the sample is too long to stream')
      if (this.closed) throw new Error('cancelled')
      const fh = await open(file, 'r')
      const entry: CacheEntry = { id, file, fh, frames: total, bytes: total * FRAME_BYTES, sampleRate: spec.sampleRate, users: 0, lastUsed: ++this.clock }
      this.entries.set(id, entry)
      return entry
    } catch (err) {
      await w?.close().catch(() => undefined)
      await rm(file, { force: true }).catch(() => undefined) // a partial file (ENOSPC, decode error, cancel) never stays
      throw err
    } finally {
      this.reserved -= estimate
    }
  }

  private async readFrames(entry: CacheEntry, frame: number, frames: number): Promise<Float32Array> {
    const out = new Float32Array(frames * 2) // zero past the end of the file
    const buf = Buffer.from(out.buffer)
    let done = 0
    while (done < buf.byteLength) {
      const r = await entry.fh.read(buf, done, buf.byteLength - done, frame * FRAME_BYTES + done)
      if (r.bytesRead === 0) break
      done += r.bytesRead
    }
    return out
  }

  // ---------------------------------------------------------------- service

  private async ensureBudget(): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.budgetSent) return { ok: true }
    const want = this.o.budgetBytes?.() ?? DEFAULT_STREAM_BUDGET_BYTES
    const bytes = Math.min(STREAM_MAX_BUDGET_BYTES, Math.max(STREAM_MIN_BUDGET_BYTES, Math.round(want)))
    const r = await this.o.service.request({ type: 'streamBudget', bytes })
    // Fixed once streaming started (an earlier session of this service): the service keeps its pool, which is fine.
    if (!r.ok && !/fixed once streaming started/.test(r.error)) return r
    this.budgetSent = true
    return { ok: true }
  }

  /** streamClip, the head as clip chunks, endClip with the head length. On failure the service clip is dropped. */
  private async announce(handle: number, entry: CacheEntry): Promise<{ ok: true } | { ok: false; error: string }> {
    const svc = this.o.service
    const budget = await this.ensureBudget()
    if (!budget.ok) return budget
    const want = Math.min(STREAM_MAX_HEAD_FRAMES, Math.max(1, this.o.headFrames ?? DEFAULT_STREAM_HEAD_FRAMES), entry.frames)
    const a = await svc.request({ type: 'streamClip', handle, sampleRate: entry.sampleRate, frames: entry.frames, headFrames: want })
    if (!a.ok) return a
    const replied = Number((a.result as Record<string, unknown> | undefined)?.['headFrames'])
    const head = Math.min(entry.frames, Number.isInteger(replied) && replied > 0 ? replied : want)
    try {
      for (let off = 0; off < head; off += HEAD_CHUNK_FRAMES) {
        const n = Math.min(HEAD_CHUNK_FRAMES, head - off)
        if (!svc.sendBinary(encodeClipChunk(handle, off, await this.readFrames(entry, off, n)))) throw new Error('engine not ready')
      }
      const e = await svc.request({ type: 'endClip', handle, frames: head })
      if (!e.ok) throw new Error(e.error)
      return { ok: true }
    } catch (err) {
      if (svc.status === 'ready') await svc.request({ type: 'unloadClip', handle }).catch(() => undefined)
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  }

  /** Answers one ask. An ask for an unknown handle or past the end is ignored (the service times it out as a read failure). */
  private onEvent(e: AudioEvent): void {
    if (e.name !== 'streamNeed' || this.closed) return
    const handle = e.data['handle'], frame = e.data['frame'], frames = e.data['frames']
    if (typeof handle !== 'number' || typeof frame !== 'number' || typeof frames !== 'number') return
    const entry = this.handles.get(handle)
    if (!entry || !Number.isInteger(frame) || !Number.isInteger(frames) || frame < 0 || frames < 1 || frames > STREAM_BLOCK_FRAMES || frame >= entry.frames) return
    void this.readFrames(entry, frame, frames).then((pcm) => {
      if (this.closed || this.handles.get(handle) !== entry) return
      this.o.service.sendBinary(encodeClipChunk(handle, frame, pcm, CHUNK_FLAG_STREAM_ANSWER))
    }, () => undefined)
  }

  /** The service lost every clip and its pool: send the budget again and announce every streamed handle again. */
  private async onRestart(): Promise<void> {
    this.budgetSent = false
    for (const [handle, entry] of [...this.handles]) {
      if (this.closed) return
      const r = await this.announce(handle, entry)
      if (!r.ok && this.handles.get(handle) === entry) { this.handles.delete(handle); entry.users-- }
    }
  }
}
