import { automationAtSample, automationRange, type AutomationCurve } from './automation'
import type { AutomationCommand } from './automationOps'
import { surroundPanFromNorm, type SurroundPanParam } from './surroundPan'
import type { TempoMap } from './timebase'

/**
 * Read-only automation lane math of the Music Studio arrangement (UX-fidelity-music-g cp1). Turns one curve into pixel points
 * for a polyline: x from the sample position (pixels per second), y from the value inside the property's range. No DOM; the
 * component draws the result. Editing curves is a later task.
 */
export const LANE_STEPS_PER_SEGMENT = 12

const rangeOf = automationRange

/** Curves that target `trackId` and have at least one point. */
export const curvesForTrack = (curves: readonly AutomationCurve[] | undefined, trackId: string): AutomationCurve[] =>
  (curves ?? []).filter((c) => c.target === trackId && c.points.length > 0)

/** Half a point diamond (14 px): the vertical inset so points at the value limits show whole and keep their full hit area. */
export const LANE_VALUE_INSET = 7
/** Inset for a lane `height` px high (smaller in very short lanes so the value range keeps half the height). */
export const laneInset = (height: number): number => Math.max(0, Math.min(LANE_VALUE_INSET, height / 4))

/**
 * Display range for volume lanes (data still uses KF_PROPS −60..+24). A tighter window makes
 * −18/0/−6/−12 dB shapes readable in a 40 px lane (POLISH-B4b curve editor).
 */
/** −30..+6 keeps −12↔0 above 8 px in a 40 px lane while still covering typical mix moves. */
export const VOLUME_LANE_RANGE = { min: -30, max: 6 } as const

/** Visual min/max for lane y mapping (volume uses VOLUME_LANE_RANGE; others use automationRange). */
export function laneDisplayRange(prop: AutomationCurve['prop']): { min: number; max: number } {
  return prop === 'volume' ? VOLUME_LANE_RANGE : rangeOf(prop)
}

/** Value -> y in a lane `height` px high (max at the top, min at the bottom, inset by half a diamond). */
export function valueToY(prop: AutomationCurve['prop'], v: number, height: number): number {
  const { min, max } = laneDisplayRange(prop)
  const t = max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0
  const pad = laneInset(height)
  return pad + (1 - t) * Math.max(0, height - 2 * pad)
}

/** Sample of a point on the project timeline (null: a musical curve without a tempo map). */
export const pointSample = (c: AutomationCurve, pos: number, tempo?: TempoMap): number | null => (c.anchor === 'absolute' ? pos : tempo ? tempo.ticksToSamples(pos) : null)
/** Point position (whole tick or sample, 0 or more) for a sample of the timeline. */
export const posAtSample = (c: AutomationCurve, sample: number, tempo?: TempoMap): number | null =>
  c.anchor === 'absolute' ? Math.max(0, Math.round(sample)) : tempo ? Math.max(0, Math.round(tempo.samplesToTicks(Math.max(0, sample)))) : null

/**
 * Commands that move the points at `positions` by `deltaSec` seconds (anchoring kept: ticks follow the tempo map). Ordered so a
 * point never lands on one that has not moved yet: rightmost first when moving later, leftmost first when moving earlier.
 */
export function planAutomationMove(c: AutomationCurve, positions: readonly number[], deltaSec: number, sr: number, tempo?: TempoMap): AutomationCommand[] {
  const want = new Set(positions)
  const picked = c.points.filter((p) => want.has(p.pos)).sort((a, b) => (deltaSec > 0 ? b.pos - a.pos : a.pos - b.pos))
  const out: AutomationCommand[] = []
  for (const p of picked) {
    const s = pointSample(c, p.pos, tempo)
    const to = s === null ? null : posAtSample(c, s + deltaSec * sr, tempo)
    if (to === null || to === p.pos) continue
    out.push({ op: 'automationMovePoint', curveId: c.id, pos: p.pos, to })
  }
  return out
}

