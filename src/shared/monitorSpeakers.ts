/**
 * R12b-monitoring: the speaker stage of the monitor section, as pure data and arithmetic (no audio, no IPC). Mirrors
 * native/audio-service/src/MonitorSpeakers.h; the engine applies the resolved active set at the device write.
 *
 * Model
 *   One speaker map per speaker set (Main / Alt): which device output plays Left, Right and Sub, a calibration trim per speaker
 *   (dB, -24..+12) and a distance delay per speaker (ms, 0..20; 1 ms is about 34 cm of air), plus bass management.
 *   Bass management (only with a Sub output): a 4th-order Linkwitz-Riley crossover (two cascaded 2nd-order Butterworth sections)
 *   high-passes Left and Right and sends the low-passed sum L+R to the Sub. LR4 high + low sum back to a flat (all-pass) response.
 *   Without bass management the Sub output stays silent (a stereo master has no LFE channel).
 *
 * Originals are preserved: the stage only changes what the speakers play. The mix, bounces, captures and every export are taken
 * before it, and the default map (Left -> Out 1, Right -> Out 2, no Sub, 0 dB, 0 ms) is an exact bypass in the engine.
 */

export const SPEAKER_ROLES = ['left', 'right', 'sub'] as const
export type SpeakerRole = (typeof SPEAKER_ROLES)[number]

export const SPEAKER_TRIM_MIN_DB = -24
export const SPEAKER_TRIM_MAX_DB = 12
export const SPEAKER_DELAY_MAX_MS = 20
export const CROSSOVER_MIN_HZ = 40
export const CROSSOVER_MAX_HZ = 200
export const CROSSOVER_DEFAULT_HZ = 80
/** Highest device output channel index a speaker may use (0-based, same range as the cue pairs). */
export const SPEAKER_MAX_OUTPUT = 63
/** Speed of sound used for the distance readout (m/s at about 20 °C). */
export const SPEED_OF_SOUND = 343

export interface SpeakerOut {
  /** Device output channel (0-based); -1 = not played. */
  out: number
  trimDb: number
  delayMs: number
}

export interface SpeakerMap {
  left: SpeakerOut
  right: SpeakerOut
  sub: SpeakerOut
  bassManagement: boolean
  crossoverHz: number
}

export interface SpeakerMaps {
  main: SpeakerMap
  alt: SpeakerMap
}

export function defaultSpeakerMap(): SpeakerMap {
  return {
    left: { out: 0, trimDb: 0, delayMs: 0 },
    right: { out: 1, trimDb: 0, delayMs: 0 },
    sub: { out: -1, trimDb: 0, delayMs: 0 },
    bassManagement: false,
    crossoverHz: CROSSOVER_DEFAULT_HZ
  }
}

