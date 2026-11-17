/**
 * Clip streaming to the audio service (DAW-B7a). Pure: no Node or Electron imports.
 *
 * Decoded audio always travels as interleaved stereo float32 at the project sample rate, in chunks inside binary frames (type 1).
 * Chunk payload (little endian): u32 handle, u32 offsetFrames, u32 frames, u32 flags (0 clip chunk, 1 stream answer from
 * protocol 42), then frames*2 float32 samples. decodeClipChunk only accepts clip chunks (flags 0).
 * The service never sees a path or a key: only an opaque numeric handle chosen by main (`loadClip`).
 */
import { MAX_BINARY_BYTES } from './audioProtocol'

export const CHUNK_HEADER_BYTES = 16
export const CHANNELS = 2
export const BYTES_PER_FRAME = CHANNELS * 4
/** Largest chunk the frame limit allows. */
export const MAX_CHUNK_FRAMES = Math.floor((MAX_BINARY_BYTES - CHUNK_HEADER_BYTES) / BYTES_PER_FRAME)
/** Default chunk: 32768 frames = 256 KiB (0.68 s at 48 kHz). */
export const DEFAULT_CHUNK_FRAMES = 32768
/** A clip may hold at most 2^32-1 frames (the u32 offset); about 24 h at 48 kHz. */
export const MAX_CLIP_FRAMES = 0xffffffff
export const MAX_SOURCE_CHANNELS = 8

export interface ClipChunk { handle: number; offsetFrames: number; frames: number; samples: Float32Array }

/**
 * Builds the payload of a binary PCM frame. `samples` is interleaved stereo (length = 2 * frames). `flags` 0 = clip chunk;
 * 1 = answer to a `streamNeed` ask (protocol 42, CHUNK_FLAG_STREAM_ANSWER; offset = the asked block's first frame).
 */
export function encodeClipChunk(handle: number, offsetFrames: number, samples: Float32Array, flags: 0 | 1 = 0): Uint8Array {
  const frames = samples.length / CHANNELS
  if (flags !== 0 && flags !== 1) throw new Error('bad chunk flags')
  if (!Number.isInteger(frames) || frames < 1 || frames > MAX_CHUNK_FRAMES) throw new Error('bad chunk size')
  if (!Number.isInteger(handle) || handle < 1 || handle > 0xffffffff) throw new Error('bad handle')
  if (!Number.isInteger(offsetFrames) || offsetFrames < 0 || offsetFrames + frames > MAX_CLIP_FRAMES) throw new Error('bad offset')
  const out = new Uint8Array(CHUNK_HEADER_BYTES + frames * BYTES_PER_FRAME)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, handle, true)
  dv.setUint32(4, offsetFrames, true)
  dv.setUint32(8, frames, true)
  dv.setUint32(12, flags, true)
  // Samples are written explicitly little endian, so the layout does not depend on the host.
  for (let i = 0; i < samples.length; i++) dv.setFloat32(CHUNK_HEADER_BYTES + i * 4, samples[i]!, true)
  return out
}

export type DecodedChunk = { ok: true; value: ClipChunk } | { ok: false; error: string }

/** Validates and parses a binary PCM payload (the native side applies the same rules). Rejects NaN/Infinity samples. */
export function decodeClipChunk(payload: Uint8Array): DecodedChunk {
  if (payload.byteLength < CHUNK_HEADER_BYTES + BYTES_PER_FRAME) return { ok: false, error: 'chunk too short' }
  const dv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength)
  const handle = dv.getUint32(0, true)
  const offsetFrames = dv.getUint32(4, true)
  const frames = dv.getUint32(8, true)
  if (dv.getUint32(12, true) !== 0) return { ok: false, error: 'unknown chunk flags' }
  if (handle < 1) return { ok: false, error: 'bad handle' }
  if (frames < 1 || frames > MAX_CHUNK_FRAMES) return { ok: false, error: 'bad chunk frame count' }
  if (payload.byteLength !== CHUNK_HEADER_BYTES + frames * BYTES_PER_FRAME) return { ok: false, error: 'chunk length mismatch' }
  if (offsetFrames + frames > MAX_CLIP_FRAMES) return { ok: false, error: 'chunk beyond clip limit' }
  const samples = new Float32Array(frames * CHANNELS)
  for (let i = 0; i < samples.length; i++) {
    const s = dv.getFloat32(CHUNK_HEADER_BYTES + i * 4, true)
    if (!Number.isFinite(s)) return { ok: false, error: 'non-finite sample' }
    samples[i] = s
  }
  return { ok: true, value: { handle, offsetFrames, frames, samples } }
}

