/**
 * Electron-side glue for audio clip sources (DAW-B7c): picks the decode input and the peak store for a media reference.
 * Protected (`mmlib:`) items: decrypted in memory into FFmpeg's stdin (never a staging file); peaks go to the area's encrypted
 * `waves` cache. Plain files: the path is the already-validated local path; peaks go to the plain cache folder.
 */
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import type { PeakData } from '../shared/audioPeaks'
import { FFMPEG } from './ffmpeg'
import { getPeaks, encryptedPeakStore, plainPeakStore } from './audioPeaks'
import { readableFromEncrypted } from './audioProtected'
import { cacheDir, openEncrypted, resolveProtected } from './library/access'
import { keyring } from './keyring'
import createPeaksWorker from './workers/peaks-worker?nodeWorker'
import { isProtectedAudioRef } from '../shared/protectedAudio'
import { protectedAudioInput, protectedAudioKey, protectedAudioPaths } from './protectedAudioStore'
import { activeAudioProtectionDomain } from './audioIpc'

export interface PeakRequest {
  /** Media reference: a validated local path or an `mmlib:` reference. */
  ref: string
  mediaId: string
  sampleRate: number
  sourceChannels: number
  /** Folder for plain peak files (app cache). */
  plainCacheDir: string
  signal?: AbortSignal
}

export async function peaksFor(r: PeakRequest): Promise<PeakData> {
  if (isProtectedAudioRef(r.ref)) {
    const p = protectedAudioPaths(r.ref)
    const st = await stat(p.file)
    const input = await protectedAudioInput(r.ref, r.signal)
    try {
      return await getPeaks({
        bin: FFMPEG, input, mediaId: r.mediaId,
        fingerprint: { size: st.size, mtimeMs: st.mtimeMs }, sampleRate: r.sampleRate, sourceChannels: r.sourceChannels,
        store: encryptedPeakStore(p.peaks, p.domain, () => protectedAudioKey(p.domain)),
        createWorker: () => createPeaksWorker({}), signal: r.signal
      })
    } finally {
      if ('stream' in input) input.stream.destroy()
    }
  }
  if (isProtectedPath(r.ref)) {
    const p = await resolveProtected(r.ref)
    if (!p) throw new Error('This item is in a locked protected folder. Unlock it in the Library first.')
    const st = await stat(p.file)
    const reader = await openEncrypted(p.file)
    const input = { stream: readableFromEncrypted(reader, r.signal) }
    const dir = cacheDir(p.s, p.domain, 'waves')
    const store = encryptedPeakStore(dir, p.domain, () => keyring.handleFor(p.domain, 'area'))
    return getPeaks({
      bin: FFMPEG, input, mediaId: r.mediaId, fingerprint: { size: st.size, mtimeMs: st.mtimeMs },
      sampleRate: r.sampleRate, sourceChannels: r.sourceChannels, store, createWorker: () => createPeaksWorker({}), signal: r.signal
    })
  }
  const st = await stat(r.ref)
  const plain = plainPeakStore(r.plainCacheDir)
  return getPeaks({
    bin: FFMPEG, input: { path: path.resolve(r.ref) }, mediaId: r.mediaId, fingerprint: { size: st.size, mtimeMs: st.mtimeMs },
    sampleRate: r.sampleRate, sourceChannels: r.sourceChannels,
    store: {
      get: (key) => activeAudioProtectionDomain() ? Promise.resolve(null) : plain.get(key),
      // Re-check at completion too: a decode started before protection must not recreate a swept plaintext cache.
      put: (key, data, prefix) => activeAudioProtectionDomain() ? Promise.resolve() : plain.put(key, data, prefix)
    },
    createWorker: () => createPeaksWorker({}), signal: r.signal
  })
}
