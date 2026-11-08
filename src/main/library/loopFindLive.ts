/**
 * Production wiring for `createLoopFinder` (DAW-D13c3 cp1): the asset comes from the open Library (a locked protected area
 * gives null), the decode runs through the existing media path (`resolveMedia`: protected items decrypt in memory into FFmpeg's
 * stdin, never a staging file) and is folded to mono in memory. Analysis runs at the engine's default rate.
 */
import { DEFAULT_SAMPLE_RATE } from '../../shared/audioDevices'
import { FFMPEG } from '../ffmpeg'
import { decodeToStereo } from '../audioDecode'
import { resolveMedia } from '../audioPlaybackIpc'
import { keyring } from '../keyring'
import { assetSrc, currentLibrary } from './service'
import { isProtectedPath } from '../../shared/library'
import { isProtectedAudioRef } from '../../shared/protectedAudio'
import { createLoopFinder, type LoopFinder } from './loopFind'

export function createLiveLoopFinder(): LoopFinder {
  const finder = createLoopFinder({
    async lookup(id) {
      const s = await currentLibrary()
      if (!s) return null
      for (const ix of s.openIndexes()) {
        if (ix.domain && !keyring.isUnlocked(ix.domain, 'area')) continue
        const a = ix.assets.find((x) => x.id === id)
        if (!a || a.kind !== 'audio') continue
        const ref = assetSrc(s, a)
        if (!ref) return null
        return {
          ref,
          // Without a hash yet, size and modified time stand in: a changed file gets a new key.
          contentHash: a.sha256 ?? `src:${a.size}|${Math.round(a.mtimeMs)}`,
          sampleRate: DEFAULT_SAMPLE_RATE,
          protected: isProtectedPath(ref) || isProtectedAudioRef(ref)
        }
      }
      return null
    },
    async decode(source, maxFrames, signal) {
      const m = await resolveMedia(source.ref, source.sampleRate)
      if (!m.ok) throw new Error(m.error)
      if (m.frames > maxFrames) throw new Error('This sample is too long to analyse (limit 60 seconds).')
      const input = await m.input()
      const out = new Float32Array(Math.min(maxFrames, Math.max(1, m.frames + source.sampleRate)))
      let n = 0
      try {
        for await (const c of decodeToStereo({ bin: FFMPEG, input, sampleRate: source.sampleRate, sourceChannels: m.sourceChannels, signal })) {
          for (let i = 0; i + 1 < c.samples.length; i += 2) {
            if (n >= out.length) throw new Error('This sample is too long to analyse (limit 60 seconds).')
            out[n++] = (c.samples[i]! + c.samples[i + 1]!) / 2
          }
        }
      } finally {
        if ('stream' in input) input.stream.destroy()
      }
      return out.subarray(0, n)
    }
  })
  keyring.onLock(() => finder.clearPrivate())
  return finder
}
