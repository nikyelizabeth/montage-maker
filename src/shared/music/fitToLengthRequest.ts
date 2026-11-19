/**
 * R14 "Fit to length" request (renderer -> main) and the planner input built from a stored analysis. Pure.
 * Times in the request are seconds of the item's audio; plans come back in samples at the item's analysis rate.
 */
import { barLevelsDb, fitToLength, FitError, type FitInput, type FitPlan } from './fitToLength'
import { fitInputForRange } from './fitToLengthApply'
import type { EffectiveMusic } from './musicAnalysisStore'

export interface FitRequest {
  /** Target length in seconds (0.5 .. 6 h). */
  targetSeconds: number
  /** Part of the item to fit (seconds); absent = the whole item. */
  from?: number
  to?: number
  /** Must-keep regions (seconds of the item), at most 64. */
  pins?: { start: number; end: number }[]
  /** Variations wanted (1..4). */
  count?: number
}

export type FitResult = { ok: true; sampleRate: number; plans: FitPlan[] } | { ok: false; error: string }

export const FIT_MAX_TARGET_SECONDS = 6 * 3600
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Throws with a user-facing reason when `raw` is not a valid request. */
export function validateFitRequest(raw: unknown): FitRequest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new FitError('The request is not valid.')
  const r = raw as Record<string, unknown>
  if (!finite(r.targetSeconds) || r.targetSeconds < 0.5 || r.targetSeconds > FIT_MAX_TARGET_SECONDS) throw new FitError('The target length must be between 0.5 seconds and 6 hours.')
  for (const k of ['from', 'to'] as const) if (r[k] !== undefined && !(finite(r[k]) && (r[k] as number) >= 0)) throw new FitError('The part to fit is not valid.')
  if (r.from !== undefined && r.to !== undefined && !((r.to as number) > (r.from as number))) throw new FitError('The part to fit is empty.')
  if (r.pins !== undefined) {
    if (!Array.isArray(r.pins) || r.pins.length > 64) throw new FitError('Too many must-keep regions (at most 64).')
    for (const p of r.pins as unknown[]) {
      const q = p as Record<string, unknown>
      if (!q || typeof q !== 'object' || !finite(q.start) || !finite(q.end) || q.start < 0 || !(q.end > q.start)) throw new FitError('A must-keep region is not valid.')
    }
  }
  if (r.count !== undefined && !(Number.isInteger(r.count) && (r.count as number) >= 1 && (r.count as number) <= 4)) throw new FitError('Ask for 1 to 4 variations.')
  return r as unknown as FitRequest
}

/** The planner input for the whole item from its effective analysis and its decoded (mono) samples. */
export function fitInputFromMusic(m: EffectiveMusic, samples: Float32Array): FitInput {
  const length = Math.min(m.lengthSamples || samples.length, samples.length)
  const downbeats = m.downbeats.filter((d) => d >= 0 && d < length)
  return {
    sampleRate: m.sampleRate,
    lengthSamples: length,
    downbeats,
    chords: m.chords.map((c) => ({ startSample: c.startSample, endSample: c.endSample, root: c.root, quality: c.quality })),
    barLevelsDb: barLevelsDb([samples], downbeats, length)
  }
}

/** Plans for a request (after validation), or the reason there are none. */
export function planFitRequest(m: EffectiveMusic, samples: Float32Array, req: FitRequest): FitResult {
  try {
    const whole = fitInputFromMusic(m, samples)
    const sr = whole.sampleRate
    const from = Math.min(whole.lengthSamples, Math.round((req.from ?? 0) * sr))
    const to = Math.min(whole.lengthSamples, req.to === undefined ? whole.lengthSamples : Math.round(req.to * sr))
    if (!(to > from)) return { ok: false, error: 'The part to fit is outside the audio.' }
    const pins = (req.pins ?? []).map((p) => ({ start: Math.round(p.start * sr), end: Math.round(p.end * sr) }))
    const input = fitInputForRange({ ...whole, pins }, from, to)
    if (input.downbeats.length < 3) return { ok: false, error: 'No bars were found. Set the tempo and a bar start in Detect tempo first.' }
    const plans = fitToLength(input, Math.round(req.targetSeconds * sr), { count: req.count ?? 4 })
    return { ok: true, sampleRate: sr, plans }
  } catch (e) {
    return { ok: false, error: e instanceof FitError ? e.message : 'The song could not be fitted.' }
  }
}
