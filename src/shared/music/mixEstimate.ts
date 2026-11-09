// Music mixdown time estimate for the Music studio bar chip (pure, Electron-free).
// The offline renderer (DAW-B8) is much faster than real time. No measured factor exists yet, so this is a deliberately
// wide "rough" range: duration x [1/40, 1/10] plus a fixed start-up cost for loading the clips and writing the file.
import { arrangementEnd } from '../audioRender'
import type { MusicSection } from './model'

export interface MixEstimate {
  /** Seconds of audio the whole-arrangement mix would contain. */
  seconds: number
  time: { low: number; mid: number; high: number }
}

const FAST = 1 / 40
const SLOW = 1 / 10
const STARTUP_SECONDS = 1

/** Estimate for rendering the whole arrangement; null when there is nothing to render. */
export function estimateMixdown(section: MusicSection | null): MixEstimate | null {
  if (!section) return null
  const frames = arrangementEnd(section)
  if (!(frames >= 1) || !(section.sampleRate > 0)) return null
  const seconds = frames / section.sampleRate
  const low = STARTUP_SECONDS + seconds * FAST
  const high = STARTUP_SECONDS + seconds * SLOW
  return { seconds, time: { low, mid: (low + high) / 2, high } }
}
