/**
 * Sample pencil (1.6.14): redraw individual samples at maximum arrangement zoom to remove a click.
 *
 * Control plane + offline process step — pure TypeScript, no I/O, never on the audio thread.
 * Non-destructive: strokes are stored as an offline history step (`type: 'samplePencil'`); the
 * ORIGINAL audio is never written. Playback and export share `renderHistory` → `applySamplePencil`,
 * so they agree sample for sample. Protected projects: work stays in memory only.
 *
 * Patent-safe form: freehand sample redraw / click repair (pre-2010 DAW editing). Neutral name only.
 */
import { MAX_PPS } from './arrangementView'

/** Labs gate id (LABS_FLAGS row; default off). */
export const SAMPLE_PENCIL_LABS_ID = 'labs.samplePencil' as const

/** Arrangement must be at max zoom before the pencil may draw. */
export const SAMPLE_PENCIL_MIN_PPS = MAX_PPS

/** One stroke may rewrite at most this many consecutive samples (~1 s at 48 kHz). */
export const MAX_PENCIL_SAMPLES = 48_000

/** Cap strokes inside one offline step so a corrupt payload cannot allocate without bound. */
export const MAX_PENCIL_STROKES = 64

/** Undo label for one completed pencil stroke (or clear). */
export const SAMPLE_PENCIL_UNDO_LABEL = 'Edit sample pencil'

/**
 * One contiguous rewrite. `channel` is a 0-based channel index, or `-1` to write the same
 * values into every channel (linked stereo repair).
 */
export interface SamplePencilStroke {
  /** Clip-local sample index of the first rewritten sample (0 = start of the audio at that history step). */
  at: number
  /** Channel index, or -1 for all channels. */
  channel: number
  /** Replacement sample values in [-1, 1]. */
  values: number[]
}

export type SamplePencilOp = { type: 'samplePencil'; strokes: SamplePencilStroke[] }

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)
const isSample = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= -1 && v <= 1

/** True when arrangement zoom is at the sample-pencil floor (max pps). */
export function samplePencilZoomReady(pps: number): boolean {
  return typeof pps === 'number' && Number.isFinite(pps) && pps >= SAMPLE_PENCIL_MIN_PPS
}

/** Reason why a stroke cannot be used, or null. */
export function samplePencilStrokeProblem(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'stroke is missing'
  const s = raw as Record<string, unknown>
  if (!isInt(s.at) || s.at < 0) return 'stroke start must be a whole sample index ≥ 0'
  if (!isInt(s.channel) || s.channel < -1 || s.channel > 7) return 'stroke channel must be -1 (all) or 0..7'
  if (!Array.isArray(s.values) || s.values.length < 1) return 'stroke needs at least one sample'
  if (s.values.length > MAX_PENCIL_SAMPLES) return `a stroke may rewrite at most ${MAX_PENCIL_SAMPLES} samples`
  for (const v of s.values) if (!isSample(v)) return 'stroke samples must be finite numbers between -1 and 1'
  return null
}

/** Reason why a sample-pencil offline op cannot be used, or null. */
export function samplePencilOpProblem(op: unknown): string | null {
  if (typeof op !== 'object' || op === null) return 'sample pencil is missing'
  const o = op as Record<string, unknown>
  if (o.type !== 'samplePencil') return 'not a sample pencil process'
  if (!Array.isArray(o.strokes)) return 'sample pencil strokes must be a list'
  if (o.strokes.length > MAX_PENCIL_STROKES) return `up to ${MAX_PENCIL_STROKES} strokes per sample pencil step`
  for (const st of o.strokes) {
    const p = samplePencilStrokeProblem(st)
    if (p) return p
  }
  return null
}

/** Build a validated offline op (throws via problem string when invalid — callers check first). */
export function buildSamplePencilOp(strokes: readonly SamplePencilStroke[]): SamplePencilOp {
  const op: SamplePencilOp = {
    type: 'samplePencil',
    strokes: strokes.map((s) => ({ at: s.at, channel: s.channel, values: s.values.slice() }))
  }
  const p = samplePencilOpProblem(op)
  if (p) throw new Error(p)
  return op
}

/**
 * Apply strokes in order onto a copy of `ch`. Later strokes overwrite earlier ones where they overlap.
 * Never mutates the input arrays.
 */
export function applySamplePencil(ch: Float32Array[], strokes: readonly SamplePencilStroke[]): Float32Array[] {
  const p = samplePencilOpProblem({ type: 'samplePencil', strokes })
  if (p) throw new Error(p)
  const len = ch[0]?.length ?? 0
  if (ch.some((c) => c.length !== len)) throw new Error('All channels must have the same length.')
  const out = ch.map((c) => c.slice())
  for (const st of strokes) {
    const end = Math.min(len, st.at + st.values.length)
    if (st.at >= len) continue
    const write = (c: Float32Array): void => {
      for (let i = st.at, k = 0; i < end; i++, k++) c[i] = st.values[k]!
    }
    if (st.channel === -1) {
      for (const c of out) write(c)
    } else if (st.channel >= 0 && st.channel < out.length) {
      write(out[st.channel]!)
    }
  }
  return out
}

/**
 * Turn a freehand draw (sample index → value) into one contiguous stroke.
 * Points are sorted by sample; gaps are filled by holding the previous value (no interpolation invents peaks).
 * Returns null when there are no usable points.
 */
export function strokeFromDraw(
  points: readonly { sample: number; value: number }[],
  channel: number
): SamplePencilStroke | null {
  if (!isInt(channel) || channel < -1 || channel > 7) return null
  const clean = points
    .filter((p) => isInt(p.sample) && p.sample >= 0 && isSample(p.value))
    .sort((a, b) => a.sample - b.sample)
  if (clean.length < 1) return null
  const at = clean[0]!.sample
  const last = clean[clean.length - 1]!.sample
  const n = last - at + 1
  if (n < 1 || n > MAX_PENCIL_SAMPLES) return null
  const values = new Array<number>(n)
  let pi = 0
  let hold = clean[0]!.value
  for (let i = 0; i < n; i++) {
    const s = at + i
    while (pi + 1 < clean.length && clean[pi + 1]!.sample <= s) {
      pi++
      hold = clean[pi]!.value
    }
    if (clean[pi]!.sample === s) hold = clean[pi]!.value
    values[i] = hold
  }
  const stroke: SamplePencilStroke = { at, channel, values }
  return samplePencilStrokeProblem(stroke) ? null : stroke
}

/** Append one stroke onto an existing list (caps length; pure). */
export function appendStroke(
  strokes: readonly SamplePencilStroke[],
  stroke: SamplePencilStroke
): { ok: true; strokes: SamplePencilStroke[] } | { ok: false; reason: string } {
  const p = samplePencilStrokeProblem(stroke)
  if (p) return { ok: false, reason: p }
  if (strokes.length >= MAX_PENCIL_STROKES) return { ok: false, reason: `up to ${MAX_PENCIL_STROKES} strokes per sample pencil step` }
  return { ok: true, strokes: [...strokes, { at: stroke.at, channel: stroke.channel, values: stroke.values.slice() }] }
}
