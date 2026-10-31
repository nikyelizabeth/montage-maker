import type { Eq, EqBand, EqBandType } from '../types'

/**
 * Equalizers. Each band is an RBJ "Audio EQ Cookbook" biquad, which is what both FFmpeg's biquad
 * filters and Web Audio's BiquadFilterNode compute, so the export and the preview hear the same
 * curve. Shelves use slope 1 (the only slope Web Audio has); pass filters take a linear Q, which
 * Web Audio expects in dB.
 */

export const MAX_BANDS = 8
export const EQ_GAIN = 24
export const MIN_FREQ = 20
export const MAX_FREQ = 20000

export type BasicRole = 'bass' | 'mid' | 'treble'

/** Which band each basic slider edits: the first band of its type. */
const ROLE_TYPE: Record<BasicRole, EqBandType> = { bass: 'lowshelf', mid: 'peaking', treble: 'highshelf' }
const ROLE_BAND: Record<BasicRole, EqBand> = {
  bass: { type: 'lowshelf', freq: 120, gain: 0, q: 0.707 },
  mid: { type: 'peaking', freq: 1000, gain: 0, q: 0.7 },
  treble: { type: 'highshelf', freq: 8000, gain: 0, q: 0.707 }
}
export const ROLES: BasicRole[] = ['bass', 'mid', 'treble']
export const ROLE_LABELS: Record<BasicRole, string> = { bass: 'Bass', mid: 'Mid', treble: 'Treble' }

export const BAND_LABELS: Record<EqBandType, string> = {
  lowshelf: 'Low shelf',
  peaking: 'Peak / dip',
  highshelf: 'High shelf',
  highpass: 'High-pass (cuts lows)',
  lowpass: 'Low-pass (cuts highs)'
}

export const hasGain = (t: EqBandType): boolean => t !== 'highpass' && t !== 'lowpass'
export const hasQ = (t: EqBandType): boolean => t !== 'lowshelf' && t !== 'highshelf'

export type EqPresetId = 'flat' | 'voice' | 'bass' | 'music'

/** Starting points chosen for this app (not a standard); every value can be edited afterwards. */
export const EQ_PRESETS: Record<EqPresetId, { label: string; help: string; bands: EqBand[] }> = {
  flat: { label: 'Flat', help: 'No change: bass, mid and treble at 0 dB.', bands: [ROLE_BAND.bass, ROLE_BAND.mid, ROLE_BAND.treble] },
  voice: {
    label: 'Voice clarity',
    help: 'Cuts rumble below 80 Hz, eases boominess and lifts the presence range around 3 kHz so speech is easier to follow.',
    bands: [
      { type: 'highpass', freq: 80, gain: 0, q: 0.707 },
      { type: 'lowshelf', freq: 200, gain: -3, q: 0.707 },
      { type: 'peaking', freq: 3000, gain: 4, q: 1 },
      { type: 'highshelf', freq: 10000, gain: 1, q: 0.707 }
    ]
  },
  bass: { label: 'Bass boost', help: 'Adds 6 dB below about 100 Hz. Can make a loud mix clip: watch the meters.', bands: [{ ...ROLE_BAND.bass, freq: 100, gain: 6 }, ROLE_BAND.mid, ROLE_BAND.treble] },
  music: {
    label: 'Music',
    help: 'A gentle "smile": a little more bass and air, slightly less of the crowded upper mids.',
    bands: [
      { type: 'lowshelf', freq: 100, gain: 3, q: 0.707 },
      { type: 'peaking', freq: 2500, gain: -1.5, q: 0.8 },
      { type: 'highshelf', freq: 10000, gain: 3, q: 0.707 }
    ]
  }
}

export const presetEq = (id: EqPresetId): Eq => ({ bands: EQ_PRESETS[id].bands.map((b) => ({ ...b })) })

/** The preset these bands are, or null when edited. */
export function presetOf(eq: Eq | null | undefined): EqPresetId | null {
  const key = JSON.stringify(eq?.bands ?? EQ_PRESETS.flat.bands)
  return (Object.keys(EQ_PRESETS) as EqPresetId[]).find((id) => JSON.stringify(EQ_PRESETS[id].bands) === key) ?? null
}

/** Index of the band a basic slider edits, or -1 (the slider then adds it). */
export const roleIndex = (eq: Eq | null | undefined, role: BasicRole): number => eq?.bands.findIndex((b) => b.type === ROLE_TYPE[role]) ?? -1

export function roleGain(eq: Eq | null | undefined, role: BasicRole): number {
  const i = roleIndex(eq, role)
  return i >= 0 ? eq!.bands[i].gain : 0
}

/** The basic view's edit: sets the gain of the role's band in the one band list (adding the band if missing). */
export function setRole(eq: Eq | null | undefined, role: BasicRole, gain: number): Eq {
  const next: Eq = { ...(eq ?? presetEq('flat')), bands: [...(eq?.bands ?? presetEq('flat').bands)] }
  const i = roleIndex(next, role)
  const g = clamp(gain, -EQ_GAIN, EQ_GAIN)
  if (i >= 0) next.bands[i] = { ...next.bands[i], gain: g }
  else if (next.bands.length < MAX_BANDS) next.bands.push({ ...ROLE_BAND[role], gain: g })
  return next
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : 0))

/** A band with its values in range. */
export function cleanBand(b: EqBand): EqBand {
  return {
    type: b.type,
    freq: Math.round(clamp(b.freq, MIN_FREQ, MAX_FREQ)),
    gain: hasGain(b.type) ? Math.round(clamp(b.gain, -EQ_GAIN, EQ_GAIN) * 10) / 10 : 0,
    q: Math.round(clamp(b.q, 0.1, 18) * 1000) / 1000
  }
}

