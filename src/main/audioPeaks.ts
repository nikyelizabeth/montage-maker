/**
 * Waveform peak cache (DAW-B7c). Peaks are computed in a worker thread from the same FFmpeg decode the playback uses.
 * - Plain media: files in an app cache folder, named by `peakCacheKey` (media id, rate, block size, source size+mtime).
 * - Protected media: the same keys, but only through an encrypted store in the protected area's private cache folder
 *   (`<Library>/cache/<area>/waves`), sealed with the area key. Nothing about a protected waveform is written in plaintext.
 * A changed source gets a new key; the store removes the entries of older fingerprints of the same media.
 */
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Worker } from 'node:worker_threads'
import { DEFAULT_PEAK_BLOCK_FRAMES, PeakBuilder, decodePeaks, encodePeaks, type PeakData } from '../shared/audioPeaks'
import { peakCacheKey, type SourceFingerprint } from '../shared/audioStream'
import { decodeToStereo, type DecodeInput } from './audioDecode'
import { decryptChunked, encryptChunked, type DomainKey } from './chunked'
import type { PeakWorkerRequest, PeakWorkerResponse } from './workers/peaks-worker'

export interface PeakStore {
  get(key: string): Promise<Buffer | null>
  /** Stores the entry and removes other entries that start with `stalePrefix` (older fingerprints of the same media). */
  put(key: string, data: Buffer, stalePrefix: string): Promise<void>
}

const FILE_EXT = '.mmpk'
const safeName = (key: string): string => {
  if (!/^[A-Za-z0-9_-]+$/.test(key)) throw new Error('bad cache key')
  return key + FILE_EXT
}

async function sweep(dir: string, keep: string, stalePrefix: string): Promise<void> {
  for (const f of await readdir(dir).catch(() => [] as string[])) {
    if (f.startsWith(stalePrefix) && f !== keep) await rm(path.join(dir, f), { force: true }).catch(() => {})
  }
}

