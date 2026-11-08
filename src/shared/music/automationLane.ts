import { KF_PROPS, type KfProp } from '../montage/keyframes'
import { automationAtSample, type AutomationCurve } from './automation'
import type { TempoMap } from './timebase'

/**
 * Read-only automation lane math of the Music Studio arrangement (UX-fidelity-music-g cp1). Turns one curve into pixel points
 * for a polyline: x from the sample position (pixels per second), y from the value inside the property's range. No DOM; the
 * component draws the result. Editing curves is a later task.
 */
export const LANE_STEPS_PER_SEGMENT = 12

const rangeOf = (prop: AutomationCurve['prop']): { min: number; max: number } => (prop === 'pan' ? { min: -1, max: 1 } : KF_PROPS[prop as KfProp])

/** Curves that target `trackId` and have at least one point. */
export const curvesForTrack = (curves: readonly AutomationCurve[] | undefined, trackId: string): AutomationCurve[] =>
  (curves ?? []).filter((c) => c.target === trackId && c.points.length > 0)

/** Value -> y in a lane `height` px high (max at the top, min at the bottom, 2 px padding). */
export function valueToY(prop: AutomationCurve['prop'], v: number, height: number): number {
  const { min, max } = rangeOf(prop)
  const t = max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0
  const pad = 2
  return pad + (1 - t) * Math.max(0, height - 2 * pad)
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

export const propLabel = (p: AutomationCurve['prop']): string => (p === 'pan' ? 'Pan' : p === 'volume' ? 'Volume' : p.charAt(0).toUpperCase() + p.slice(1))
