/**
 * Production wiring for `createMusicAnalyser` (NF-6): Library lookup and in-memory decode shared with "Find loop", the
 * detectors in a worker thread (the main process never runs the DSP), and the shared snapshot in the profile app file
 * `musicanalysis` (encrypted with the profile's data key while encryption is on; see storage.ts). Protected items'
 * results never reach that file: they are sealed with the area key in the area's private cache folder and dropped from
 * memory on lock.
 */
import path from 'node:path'
import type { Worker } from 'node:worker_threads'
import { keyring } from '../keyring'
import { cacheDir } from './access'
import { currentLibrary } from './service'
import { sealedMusicFiles, type SealedMusicFiles } from './musicAnalysisSealed'
import { readAppJson, writeAppJson } from '../storage'
import createMusicWorker from '../workers/music-worker?nodeWorker'
import type { MusicWorkerResponse } from '../workers/music-worker'
import type { MusicDetection } from '../../shared/music/musicDetect'
import { createMusicAnalyser, type MusicAnalyser } from './musicAnalysis'
import { liveAudioLookup, liveDecodeMono } from './loopFindLive'

/** Runs one detection in a fresh worker; the abort signal terminates it. */
function detectInWorker(samples: Float32Array, sampleRate: number, signal?: AbortSignal): Promise<MusicDetection> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Cancelled.'))
    const w: Worker = createMusicWorker({})
    const onAbort = (): void => { void w.terminate(); reject(new Error('Cancelled.')) }
    signal?.addEventListener('abort', onAbort, { once: true })
    const done = (): void => signal?.removeEventListener('abort', onAbort)
    w.once('message', (m: MusicWorkerResponse) => { done(); if (m.ok) resolve(m.detection); else reject(new Error(m.error)) })
    w.once('error', (e) => { done(); reject(e) })
    // Copy into an owned buffer so the transfer never detaches a view the caller still holds.
    const copy = new Float32Array(samples)
    w.postMessage({ samples: copy, sampleRate }, [copy.buffer])
  })
}

/**
 * The sealed record files of the protected area holding Library item `id` (`<Library>/cache/<area>/music`, beside the
 * area's thumbs/proxies/waves), or null when the item is not in a protected area.
 */
async function areaMusicFiles(id: string): Promise<SealedMusicFiles | null> {
  const s = await currentLibrary()
  if (!s) return null
  for (const ix of s.openIndexes()) {
    if (!ix.domain || !ix.assets.some((a) => a.id === id)) continue
    const domain = ix.domain
    const dir = path.join(path.dirname(cacheDir(s, domain, 'waves')), 'music')
    return sealedMusicFiles(dir, domain, () => keyring.handleFor(domain, 'area'))
  }
  return null
}

export function createLiveMusicAnalyser(): MusicAnalyser {
  const analyser = createMusicAnalyser({
    lookup: liveAudioLookup,
    decode: liveDecodeMono,
    detect: detectInWorker,
    persist: (snapshot) => writeAppJson('musicanalysis', snapshot, true),
    restore: () => readAppJson('musicanalysis'),
    sealed: {
      read: async (id) => (await areaMusicFiles(id))?.read(id) ?? null,
      write: async (id, record) => {
        const f = await areaMusicFiles(id)
        // A protected item outside an area (no area key): keep it in memory only.
        if (f) await f.write(id, record)
      }
    }
  })
  keyring.onLock(() => analyser.clearPrivate())
  return analyser
}