// ---------------------------------------------------------------- resample length

/**
 * Frames FFmpeg's `aresample` produces for `srcFrames` at `fromRate` converted to `toRate`: ceil(n * to / from). The decoder
 * reports the real count; this is for the `loadClip` announcement before decoding ends and is exact for equal rates.
 * Real output can differ by a frame or two because of filter flush, so the service treats `frames` as an upper bound and
 * the stream ends with the actual count (see decodeToStereo `totalFrames`).
 */
export function resampledLength(srcFrames: number, fromRate: number, toRate: number): number {
  if (!(fromRate > 0) || !(toRate > 0) || srcFrames < 0) throw new Error('bad rate or length')
  if (fromRate === toRate) return srcFrames
  return Math.ceil((srcFrames * toRate) / fromRate)
}

// ---------------------------------------------------------------- downmix

const SQRT_HALF = Math.SQRT1_2
/**
 * Documented downmix rule to stereo (surround is `planned`; this is only so such files play sensibly). Channel order is
 * FFmpeg's default for the count: 3 = FL FR FC; 4 = FL FR BL BR; 5 = FL FR FC BL BR; 6 = FL FR FC LFE BL BR;
 * 8 = FL FR FC LFE BL BR SL SR. L = FL + 0.7071*(FC + BL + SL), R likewise, LFE dropped, and the sum is divided by the sum
 * of the gains so a full-scale input cannot exceed full scale. Mono is centred: L = R = x (no attenuation; the track's pan
 * law places it). Other counts (7 or more than 8 are rejected; 2 passes through bit-exactly).
 * Returns per-output-channel weights over the input channels.
 */
export function downmixMatrix(channels: number): { left: number[]; right: number[] } | null {
  if (!Number.isInteger(channels) || channels < 1 || channels > MAX_SOURCE_CHANNELS) return null
  const z = (n: number): number[] => new Array<number>(n).fill(0)
  const L = z(channels)
  const R = z(channels)
  const norm = (w: number[], v: number[], g: number): void => {
    for (let i = 0; i < w.length; i++) { w[i] = (w[i] ?? 0) / g; v[i] = (v[i] ?? 0) / g }
  }
  switch (channels) {
    case 1: L[0] = 1; R[0] = 1; break
    case 2: L[0] = 1; R[1] = 1; break
    case 3: L[0] = 1; R[1] = 1; L[2] = SQRT_HALF; R[2] = SQRT_HALF; norm(L, R, 1 + SQRT_HALF); break
    case 4: L[0] = 1; R[1] = 1; L[2] = SQRT_HALF; R[3] = SQRT_HALF; norm(L, R, 1 + SQRT_HALF); break
    case 5: L[0] = 1; R[1] = 1; L[2] = SQRT_HALF; R[2] = SQRT_HALF; L[3] = SQRT_HALF; R[4] = SQRT_HALF; norm(L, R, 1 + 2 * SQRT_HALF); break
    case 6: L[0] = 1; R[1] = 1; L[2] = SQRT_HALF; R[2] = SQRT_HALF; L[4] = SQRT_HALF; R[5] = SQRT_HALF; norm(L, R, 1 + 2 * SQRT_HALF); break
    case 8:
      L[0] = 1; R[1] = 1; L[2] = SQRT_HALF; R[2] = SQRT_HALF; L[4] = SQRT_HALF; R[5] = SQRT_HALF; L[6] = SQRT_HALF; R[7] = SQRT_HALF
      norm(L, R, 1 + 3 * SQRT_HALF)
      break
    default:
      return null // 7 channels: unknown layout, refused rather than guessed
  }
  return { left: L, right: R }
}

/** Mixes interleaved `channels`-channel float samples to interleaved stereo. Stereo input is copied unchanged (bit-exact). */
export function downmixToStereo(input: Float32Array, channels: number): Float32Array {
  const m = downmixMatrix(channels)
  if (!m) throw new Error(`unsupported channel count ${channels}`)
  const frames = Math.floor(input.length / channels)
  const out = new Float32Array(frames * 2)
  if (channels === 2) {
    out.set(input.subarray(0, frames * 2))
    return out
  }
  for (let f = 0; f < frames; f++) {
    let l = 0
    let r = 0
    for (let c = 0; c < channels; c++) {
      const x = input[f * channels + c]!
      l += x * m.left[c]!
      r += x * m.right[c]!
    }
    out[f * 2] = l
    out[f * 2 + 1] = r
  }
  return out
}

