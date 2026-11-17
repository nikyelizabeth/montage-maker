/**
 * R12b-offline-processing: the in-memory transform that runs a clip's offline process history over the rendered original range.
 * Electron-free. Same path as DAW-E9 stretch: the render arrives as one 32-bit float WAV in memory, is processed in memory and the
 * new WAV bytes go straight into the caller's destination (plain or MMENC2), so protected audio never touches disk in plain form.
 */
import { renderHistory } from '../shared/music/offlineProcess'
import type { OfflinePlan } from '../shared/music/clipOffline'
import { channelsToFloatWav, floatWavChannels } from './stretchAudio'
import type { DeriveTransform } from './derivedAudio'

const yieldNow = (): Promise<void> => new Promise((r) => setImmediate(r))

/** The transform for an offline plan: input fitted to the base length, output `plan.outputLength` frames. */
export function offlineTransform(plan: OfflinePlan): DeriveTransform {
  return async (wav) => {
    const { channels, sampleRate } = floatWavChannels(wav)
    const len = plan.lengthSamples
    const fitted = channels.map((c) => (c.length === len ? c : (() => { const x = new Float32Array(len); x.set(c.subarray(0, len)); return x })()))
    const rate = sampleRate || plan.renderSection.sampleRate
    await yieldNow()
    const out = renderHistory(fitted, rate, plan.history)
    await yieldNow()
    return { wav: channelsToFloatWav(out, rate), frames: out[0]?.length ?? 0 }
  }
}
