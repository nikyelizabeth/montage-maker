/**
 * DAW-D10 cp4d-3: production `SampleLoader` (see instrumentLive.ts) over the existing `ClipPump` and `MediaResolver`.
 * Protected media decrypts in memory through the resolver's input (nothing is staged); the pump streams bounded chunks under its
 * credit window. Sampler handles live in their own range so they never collide with `PlaybackSession` handles (which count from 1).
 * Not wired into a project model yet: no project data describes sampler tracks (needs a format decision; see the task STATE).
 */
import type { SampleLoader } from './instrumentLive'
import type { ClipPump, MediaResolver } from './audioPump'

export const SAMPLER_HANDLE_BASE = 0x1000_0000

export interface SampleLoaderOptions {
  pump: Pick<ClipPump, 'load' | 'unload'>
  resolve: MediaResolver
  /** Project sample rate used for every sample (the service resamples nothing itself). */
  sampleRate: () => number
  /** Maps a media key from a sampler plan to the reference the resolver understands; undefined = not available. */
  ref: (media: string) => string | undefined
}

export function createSampleLoader(o: SampleLoaderOptions): SampleLoader {
  let next = SAMPLER_HANDLE_BASE
  return {
    async load(media) {
      const ref = o.ref(media)
      if (ref === undefined) return { ok: false, error: `Sample media is not available: ${media}` }
      const rate = o.sampleRate()
      const m = await o.resolve(ref, rate)
      if (!m.ok) return { ok: false, error: m.error }
      const handle = next++
      const r = await o.pump.load({ handle, input: m.input, sampleRate: rate, sourceChannels: m.sourceChannels, frames: m.frames })
      if (!r.ok) {
        // A failed load may leave a registered handle; release it here since the caller never learns it.
        await o.pump.unload(handle).catch(() => undefined)
        return { ok: false, error: r.error }
      }
      return { ok: true, handle }
    },
    async unload(handle) {
      await o.pump.unload(handle)
    },
  }
}