/** What to store: values in range, or null for an EQ that does nothing and has nothing set. */
export function cleanEq(eq: Eq | null | undefined): Eq | null {
  if (!eq) return null
  const out: Eq = { bands: eq.bands.slice(0, MAX_BANDS).map(cleanBand) }
  if (eq.bypass) out.bypass = true
  const o = Math.round(clamp(eq.output ?? 0, -EQ_GAIN, EQ_GAIN) * 10) / 10
  if (o) out.output = o
  if (!out.bypass && !out.output && presetOf(out) === 'flat') return null
  return out
}

/** Bands that change the sound (none when bypassed). */
export function activeBands(eq: Eq | null | undefined): EqBand[] {
  if (!eq || eq.bypass) return []
  return eq.bands.filter((b) => !hasGain(b.type) || Math.abs(b.gain) >= 0.05)
}

/** The EQ's output gain in dB (0 when bypassed). */
export const eqOutputDb = (eq: Eq | null | undefined): number => (!eq || eq.bypass ? 0 : (eq.output ?? 0))

const n = (v: number, d = 4): string => String(Number(v.toFixed(d)))

/** The FFmpeg filter for one band. */
export function ffmpegBand(b: EqBand): string {
  switch (b.type) {
    case 'peaking':
      return `equalizer=f=${n(b.freq)}:t=q:w=${n(b.q)}:g=${n(b.gain)}`
    case 'lowshelf':
    case 'highshelf':
      return `${b.type}=f=${n(b.freq)}:t=s:w=1:g=${n(b.gain)}`
    default:
      return `${b.type}=f=${n(b.freq)}:p=2:t=q:w=${n(b.q)}`
  }
}

export interface WebAudioBand {
  type: BiquadFilterType
  frequency: number
  Q: number
  gain: number
}

/** The BiquadFilterNode settings for one band. */
export function webAudioBand(b: EqBand): WebAudioBand {
  if (b.type === 'highpass' || b.type === 'lowpass') return { type: b.type, frequency: b.freq, Q: 20 * Math.log10(b.q), gain: 0 }
  return { type: b.type, frequency: b.freq, Q: b.type === 'peaking' ? b.q : 1, gain: b.gain }
}

/** Normalized RBJ biquad coefficients [b0, b1, b2, a1, a2]. */
export function biquad(b: EqBand, rate: number): [number, number, number, number, number] {
  const w0 = (2 * Math.PI * Math.min(b.freq, rate * 0.499)) / rate
  const cos = Math.cos(w0)
  const sin = Math.sin(w0)
  const A = Math.pow(10, b.gain / 40)
  let c: number[]
  if (b.type === 'peaking') {
    const al = sin / (2 * b.q)
    c = [1 + al * A, -2 * cos, 1 - al * A, 1 + al / A, -2 * cos, 1 - al / A]
  } else if (b.type === 'lowshelf' || b.type === 'highshelf') {
    const al = (sin / 2) * Math.SQRT2
    const s = 2 * Math.sqrt(A) * al
    c =
      b.type === 'lowshelf'
        ? [A * (A + 1 - (A - 1) * cos + s), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - s), A + 1 + (A - 1) * cos + s, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - s]
        : [A * (A + 1 + (A - 1) * cos + s), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - s), A + 1 - (A - 1) * cos + s, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - s]
  } else {
    const al = sin / (2 * b.q)
    c = b.type === 'lowpass' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + al, -2 * cos, 1 - al] : [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + al, -2 * cos, 1 - al]
  }
  const a0 = c[3]
  return [c[0] / a0, c[1] / a0, c[2] / a0, c[4] / a0, c[5] / a0]
}

/** The level change at `freq` Hz through these bands, in dB. */
export function responseDb(bands: EqBand[], freq: number, rate = 48000): number {
  const w = (2 * Math.PI * freq) / rate
  let db = 0
  for (const band of bands) {
    const [b0, b1, b2, a1, a2] = biquad(band, rate)
    const re = (x0: number, x1: number, x2: number): number => x0 + x1 * Math.cos(w) + x2 * Math.cos(2 * w)
    const im = (x1: number, x2: number): number => -x1 * Math.sin(w) - x2 * Math.sin(2 * w)
    const num = Math.hypot(re(b0, b1, b2), im(b1, b2))
    const den = Math.hypot(re(1, a1, a2), im(a1, a2))
    db += 20 * Math.log10(num / den)
  }
  return db
}

/** Short text for a list row: "Voice clarity", "Bass +3 · Treble +2", "Bypassed". */
export function eqSummary(eq: Eq | null | undefined): string {
  if (!eq) return 'Flat'
  if (eq.bypass) return 'Bypassed'
  const preset = presetOf(eq)
  const out = eq.output ? ` · out ${eq.output > 0 ? '+' : ''}${eq.output} dB` : ''
  if (preset) return EQ_PRESETS[preset].label + out
  const basic = ROLES.filter((r) => roleGain(eq, r)).map((r) => `${ROLE_LABELS[r]} ${roleGain(eq, r) > 0 ? '+' : ''}${roleGain(eq, r)}`)
  const others = eq.bands.length - ROLES.filter((r) => roleIndex(eq, r) >= 0).length
  return [...basic, others > 0 ? `${others} more band${others === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') + out || 'Flat'
}