/** Alt starts as a copy of Main, so switching sets changes nothing until the user maps Alt elsewhere. */
export function defaultSpeakerMaps(): SpeakerMaps {
  return { main: defaultSpeakerMap(), alt: defaultSpeakerMap() }
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A speaker patch from untrusted input: unknown fields dropped, numbers clamped, a bad output index ignored. */
export function cleanSpeakerOutPatch(raw: unknown): Partial<SpeakerOut> {
  const p: Partial<SpeakerOut> = {}
  if (!isObj(raw)) return p
  const o = raw['out']
  if (typeof o === 'number' && Number.isInteger(o) && o >= -1 && o <= SPEAKER_MAX_OUTPUT) p.out = o
  const t = raw['trimDb'], d = raw['delayMs']
  if (typeof t === 'number' && Number.isFinite(t)) p.trimDb = clamp(t, SPEAKER_TRIM_MIN_DB, SPEAKER_TRIM_MAX_DB)
  if (typeof d === 'number' && Number.isFinite(d)) p.delayMs = clamp(d, 0, SPEAKER_DELAY_MAX_MS)
  return p
}

export interface SpeakerMapPatch {
  set: 'main' | 'alt'
  left?: Partial<SpeakerOut>
  right?: Partial<SpeakerOut>
  sub?: Partial<SpeakerOut>
  bassManagement?: boolean
  crossoverHz?: number
}

/** Validates a renderer speaker-map patch; null when the set is missing or unknown. */
export function cleanSpeakerMapPatch(raw: unknown): SpeakerMapPatch | null {
  if (!isObj(raw) || (raw['set'] !== 'main' && raw['set'] !== 'alt')) return null
  const p: SpeakerMapPatch = { set: raw['set'] }
  for (const r of SPEAKER_ROLES) if (isObj(raw[r])) p[r] = cleanSpeakerOutPatch(raw[r])
  if (typeof raw['bassManagement'] === 'boolean') p.bassManagement = raw['bassManagement']
  const x = raw['crossoverHz']
  if (typeof x === 'number' && Number.isFinite(x)) p.crossoverHz = clamp(x, CROSSOVER_MIN_HZ, CROSSOVER_MAX_HZ)
  return p
}

export function applySpeakerMapPatch(maps: SpeakerMaps, p: SpeakerMapPatch): SpeakerMaps {
  const cur = maps[p.set]
  const next: SpeakerMap = {
    left: { ...cur.left, ...(p.left ?? {}) },
    right: { ...cur.right, ...(p.right ?? {}) },
    sub: { ...cur.sub, ...(p.sub ?? {}) },
    bassManagement: p.bassManagement ?? cur.bassManagement,
    crossoverHz: p.crossoverHz ?? cur.crossoverHz
  }
  return { ...maps, [p.set]: next }
}

/** The engine request body of one speaker map (type monitorSpeakers, protocol 37): outputs, linear trims, delays in ms. */
export interface SpeakerWire {
  outs: [number, number, number]
  trims: [number, number, number]
  delays: [number, number, number]
  bass: boolean
  crossoverHz: number
}

const gain = (db: number): number => Math.pow(10, db / 20)

export function speakerWire(m: SpeakerMap): SpeakerWire {
  const sp = [m.left, m.right, m.sub]
  return {
    outs: sp.map((s) => s.out) as SpeakerWire['outs'],
    trims: sp.map((s) => gain(clamp(Number.isFinite(s.trimDb) ? s.trimDb : 0, SPEAKER_TRIM_MIN_DB, SPEAKER_TRIM_MAX_DB))) as SpeakerWire['trims'],
    delays: sp.map((s) => clamp(Number.isFinite(s.delayMs) ? s.delayMs : 0, 0, SPEAKER_DELAY_MAX_MS)) as SpeakerWire['delays'],
    bass: m.bassManagement,
    crossoverHz: clamp(Number.isFinite(m.crossoverHz) ? m.crossoverHz : CROSSOVER_DEFAULT_HZ, CROSSOVER_MIN_HZ, CROSSOVER_MAX_HZ)
  }
}

/** True when the map plays exactly what the engine played before the speaker stage existed (the engine then bypasses it). */
export function isIdentitySpeakerMap(m: SpeakerMap): boolean {
  return m.left.out === 0 && m.right.out === 1 && m.sub.out < 0 && m.left.trimDb === 0 && m.right.trimDb === 0 && m.left.delayMs === 0 && m.right.delayMs === 0
}

/** Bass management only runs with a Sub output; otherwise Left and Right stay full range. */
export const bassManaged = (m: SpeakerMap): boolean => m.bassManagement && m.sub.out >= 0

/** Delay in whole samples at a sample rate (the engine rounds the same way). */
export const delaySamples = (ms: number, rate: number): number => Math.round((clamp(ms, 0, SPEAKER_DELAY_MAX_MS) * rate) / 1000)

/** The distance a delay stands for, in metres (display only). */
export const delayToMetres = (ms: number): number => (ms * SPEED_OF_SOUND) / 1000

/** Normalised biquad coefficients (a0 = 1). */
export interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

/** 2nd-order Butterworth low or high pass (Q = 1/sqrt 2), bilinear transform; two in series form one LR4 branch. */
export function butterworth2(fc: number, rate: number, high: boolean): Biquad {
  const w = (2 * Math.PI * clamp(fc, 1, rate * 0.45)) / rate
  const cw = Math.cos(w), alpha = Math.sin(w) / (2 * Math.SQRT1_2)
  const a0 = 1 + alpha
  const k = high ? (1 + cw) / 2 : (1 - cw) / 2
  return { b0: k / a0, b1: (high ? -2 * k : 2 * k) / a0, b2: k / a0, a1: (-2 * cw) / a0, a2: (1 - alpha) / a0 }
}

/** Magnitude of a biquad at frequency f (reference for tests and the help numbers). */
export function biquadMagnitude(q: Biquad, f: number, rate: number): number {
  const w = (2 * Math.PI * f) / rate
  const re = (c0: number, c1: number, c2: number): number => c0 + c1 * Math.cos(-w) + c2 * Math.cos(-2 * w)
  const im = (c1: number, c2: number): number => c1 * Math.sin(-w) + c2 * Math.sin(-2 * w)
  const nr = re(q.b0, q.b1, q.b2), ni = im(q.b1, q.b2)
  const dr = re(1, q.a1, q.a2), di = im(q.a1, q.a2)
  return Math.hypot(nr, ni) / Math.hypot(dr, di)
}
