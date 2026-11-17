/**
 * Automation point operations (SE-5 cp2): add / set / move / remove one point of a shared automation curve. Pure: each returns a
 * new MusicSection (or a refusal text) and `applyMusicCommand` validates the result with `validateAutomation` (caps, ranges,
 * strictly increasing positions). One command = one undo step. A point is addressed by its `pos` (tick for musical curves,
 * sample for absolute ones), the same way keyframes are addressed by `t`.
 */
import { cleanEasing, type Easing } from '../montage/keyframes'
import { AUTOMATION_CAPS, AUTOMATION_PROPS, automationRange, isSlotAutomationProp, type AutomationAnchor, type AutomationCurve, type AutomationParamRef, type AutomationPoint, type AutomationProp } from './automation'

export { automationRange }

/**
 * The part of a music section these operations read and write. Structural on purpose: importing `MusicSection` from
 * `model.ts` would put this module in a dependency cycle with it (`model.ts` runs these commands). Callers pass a
 * `MusicSection` and get the same type back.
 */
export interface AutomationHost { automation?: AutomationCurve[]; tracks: ReadonlyArray<{ id: string }>; vcas?: unknown }

/** A mixer VCA id (VCAs take a volume lane; see vca.ts, not imported here for the same cycle reason). */
const isVcaId = (s: AutomationHost, id: string): boolean => Array.isArray(s.vcas) && s.vcas.some((v) => typeof v === 'object' && v !== null && (v as { id?: unknown }).id === id)

export type AutomationCommand =
  /** Adds a point; `create` makes the curve first when `curveId` does not exist yet (plugin lanes also give `param`). */
  | { op: 'automationAddPoint'; curveId: string; pos: number; v: number; e?: Easing; create?: { target: string; prop: AutomationProp; anchor: AutomationAnchor; param?: AutomationParamRef } }
  /** Changes the value and/or easing of the point at `pos`. */
  | { op: 'automationSetPoint'; curveId: string; pos: number; v?: number; e?: Easing }
  /** Moves the point at `pos` to `to`, optionally with a new value. */
  | { op: 'automationMovePoint'; curveId: string; pos: number; to: number; v?: number }
  /** Removes the point at `pos`; the last point removed removes the curve. */
  | { op: 'automationRemovePoint'; curveId: string; pos: number }

export const AUTOMATION_OPS = ['automationAddPoint', 'automationSetPoint', 'automationMovePoint', 'automationRemovePoint'] as const

export const automationCommandLabel = (c: AutomationCommand): string =>
  c.op === 'automationAddPoint' ? 'Add automation point' : c.op === 'automationSetPoint' ? 'Change automation point' : c.op === 'automationMovePoint' ? 'Move automation point' : 'Remove automation point'

const clampV = (p: AutomationProp, v: number): number => {
  const r = automationRange(p)
  return Math.min(r.max, Math.max(r.min, v))
}

const indexOfPos = (c: AutomationCurve, pos: number): number => c.points.findIndex((p) => p.pos === pos)
const setCurves = <S extends AutomationHost>(s: S, curves: AutomationCurve[]): S => ({ ...s, automation: curves })
const replaceCurve = <S extends AutomationHost>(s: S, c: AutomationCurve): S => setCurves(s, (s.automation ?? []).map((x) => (x.id === c.id ? c : x)))
const sorted = (pts: AutomationPoint[]): AutomationPoint[] => [...pts].sort((a, b) => a.pos - b.pos)

/** The track a command's curve targets, for the locked-strip check (null: master or unknown). */
export function automationCommandTarget(s: AutomationHost, c: AutomationCommand): string | null {
  const curve = (s.automation ?? []).find((x) => x.id === c.curveId)
  const target = curve?.target ?? (c.op === 'automationAddPoint' ? c.create?.target : undefined)
  return target && target !== 'master' ? target : null
}

/** Runs one automation command. Returns the new section or the refusal text. */
export function runAutomation<S extends AutomationHost>(s: S, cmd: AutomationCommand): S | string {
  const list = s.automation ?? []
  const curve = list.find((x) => x.id === cmd.curveId)
  if (!Number.isInteger(cmd.pos) || cmd.pos < 0) return 'a point position must be a whole number, 0 or more'
  if (cmd.op === 'automationAddPoint') {
    if (!Number.isFinite(cmd.v)) return 'the value must be a number'
    let base = curve
    if (!base) {
      if (!cmd.create) return 'that automation curve is not there'
      if (!(AUTOMATION_PROPS as readonly string[]).includes(cmd.create.prop)) return 'that property cannot be automated'
      if (list.length >= AUTOMATION_CAPS.curves) return `a project holds at most ${AUTOMATION_CAPS.curves} automation curves`
      if (cmd.create.target !== 'master' && !s.tracks.some((t) => t.id === cmd.create!.target) && !(cmd.create.prop === 'volume' && isVcaId(s, cmd.create.target))) return 'that track is not there'
      if (isSlotAutomationProp(cmd.create.prop) !== (cmd.create.param !== undefined)) return 'only effect lanes name an effect slot, and they must'
      base = { id: cmd.curveId, prop: cmd.create.prop, target: cmd.create.target, anchor: cmd.create.anchor, points: [], ...(cmd.create.param ? { param: { ...cmd.create.param } } : {}) }
    }
    if (indexOfPos(base, cmd.pos) !== -1) return 'there is already a point at that position: use automationSetPoint'
    if (base.points.length >= AUTOMATION_CAPS.points) return `a curve holds at most ${AUTOMATION_CAPS.points} points`
    const next: AutomationCurve = { ...base, points: sorted([...base.points, { pos: cmd.pos, v: clampV(base.prop, cmd.v), e: cleanEasing(cmd.e) }]) }
    return setCurves(s, curve ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next])
  }
  if (!curve) return 'that automation curve is not there'
  const i = indexOfPos(curve, cmd.pos)
  if (i === -1) return 'there is no point at that position'
  if (cmd.op === 'automationRemovePoint') {
    const points = curve.points.filter((_, j) => j !== i)
    return points.length ? replaceCurve(s, { ...curve, points }) : setCurves(s, list.filter((x) => x.id !== curve.id))
  }
  if (cmd.op === 'automationSetPoint') {
    if (cmd.v === undefined && cmd.e === undefined) return 'give a value or an easing'
    if (cmd.v !== undefined && !Number.isFinite(cmd.v)) return 'the value must be a number'
    const p = curve.points[i]
    const points = curve.points.map((q, j) => (j === i ? { pos: p.pos, v: cmd.v === undefined ? p.v : clampV(curve.prop, cmd.v), e: cmd.e === undefined ? p.e : cleanEasing(cmd.e) } : q))
    return replaceCurve(s, { ...curve, points })
  }
  // automationMovePoint
  if (!Number.isInteger(cmd.to) || cmd.to < 0) return 'the new position must be a whole number, 0 or more'
  if (cmd.v !== undefined && !Number.isFinite(cmd.v)) return 'the value must be a number'
  if (cmd.to !== cmd.pos && indexOfPos(curve, cmd.to) !== -1) return 'there is already a point at that position'
  const p = curve.points[i]
  const moved: AutomationPoint = { pos: cmd.to, v: cmd.v === undefined ? p.v : clampV(curve.prop, cmd.v), e: p.e }
  return replaceCurve(s, { ...curve, points: sorted(curve.points.map((q, j) => (j === i ? moved : q))) })
}