// ---------------------------------------------------------------- peak cache keys

export interface SourceFingerprint { size: number; mtimeMs: number }

/**
 * Key of a waveform peak cache entry: per media id, project sample rate and block size, plus the source fingerprint so a changed
 * source gets a new key (the old entry is then removed by the cache owner). Safe as a file name. Protected media use the same
 * key but the entry is kept in memory or encrypted by the caller.
 */
export function peakCacheKey(mediaId: string, sampleRate: number, blockFrames: number, fp: SourceFingerprint): string {
  const id = mediaId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 96)
  if (!id) throw new Error('bad media id')
  for (const n of [sampleRate, blockFrames, fp.size, Math.floor(fp.mtimeMs)]) if (!Number.isSafeInteger(n) || n < 0) throw new Error('bad cache key part')
  return `peaks1-${id}-${sampleRate}-${blockFrames}-${fp.size}-${Math.floor(fp.mtimeMs)}`
}

// ---------------------------------------------------------------- playback planning

/** A clip as the planner sees it: timeline position and the slice of decoded source it plays (all in project samples). */
export interface PlannerClip { handle: number; start: number; length: number; sourceOffset: number; sourceFrames: number }
export interface PlannerLoop { enabled: boolean; start: number; end: number }
export interface ChunkRef { handle: number; index: number }
export interface PlannedChunk extends ChunkRef { offsetFrames: number; frames: number; /** Timeline frames from the playhead until the chunk is first needed (0 = now). */ needIn: number }

/** Timeline ranges that will play, in order, during the next `windowFrames` from `playhead`, wrapping at an enabled loop. */
export function timelineSegments(playhead: number, windowFrames: number, loop: PlannerLoop | null): { from: number; to: number }[] {
  if (!(windowFrames > 0) || playhead < 0) return []
  const segs: { from: number; to: number }[] = []
  let pos = playhead
  let left = windowFrames
  if (loop?.enabled && loop.end > loop.start && pos < loop.end) {
    const len = loop.end - loop.start
    const first = Math.min(left, loop.end - pos)
    segs.push({ from: pos, to: pos + first })
    left -= first
    if (left > 0) {
      // After the first wrap the whole loop is needed once; a longer window just repeats it, so stop there.
      segs.push({ from: loop.start, to: loop.start + Math.min(left, len) })
    }
    return segs
  }
  segs.push({ from: pos, to: pos + left })
  return segs
}

/** Chunks (by index) of each clip that the given timeline segments touch, with how soon each is needed. Chunk i covers source frames [i*chunk, (i+1)*chunk). */
export function neededChunks(clips: readonly PlannerClip[], segments: readonly { from: number; to: number }[], chunkFrames: number): PlannedChunk[] {
  const found = new Map<string, PlannedChunk>()
  let elapsed = 0
  for (const seg of segments) {
    for (const c of clips) {
      const a = Math.max(seg.from, c.start)
      const b = Math.min(seg.to, c.start + c.length)
      if (b <= a) continue
      const srcFrom = c.sourceOffset + (a - c.start)
      const srcTo = Math.min(c.sourceOffset + (b - c.start), c.sourceFrames)
      if (srcTo <= srcFrom) continue
      for (let i = Math.floor(srcFrom / chunkFrames); i <= Math.floor((srcTo - 1) / chunkFrames); i++) {
        const key = `${c.handle}:${i}`
        const chunkStartSrc = i * chunkFrames
        const needIn = elapsed + a - seg.from + Math.max(0, chunkStartSrc - srcFrom)
        const have = found.get(key)
        if (!have || needIn < have.needIn) {
          found.set(key, { handle: c.handle, index: i, offsetFrames: chunkStartSrc, frames: Math.min(chunkFrames, c.sourceFrames - chunkStartSrc), needIn })
        }
      }
    }
    elapsed += seg.to - seg.from
  }
  return [...found.values()].sort((x, y) => x.needIn - y.needIn || x.handle - y.handle || x.index - y.index)
}

export interface StreamPlanInput {
  clips: readonly PlannerClip[]
  playhead: number
  loop: PlannerLoop | null
  /** How far ahead of the playhead to keep audio loaded, in project samples. */
  windowFrames: number
  chunkFrames: number
  /** Chunks the service already holds, with the tick of their last use (for oldest-first eviction). */
  held: ReadonlyMap<string, number>
  /** Cache limit in bytes for decoded audio held by the service. */
  maxCacheBytes: number
  tick: number
}
export interface StreamPlan { send: PlannedChunk[]; evict: ChunkRef[]; used: string[] }

