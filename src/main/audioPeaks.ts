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
import { DEFAULT_PEAK_BLOCK_FRAMES, decodePeaks, encodePeaks, type PeakData } from '../shared/audioPeaks'
import { peakCacheKey, type SourceFingerprint } from '../shared/audioStream'
import { decodeToStereo, type DecodeInput } from './audioDecode'
import { decryptChunked, encryptChunked } from './chunked'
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
export function encryptedPeakStore(dir: string, domainHex: string, keyFor: () => Buffer | null): PeakStore {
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

/** Returns cached peaks or computes them. A corrupt cache entry is recomputed. */
export async function getPeaks(j: PeakJob): Promise<PeakData> {
  const blockFrames = j.blockFrames ?? DEFAULT_PEAK_BLOCK_FRAMES
  const key = peakCacheKey(j.mediaId, j.sampleRate, blockFrames, j.fingerprint)
  const hit = await j.store.get(key)
  const cached = hit ? decodePeaks(hit) : null
  if (cached) return cached

  const worker = j.createWorker()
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
    const prefix = peakCacheKey(j.mediaId, j.sampleRate, blockFrames, { size: 0, mtimeMs: 0 }).replace(/-0-0$/, '-')
    await j.store.put(key, encodePeaks(peaks), prefix)
    return peaks
  } finally {
    await worker.terminate().catch(() => {})
  }
}
