/**
 * DAW-D10 cp4d-3: production `SampleLoader` (see instrumentLive.ts) over the existing `ClipPump` and `MediaResolver`.
 * Protected media decrypts in memory through the resolver's input (nothing is staged); the pump streams bounded chunks under its
 * credit window. Sampler handles live in their own range so they never collide with `PlaybackSession` handles (which count from 1).
 * Not wired into a project model yet: no project data describes sampler tracks (needs a format decision; see the task STATE).
 *
 * Disk streaming (protocol 42, live playback only): with `stream`, a big UNPROTECTED sample goes to the `SamplerStreamer` (decoded
 * once into a private cache file, only the head in the service). Protected or small samples, and any stream failure (cache full,
 * disk full, old service), take the RAM path above. Offline renders never pass `stream` (the service refuses streamed zones offline).
 */
import type { SampleLoader } from './instrumentLive'
import type { ClipPump, MediaResolver } from './audioPump'
import type { SamplerStreamer } from './samplerStream'

export const SAMPLER_HANDLE_BASE = 0x1000_0000

export interface SampleLoaderOptions {
  pump: Pick<ClipPump, 'load' | 'unload'>
  resolve: MediaResolver
  /** Project sample rate used for every sample (the service resamples nothing itself). */
  sampleRate: () => number
  /** Maps a media key from a sampler plan to the reference the resolver understands; undefined = not available. */
  ref: (media: string) => string | undefined
  stream?: {
    streamer: Pick<SamplerStreamer, 'wants' | 'load' | 'unload' | 'has'>
    /** Checked plain path of an UNPROTECTED reference; null = protected (source, folder, project or profile) or not a plain file. */
    plainRef: (ref: string) => Promise<string | null>
  }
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
      const st = o.stream
      if (st?.streamer.wants(m.frames)) {
        const plain = await st.plainRef(ref)
        if (plain !== null) {
          const s = await st.streamer.load({ handle, ref: plain, input: m.input, sampleRate: rate, sourceChannels: m.sourceChannels, frames: m.frames })
          if (s.ok) return { ok: true, handle }
          // fall through: the RAM path still plays the sample (the streamer left no service clip behind)
        }
      }
      const r = await o.pump.load({ handle, input: m.input, sampleRate: rate, sourceChannels: m.sourceChannels, frames: m.frames })
      if (!r.ok) {
        // A failed load may leave a registered handle; release it here since the caller never learns it.
        await o.pump.unload(handle).catch(() => undefined)
        return { ok: false, error: r.error }
      }
      return { ok: true, handle }
    },
    async unload(handle) {
      if (o.stream?.streamer.has(handle)) await o.stream.streamer.unload(handle)
      else await o.pump.unload(handle)
    },
  }
}