export const chunkKey = (c: ChunkRef): string => `${c.handle}:${c.index}`

/**
 * What to send and what to drop. Needed chunks never evicted; unneeded held chunks are dropped oldest-first only when the cache
 * would exceed `maxCacheBytes`; if even after that the needed chunks do not fit, the later ones are left out (they are retried on
 * the next plan, as the playhead advances and frees space). Sending order is urgency order.
 */
export function planStream(i: StreamPlanInput): StreamPlan {
  const need = neededChunks(i.clips, timelineSegments(i.playhead, i.windowFrames, i.loop), i.chunkFrames)
  const needKeys = new Set(need.map(chunkKey))
  const sizeOf = (frames: number): number => frames * BYTES_PER_FRAME
  const frameCount = new Map<string, number>()
  for (const c of i.clips) {
    // Held chunk sizes: all full chunks except a clip's last one; computed from the clip's sourceFrames.
    for (const k of i.held.keys()) {
      if (!k.startsWith(`${c.handle}:`)) continue
      const idx = Number(k.slice(k.indexOf(':') + 1))
      frameCount.set(k, Math.max(0, Math.min(i.chunkFrames, c.sourceFrames - idx * i.chunkFrames)))
    }
  }
  const missing = need.filter((n) => !i.held.has(chunkKey(n)))
  let bytes = 0
  for (const [k] of i.held) bytes += sizeOf(frameCount.get(k) ?? i.chunkFrames)
  const evictable = [...i.held.entries()].filter(([k]) => !needKeys.has(k)).sort((a, b) => a[1] - b[1])
  const evict: ChunkRef[] = []
  const send: PlannedChunk[] = []
  const budget = i.maxCacheBytes
  const drop = (): boolean => {
    const e = evictable.shift()
    if (!e) return false
    const [k] = e
    const cut = k.indexOf(':')
    evict.push({ handle: Number(k.slice(0, cut)), index: Number(k.slice(cut + 1)) })
    bytes -= sizeOf(frameCount.get(k) ?? i.chunkFrames)
    return true
  }
  for (const m of missing) {
    const s = sizeOf(m.frames)
    while (bytes + s > budget && drop()) { /* free the oldest unneeded chunk */ }
    if (bytes + s > budget) break
    bytes += s
    send.push(m)
  }
  return { send, evict, used: [...needKeys] }
}

// ---------------------------------------------------------------- backpressure

/**
 * Credit window for chunks in flight: main may send while unacknowledged bytes stay under `maxInFlight`; the service acknowledges
 * (`clipAck` event) what it has stored. `acquire` resolves when there is room, in order, so a slow service slows the decoder
 * (the decoder awaits it between chunks and stops reading FFmpeg's pipe, which stops FFmpeg).
 */
export class CreditWindow {
  private inFlight = 0
  private waiters: { bytes: number; go: () => void }[] = []
  private closed = false
  readonly maxInFlight: number
  constructor(maxInFlight: number) {
    if (!(maxInFlight >= MAX_BINARY_BYTES)) throw new Error('window smaller than one frame')
    this.maxInFlight = maxInFlight
  }

  get pending(): number { return this.inFlight }

  /** Resolves true when `bytes` may be sent (and counts them), false when the window was closed meanwhile. */
  acquire(bytes: number): Promise<boolean> {
    if (this.closed) return Promise.resolve(false)
    if (this.waiters.length === 0 && this.inFlight + bytes <= this.maxInFlight) {
      this.inFlight += bytes
      return Promise.resolve(true)
    }
    return new Promise<boolean>((resolve) => this.waiters.push({ bytes, go: () => resolve(!this.closed) }))
  }

  ack(bytes: number): void {
    this.inFlight = Math.max(0, this.inFlight - bytes)
    this.drain()
  }

  /** Releases every waiter with false (service gone, clip cancelled). */
  close(): void {
    this.closed = true
    const w = this.waiters
    this.waiters = []
    for (const x of w) x.go()
  }

  private drain(): void {
    while (this.waiters.length > 0) {
      const w = this.waiters[0]!
      if (this.inFlight + w.bytes > this.maxInFlight) break
      this.waiters.shift()
      this.inFlight += w.bytes
      w.go()
    }
  }
}
