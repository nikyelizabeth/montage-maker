/**
 * DAW-E9: the in-memory transform that time-stretches / pitch-shifts the rendered original range of a clip. Electron-free.
 * The render arrives as one 32-bit float WAV in memory (DAW-B8 job, `deriveAudio` memory sink); it is stretched in memory and the
 * new WAV bytes go straight into the caller's destination (plain or MMENC2). Work runs in steps and yields to the event loop
 * between them, so a long stretch never freezes the main process.
 */
import { wavHeader } from '../shared/audioRender'
import { activeTune, stretchMap, type StretchPlan } from '../shared/music/clipStretch'
import { pitchCorrect } from '../shared/music/pitchCorrect'
import { stretchBackend, type StretchBackend } from '../shared/music/stretchDsp'
import type { DeriveTransform } from './derivedAudio'

/** Channels of a 32-bit float WAV (format 3, or extensible with float data) as separate arrays. */
export function floatWavChannels(wav: Uint8Array): { channels: Float32Array[]; sampleRate: number } {
  const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  if (wav.length < 44 || String.fromCharCode(...wav.subarray(0, 4)) !== 'RIFF') throw new Error('Not a WAV file.')
  let at = 12
  let nch = 0
  let rate = 0
  let bits = 0
  while (at + 8 <= wav.length) {
    const id = String.fromCharCode(...wav.subarray(at, at + 4))
    const len = dv.getUint32(at + 4, true)
    if (id === 'fmt ') {
      nch = dv.getUint16(at + 10, true)
      rate = dv.getUint32(at + 12, true)
      bits = dv.getUint16(at + 22, true)
    }
    if (id === 'data') {
      if (nch < 1 || bits !== 32) throw new Error('The render is not 32-bit float audio.')
      const start = at + 8
      const frames = Math.floor(Math.min(len, wav.length - start) / (4 * nch))
      const channels = Array.from({ length: nch }, () => new Float32Array(frames))
      for (let f = 0; f < frames; f++) for (let c = 0; c < nch; c++) channels[c]![f] = dv.getFloat32(start + (f * nch + c) * 4, true)
      return { channels, sampleRate: rate }
    }
    at += 8 + len + (len & 1)
  }
  throw new Error('The WAV has no audio data.')
}

/** A 32-bit float WAV of the given channels. */
export function channelsToFloatWav(channels: Float32Array[], sampleRate: number): Uint8Array {
  const frames = channels[0]?.length ?? 0
  const head = wavHeader(channels.length, sampleRate, 32, frames)
  const out = new Uint8Array(head.length + frames * channels.length * 4)
  out.set(head)
  const dv = new DataView(out.buffer, head.length)
  for (let f = 0; f < frames; f++) for (let c = 0; c < channels.length; c++) dv.setFloat32((f * channels.length + c) * 4, channels[c]![f]!, true)
  return out
}

const yieldNow = (): Promise<void> => new Promise((r) => setImmediate(r))

/** The transform for a stretch plan: input fitted to the base length, output exactly `plan.outputLength` frames. */
export function stretchTransform(plan: StretchPlan, backend: StretchBackend = stretchBackend()): DeriveTransform {
  return async (wav) => {
    const { channels, sampleRate } = floatWavChannels(wav)
    const len = plan.lengthSamples
    // The renderer gives exactly the range; fit defensively so the time map always matches.
    const fitted = channels.map((c) => (c.length === len ? c : (() => { const x = new Float32Array(len); x.set(c.subarray(0, len)); return x })()))
    const rate = sampleRate || plan.renderSection.sampleRate
    // DAW-E10: pitch correction runs on the original range first, then the stretch (same processor, same backend).
    const tune = activeTune(plan.stretch.tune)
    let source = fitted
    if (tune) {
      const corrected = await pitchCorrect(fitted, tune, { sampleRate: rate, quality: plan.stretch.quality, backend, tick: async () => { await yieldNow(); return true } })
      if (corrected) source = corrected
    }
    const job = backend.create({ channels: source, map: stretchMap(len, plan.stretch), semitones: plan.stretch.semitones, quality: plan.stretch.quality, sampleRate: sampleRate || plan.renderSection.sampleRate })
    while (!job.step(16384)) await yieldNow()
    const out = job.result()
    return { wav: channelsToFloatWav(out, sampleRate || plan.renderSection.sampleRate), frames: job.length }
  }
}
