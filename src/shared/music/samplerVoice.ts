/**
 * DAW-D10 checkpoint 1: pure reference sampler voice (no I/O, no project format change).
 *
 * This is the deterministic oracle the native sampler must match (unity bit-exact, pitch/envelope within tolerance).
 * It reads from an in-memory mono Float32Array "page window"; the production path reads decrypted pages from the existing
 * protected audio reader/pump and never writes plaintext to disk (DAW-D10 later checkpoints).
 *
 * Rules:
 *  - Unity (pitch ratio exactly 1, no envelope change, gain 1) copies source samples bit-exactly.
 *  - Playback ratio = 2^((note - rootNote + tuneCents/100) / 12) * (sampleRate / outputRate).
 *  - Fractional positions use linear interpolation; positions past the end render silence and end the voice.
 *  - Envelope is linear ADSR in seconds; release starts at `releaseAt` (output frames) from the level reached at that frame.
 *  - `startOffset` selects the sample start (source frames). All numbers are clamped; NaN becomes the default.
 */

export interface SamplerVoiceParams {
  /** MIDI note being played and the note at which the sample plays at its original pitch. */
  note: number
  rootNote: number
  /** Fine tune in cents. */
  tuneCents: number
  /** Source sample rate and output rate in Hz. */
  sampleRate: number
  outputRate: number
  /** Source frame to start from (sample start). */
  startOffset: number
  /** 0..1 linear velocity gain (already mapped by the caller). */
  gain: number
  attack: number
  decay: number
  sustain: number
  release: number
  /** Output frame at which note-off arrives, or -1 for never within this render. */
  releaseAt: number
  /**
   * Voice-steal / panic / stop fade (optional, default off). From output frame `fadeAt` the output is multiplied by a linear
   * ramp 1 -> 0 over `fadeFrames` frames, then the voice ends. `fadeFrames` 0 with `fadeAt` >= 0 is a hard cut at `fadeAt`.
   */
  fadeAt?: number
  fadeFrames?: number
}

export const SAMPLER_LIMITS = { maxSeconds: 10, maxCents: 4800, maxFadeFrames: 4096 } as const

function num(v: number, lo: number, hi: number, def: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return def
  return Math.min(hi, Math.max(lo, v))
}

export function normalizeSamplerParams(p: SamplerVoiceParams): SamplerVoiceParams {
  return {
    note: Math.round(num(p.note, 0, 127, 60)),
    rootNote: Math.round(num(p.rootNote, 0, 127, 60)),
    tuneCents: num(p.tuneCents, -SAMPLER_LIMITS.maxCents, SAMPLER_LIMITS.maxCents, 0),
    sampleRate: num(p.sampleRate, 8000, 384000, 48000),
    outputRate: num(p.outputRate, 8000, 384000, 48000),
    startOffset: Math.floor(num(p.startOffset, 0, 2 ** 31, 0)),
    gain: num(p.gain, 0, 4, 1),
    attack: num(p.attack, 0, SAMPLER_LIMITS.maxSeconds, 0),
    decay: num(p.decay, 0, SAMPLER_LIMITS.maxSeconds, 0),
    sustain: num(p.sustain, 0, 1, 1),
    release: num(p.release, 0, SAMPLER_LIMITS.maxSeconds, 0),
    releaseAt: Number.isFinite(p.releaseAt) ? Math.floor(p.releaseAt) : -1,
    fadeAt: typeof p.fadeAt === 'number' && Number.isFinite(p.fadeAt) ? Math.max(-1, Math.floor(p.fadeAt)) : -1,
    fadeFrames: Math.floor(num(p.fadeFrames ?? 0, 0, SAMPLER_LIMITS.maxFadeFrames, 0))
  }
}

/** Steal/stop fade multiplier at output frame `n`; 1 when no fade, 0 once the fade completed. */
export function samplerFade(p: SamplerVoiceParams, n: number): number {
  const q = normalizeSamplerParams(p)
  const at = q.fadeAt as number
  const len = q.fadeFrames as number
  if (at < 0 || n < at) return 1
  if (len <= 0) return 0
  const t = n - at
  return t >= len ? 0 : 1 - t / len
}

/** Source frames advanced per output frame. */
export function samplerRatio(p: SamplerVoiceParams): number {
  const q = normalizeSamplerParams(p)
  return Math.pow(2, (q.note - q.rootNote + q.tuneCents / 100) / 12) * (q.sampleRate / q.outputRate)
}

/** Envelope level at output frame `n` (0-based) for a note held until `releaseAt`. Returns 0 once release completes. */
export function samplerEnvelope(p: SamplerVoiceParams, n: number): number {
  const q = normalizeSamplerParams(p)
  const sr = q.outputRate
  const a = q.attack * sr
  const d = q.decay * sr
  const held = (m: number): number => {
    if (a > 0 && m < a) return m / a
    const m2 = m - a
    if (d > 0 && m2 < d) return 1 + (q.sustain - 1) * (m2 / d)
    return q.sustain
  }
  if (q.releaseAt < 0 || n < q.releaseAt) return held(n)
  const r = q.release * sr
  if (r <= 0) return 0
  const t = n - q.releaseAt
  if (t >= r) return 0
  return held(q.releaseAt) * (1 - t / r)
}

export interface SamplerRender {
  out: Float32Array
  /** True when the voice finished (source ended or release completed) inside this render. */
  ended: boolean
}

/** Render `frames` output frames of one voice from `source`. Deterministic; allocates only the output. */
export function renderSamplerVoice(source: Float32Array, params: SamplerVoiceParams, frames: number): SamplerRender {
  const q = normalizeSamplerParams(params)
  const n = Math.max(0, Math.floor(frames))
  const out = new Float32Array(n)
  const ratio = samplerRatio(q)
  const unity = ratio === 1 && q.attack === 0 && q.decay === 0 && q.sustain === 1 && q.releaseAt < 0 && q.gain === 1 && (q.fadeAt as number) < 0
  let ended = false
  for (let i = 0; i < n; i++) {
    const pos = q.startOffset + i * ratio
    const i0 = Math.floor(pos)
    if (i0 >= source.length) {
      ended = true
      break
    }
    const env = unity ? 1 : samplerEnvelope(q, i)
    if (env === 0 && q.releaseAt >= 0 && i >= q.releaseAt) {
      ended = true
      break
    }
    const fade = unity ? 1 : samplerFade(q, i)
    if (fade === 0) {
      ended = true
      break
    }
    const frac = pos - i0
    const s0 = source[i0]
    const s1 = i0 + 1 < source.length ? source[i0 + 1] : 0
    const s = frac === 0 ? s0 : s0 + (s1 - s0) * frac
    out[i] = unity ? s : s * env * q.gain * fade
  }
  return { out, ended }
}