/** y inside a lane `height` px high -> value (the inverse of `valueToY`, clamped to the display range). */
export function yToValue(prop: AutomationCurve['prop'], y: number, height: number): number {
  const { min, max } = laneDisplayRange(prop)
  const pad = laneInset(height)
  const span = Math.max(1, height - 2 * pad)
  const t = Math.min(1, Math.max(0, 1 - (y - pad) / span))
  return min + t * (max - min)
}

/**
 * Pixel points of a curve across `widthPx` of the lane. The end values hold before the first and after the last point, so the
 * line spans the lane. Each segment between points is sampled so easing shows; sample count is bounded by the point count.
 */
export function laneLine(c: AutomationCurve, sr: number, pps: number, widthPx: number, height: number, tempo?: TempoMap): { x: number; y: number }[] {
  if (c.points.length === 0 || sr <= 0 || pps <= 0) return []
  const at = (i: number): number => (c.anchor === 'absolute' ? c.points[i].pos : tempo ? tempo.ticksToSamples(c.points[i].pos) : 0)
  if (c.anchor === 'musical' && !tempo) return []
  const px = (s: number): number => (s / sr) * pps
  const out: { x: number; y: number }[] = []
  const push = (s: number): void => {
    const v = automationAtSample(c, s, c.points[0].v, tempo)
    out.push({ x: px(s), y: valueToY(c.prop, v, height) })
  }
  out.push({ x: 0, y: valueToY(c.prop, c.points[0].v, height) })
  for (let i = 0; i < c.points.length; i++) {
    const s0 = at(i)
    if (i > 0) {
      const sPrev = at(i - 1)
      for (let k = 1; k < LANE_STEPS_PER_SEGMENT; k++) push(sPrev + ((s0 - sPrev) * k) / LANE_STEPS_PER_SEGMENT)
    }
    push(s0)
  }
  const last = c.points.length - 1
  out.push({ x: Math.max(widthPx, px(at(last))), y: valueToY(c.prop, c.points[last].v, height) })
  return out
}

/** A point value with its unit for tooltips: volume in dB, pan as L/C/R percent, other props plain. */
export const automationValueText = (p: AutomationCurve['prop'], v: number): string => {
  if (p === 'volume') return `${v.toFixed(1)} dB`
  if (p === 'pan') {
    const pct = Math.round(Math.abs(v) * 100)
    return pct === 0 ? 'C' : `${v < 0 ? 'L' : 'R'} ${pct}%`
  }
  if (p === 'pluginParam' || p === 'pluginMix' || p === 'insertParam' || p === 'insertMix') return `${Math.round(v * 100)}%`
  const sp = SURROUND_LANE[p]
  if (sp) {
    const x = surroundPanFromNorm(sp.param, v)
    return sp.deg ? `${Math.round(x)}°` : `${Math.round(x * 100)}%`
  }
  return v.toFixed(2)
}
/** Surround panner lanes: the panner parameter, its label and whether it is shown in degrees. */
const SURROUND_LANE: Partial<Record<AutomationCurve['prop'], { param: SurroundPanParam; label: string; deg: boolean }>> = {
  surroundAzimuth: { param: 'azimuth', label: 'Surround angle', deg: true },
  surroundElevation: { param: 'elevation', label: 'Surround elevation', deg: true },
  surroundSpread: { param: 'spread', label: 'Surround spread', deg: false },
  surroundWidth: { param: 'width', label: 'Surround width', deg: true },
  surroundLfe: { param: 'lfe', label: 'Surround LFE send', deg: false }
}
export const propLabel = (p: AutomationCurve['prop']): string =>
  SURROUND_LANE[p] ? SURROUND_LANE[p]!.label : p === 'pan' ? 'Pan' : p === 'volume' ? 'Volume' : p === 'pluginParam' ? 'Plugin parameter' : p === 'insertParam' ? 'Effect parameter' : p === 'pluginMix' || p === 'insertMix' ? 'Dry/wet' : p.charAt(0).toUpperCase() + p.slice(1)