async function writeAtomic(file: string, data: Buffer): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.part`
  await writeFile(tmp, data)
  await rename(tmp, file)
}

/** Plain store for unprotected media. */
export function plainPeakStore(dir: string): PeakStore {
  return {
    get: async (key) => readFile(path.join(dir, safeName(key))).catch(() => null),
    put: async (key, data, stalePrefix) => {
      await writeAtomic(path.join(dir, safeName(key)), data)
      await sweep(dir, safeName(key), stalePrefix)
    }
  }
}

/** Encrypted store for a protected area; `keyFor` returns the area key or null while the area is locked. */
export function encryptedPeakStore(dir: string, domainHex: string, keyFor: () => DomainKey | null): PeakStore {
  return {
    get: async (key) => {
      const k = keyFor()
      if (!k) return null
      const raw = await readFile(path.join(dir, safeName(key))).catch(() => null)
      if (!raw) return null
      try { return decryptChunked(k, raw) } catch { return null }
    },
    put: async (key, data, stalePrefix) => {
      const k = keyFor()
      if (!k) throw new Error('This item is in a locked protected folder.')
      await writeAtomic(path.join(dir, safeName(key)), encryptChunked(k, Buffer.from(domainHex, 'hex'), data))
      await sweep(dir, safeName(key), stalePrefix)
    }
  }
}

export interface PeakJob {
  bin: string
  input: DecodeInput
  mediaId: string
  fingerprint: SourceFingerprint
  sampleRate: number
  sourceChannels: number
  store: PeakStore
  /** Creates the peak worker thread (the Electron build uses `?nodeWorker`; tests create it from the file). */
  createWorker: () => Worker
  blockFrames?: number
  signal?: AbortSignal
}

/** Cache key of recorded or derived audio (take, bounce, consolidate): the content hash, so identical audio shares one entry. */
export function contentPeakKey(contentHash: string, sampleRate: number, blockFrames: number): string {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(contentHash)) throw new Error('bad content hash')
  for (const n of [sampleRate, blockFrames]) if (!Number.isSafeInteger(n) || n < 1) throw new Error('bad cache key part')
  return `peaks1c-${contentHash}-${sampleRate}-${blockFrames}`
}

/** Peaks of decoded audio held in memory (`channels` interleaved; mono is shown on both sides, extra channels are ignored). */
export function peaksOfSamples(samples: Float32Array, channels: number, sampleRate: number, blockFrames = DEFAULT_PEAK_BLOCK_FRAMES): PeakData {
  const b = new PeakBuilder(sampleRate, blockFrames)
  const frames = Math.floor(samples.length / channels)
  const stereo = new Float32Array(Math.min(frames, 65536) * 2)
  for (let start = 0; start < frames; start += 65536) {
    const n = Math.min(65536, frames - start)
    for (let f = 0; f < n; f++) {
      const l = samples[(start + f) * channels]!
      stereo[f * 2] = l
      stereo[f * 2 + 1] = channels > 1 ? samples[(start + f) * channels + 1]! : l
    }
    b.push(n === 65536 ? stereo : stereo.subarray(0, n * 2))
  }
  return b.finish()
}

/**
 * Peaks for recorded/derived audio, cached by content hash in `store` (a protected profile passes the encrypted store, so the
 * waveform is sealed in the profile's private cache and no plaintext outline is written). A corrupt entry is recomputed.
 */
export async function getContentPeaks(store: PeakStore, contentHash: string, sampleRate: number, load: () => Promise<{ samples: Float32Array; channels: number }>, blockFrames = DEFAULT_PEAK_BLOCK_FRAMES): Promise<PeakData> {
  const key = contentPeakKey(contentHash, sampleRate, blockFrames)
  const hit = await store.get(key).catch(() => null)
  const cached = hit ? decodePeaks(hit) : null
  if (cached) return cached
  const a = await load()
  const peaks = peaksOfSamples(a.samples, a.channels, sampleRate, blockFrames)
  await store.put(key, encodePeaks(peaks), 'no-stale-entries-').catch(() => {}) // a locked area simply skips caching
  return peaks
}

/** Returns cached peaks or computes them. A corrupt cache entry is recomputed. */
export async function getPeaks(j: PeakJob): Promise<PeakData> {
  const blockFrames = j.blockFrames ?? DEFAULT_PEAK_BLOCK_FRAMES
  const key = peakCacheKey(j.mediaId, j.sampleRate, blockFrames, j.fingerprint)
  const hit = await j.store.get(key)
  const cached = hit ? decodePeaks(hit) : null
  if (cached) return cached

  const worker = j.createWorker()
  const exited = new Promise<void>((resolve) => { worker.once('exit', () => resolve()) })
  let finished = false
  try {
    const done = new Promise<PeakData>((resolve, reject) => {
      worker.on('message', (m: PeakWorkerResponse) => resolve(m.peaks))
      worker.on('error', reject)
      worker.on('exit', (c) => reject(new Error(`peak worker exited ${c}`)))
    })
    done.catch(() => {})
    const send = (m: PeakWorkerRequest, transfer: ArrayBuffer[] = []): void => worker.postMessage(m, transfer)
    send({ op: 'begin', sampleRate: j.sampleRate, blockFrames })
    const gen = decodeToStereo({ bin: j.bin, input: j.input, sampleRate: j.sampleRate, sourceChannels: j.sourceChannels, signal: j.signal })
    for (;;) {
      const r = await gen.next()
      if (r.done) break
      const s = r.value.samples
      send({ op: 'chunk', samples: s }, [s.buffer as ArrayBuffer])
    }
    send({ op: 'finish', id: 1 })
    const peaks = await done
    // Let the idle worker leave by itself: force-terminating a thread right after its last message crashed node
    // intermittently (0xC0000005 in test/audioProtected.test.ts, ~1 in 100 runs on Windows).
    send({ op: 'close' })
    await exited
    finished = true
    const prefix = peakCacheKey(j.mediaId, j.sampleRate, blockFrames, { size: 0, mtimeMs: 0 }).replace(/-0-0$/, '-')
    await j.store.put(key, encodePeaks(peaks), prefix)
    return peaks
  } finally {
    if (!finished) await worker.terminate().catch(() => {}) // error/abort paths only
  }
}
