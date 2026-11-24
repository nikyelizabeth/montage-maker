/**
 * Shared automation curves (ARCH-2). One curve model for audio and video; pure evaluation, no UI.
 *
 * A point's position is either a musical TICK (`anchor: 'musical'`, follows tempo changes through the tempo map) or an
 * absolute SAMPLE (`anchor: 'absolute'`). Evaluation always happens on the sample timeline: audio asks for a sample
 * (`automationAtSample`), video asks for a frame and gets its music sample through `timebase.ts`
 * (`automationAtFrame`). Easing and value ranges are the keyframe ones (`keyframes.ts`: same `Easing`, same `ease()`,
 * same `KF_PROPS` ranges), so a keyframe track converts to an absolute curve without changing its values
 * (`automationPointsFromKeyframes`). Keyframes stay as they are; nothing in `keyframes.ts` changes.
 */
import { EASING_KINDS, KF_PROPS, KF_PROP_NAMES, ease, type Easing, type Keyframe, type KfProp } from '../montage/keyframes'
import { MAX_TICKS, TempoMap, defaultSync, secondsToSamples, videoFrameToMusicSample, type Fps, type SyncModel } from './timebase'
import { MAX_SAMPLE, isFiniteNum, isInt, isMusicId, isObj } from './check'

export const AUTOMATION_CAPS = { curves: 256, points: 4096 } as const
/**
 * Keyframe properties (shared vocabulary; `volume` is the same dB offset as a track's gain), audio `pan`, and (DAW-E7b) hosted
 * plugin lanes: `pluginParam` (one plugin parameter, normalised 0..1, addressed by `param.slot` + the plugin's stable
 * parameter id `param.id`) and `pluginMix` (the slot's dry/wet, 0..1, `param.slot` only). Built-in effect lanes (3589g):
 * `insertParam` (one parameter of a built-in insert, addressed by the insert's stable id `param.slot` + the parameter KEY
 * `param.key` from `INSERT_PARAMS`, normalised 0..1 through that parameter's range, see `audioInserts.ts` paramToNorm) and
 * `insertMix` (the insert's dry/wet, 0..1, `param.slot` only). Addressing by id + key keeps a lane on its effect when the chain
 * is reordered or the type gains appended parameters. Surround panner lanes (R12b) `surroundAzimuth|Elevation|Spread|Width|Lfe`:
 * one track's panner parameter, normalised 0..1 through `SURROUND_PAN_RANGES` (surroundPan.ts surroundPanFromNorm; azimuth
 * moves linearly in degrees); they play only while the master format is surround.
 */
export const SURROUND_AUTOMATION_PROPS = ['surroundAzimuth', 'surroundElevation', 'surroundSpread', 'surroundWidth', 'surroundLfe'] as const
/** Object lanes (IMM-objects): `target` is the object id; normalised 0..1 through `OBJECT_RANGES` (objectWithLanes). */
export const OBJECT_AUTOMATION_PROPS = ['objectAzimuth', 'objectElevation', 'objectDistance', 'objectSize', 'objectGain'] as const
export const AUTOMATION_PROPS = [...KF_PROP_NAMES, 'pan', 'pluginParam', 'pluginMix', 'insertParam', 'insertMix', ...SURROUND_AUTOMATION_PROPS, ...OBJECT_AUTOMATION_PROPS] as const
export type AutomationProp = (typeof AUTOMATION_PROPS)[number]
export type AutomationAnchor = 'musical' | 'absolute'
/**
 * Plugin and built-in effect lanes. `id` (pluginParam only) is the plugin's own stable parameter id (VST3 ParamID,
 * 0..2^32-1), never a list index; `key` (insertParam only) is the built-in parameter key, never an array index.
 */
export interface AutomationParamRef { slot: string; id?: number; key?: string }
export const PLUGIN_AUTOMATION_PROPS: readonly AutomationProp[] = ['pluginParam', 'pluginMix']
export const isPluginAutomationProp = (p: AutomationProp): boolean => p === 'pluginParam' || p === 'pluginMix'
export const isInsertAutomationProp = (p: AutomationProp): boolean => p === 'insertParam' || p === 'insertMix'
/** Lanes that name an effect slot in `param` (hosted plugin or built-in insert). */
export const isSlotAutomationProp = (p: AutomationProp): boolean => isPluginAutomationProp(p) || isInsertAutomationProp(p)
export const MAX_PARAM_ID = 0xffffffff
/** Built-in parameter keys are short identifiers (`INSERT_PARAMS` keys such as `threshold`, `b3gain`). */
export const isInsertParamKey = (k: unknown): k is string => typeof k === 'string' && /^[A-Za-z][A-Za-z0-9]{0,31}$/.test(k)

export interface AutomationPoint { pos: number; v: number; e: Easing }
export interface AutomationCurve {
  id: string
  prop: AutomationProp
  /** `master`, a music track id, or a video item id. */
  target: string
  anchor: AutomationAnchor
  /** Strictly increasing `pos`. */
  points: AutomationPoint[]
  /** Plugin and built-in effect lanes: which slot (and parameter). Absent for every other property. */
  param?: AutomationParamRef
}

function fail(m: string): never {
  throw new Error(m)
}

export const isSurroundAutomationProp = (p: unknown): boolean => (SURROUND_AUTOMATION_PROPS as readonly unknown[]).includes(p)

/** The value range of an automatable property (the keyframe ranges, pan -1..1, effect and surround panner lanes 0..1). */
export const isObjectAutomationProp = (p: unknown): boolean => (OBJECT_AUTOMATION_PROPS as readonly unknown[]).includes(p)

export const automationRange = (p: AutomationProp): { min: number; max: number } =>
  p === 'pan' ? { min: -1, max: 1 } : isSlotAutomationProp(p) || isSurroundAutomationProp(p) || isObjectAutomationProp(p) ? { min: 0, max: 1 } : KF_PROPS[p as KfProp]
const range = automationRange

function checkParam(c: Record<string, unknown>, where: string): void {
  const prop = c.prop as AutomationProp
  if (!isSlotAutomationProp(prop)) {
    if (c.param !== undefined) fail(`${where}: only effect lanes name an effect parameter`)
    return
  }
  const plugin = isPluginAutomationProp(prop)
  const what = plugin ? 'plugin' : 'effect'
  const p = c.param
  if (!isObj(p) || !isMusicId(p.slot)) fail(`${where}: the ${what} slot is missing or invalid`)
  if (prop === 'pluginParam') {
    if (!isInt(p.id) || (p.id as number) < 0 || (p.id as number) > MAX_PARAM_ID) fail(`${where}: the plugin parameter id is missing or invalid`)
  } else if (p.id !== undefined) fail(`${where}: this lane has no plugin parameter id`)
  if (prop === 'insertParam') {
    if (!isInsertParamKey(p.key)) fail(`${where}: the effect parameter key is missing or invalid`)
  } else if (p.key !== undefined) fail(`${where}: this lane has no effect parameter key`)
  for (const k of Object.keys(p)) if (k !== 'slot' && k !== 'id' && k !== 'key') fail(`${where}: unknown ${what} parameter field`)
}

function checkEasing(e: unknown, where: string): void {
  if (!isObj(e) || !(EASING_KINDS as readonly string[]).includes(e.k as string)) fail(`${where}: easing is invalid`)
  if (e.k === 'bezier') {
    const b = e.b
    if (!Array.isArray(b) || b.length !== 4 || !b.every((n) => typeof n === 'number' && Number.isFinite(n))) fail(`${where}: bezier points are invalid`)
  }
}

/** Throws with the reason when `raw` is not a valid list of curves. Caps are checked before any point is read. */
export function validateAutomation(raw: unknown): AutomationCurve[] {
  if (!Array.isArray(raw)) fail('is not a list')
  if (raw.length > AUTOMATION_CAPS.curves) fail(`more than ${AUTOMATION_CAPS.curves} curves`)
  const ids = new Set<string>()
  for (const c of raw as unknown[]) {
    if (!isObj(c) || !isMusicId(c.id) || ids.has(c.id as string)) fail('a curve id is missing, invalid or duplicated')
    ids.add(c.id as string)
    const where = `curve ${String(c.id)}`
    if (!(AUTOMATION_PROPS as readonly string[]).includes(c.prop as string)) fail(`${where}: property is not automatable`)
    if (c.target !== 'master' && !isMusicId(c.target)) fail(`${where}: target is invalid`)
    if (c.anchor !== 'musical' && c.anchor !== 'absolute') fail(`${where}: anchor must be musical or absolute`)
    checkParam(c, where)
    if (!Array.isArray(c.points) || c.points.length > AUTOMATION_CAPS.points) fail(`${where}: points are missing or there are more than ${AUTOMATION_CAPS.points}`)
    const r = range(c.prop as AutomationProp)
    let prev = -1
    for (const p of c.points as unknown[]) {
      if (!isObj(p)) fail(`${where}: a point is not an object`)
      const max = c.anchor === 'musical' ? MAX_TICKS : MAX_SAMPLE
      if (!isInt(p.pos) || p.pos < 0 || p.pos > max || p.pos <= prev) fail(`${where}: point positions must be whole, in range and strictly increasing`)
      prev = p.pos
      if (!isFiniteNum(p.v, r.min, r.max)) fail(`${where}: point value is out of range`)
      checkEasing(p.e, where)
    }
  }
  return raw as AutomationCurve[]
}

/** Sample position of point `i` on the project timeline. Musical points need the tempo map. Looked up per probe, so one evaluation costs O(log n), not O(n). */
function pointSampleAt(c: AutomationCurve, tempo: TempoMap | undefined): (i: number) => number {
  if (c.anchor === 'absolute') return (i) => c.points[i].pos
  if (!tempo) fail('musical automation needs the tempo map')
  return (i) => tempo.ticksToSamples(c.points[i].pos)
}

/**
 * Value of a curve at a sample position of the project timeline. Before the first point and after the last, the end values
 * hold; with no points, `fallback`. Between points: the same easing and interpolation as keyframes.
 */
export function automationAtSample(c: AutomationCurve, sample: number, fallback: number, tempo?: TempoMap): number {
  const pts = c.points
  if (pts.length === 0) return fallback
  const at = pointSampleAt(c, tempo)
  const last = pts.length - 1
  if (sample <= at(0)) return pts[0].v
  if (sample >= at(last)) return pts[last].v
  let lo = 0
  let hi = last
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (at(mid) <= sample) lo = mid
    else hi = mid
  }
  const sLo = at(lo)
  const span = at(hi) - sLo
  if (span <= 0) return pts[hi].v
  const a = pts[lo]
  return a.v + (pts[hi].v - a.v) * ease(a.e, (sample - sLo) / span)
}

/** Value of a curve at a video frame: the frame's music sample (frame start plus the sync offset) through `timebase.ts`. */
export function automationAtFrame(c: AutomationCurve, frame: number, fallback: number, sr: number, fps: Fps, tempo?: TempoMap, sync: SyncModel = defaultSync()): number {
  return automationAtSample(c, videoFrameToMusicSample(frame, sync, sr, fps), fallback, tempo)
}

/**
 * Keyframe track (item-local seconds) -> absolute automation points. `offsetSamples` is the music sample of the item's local
 * time 0. Throws when a point would land before sample 0 or two points collide, rather than changing the curve.
 */
export function automationPointsFromKeyframes(keys: readonly Keyframe[], sr: number, offsetSamples = 0): AutomationPoint[] {
  const out: AutomationPoint[] = keys.map((k) => ({ pos: secondsToSamples(k.t, sr) + offsetSamples, v: k.v, e: { ...k.e } }))
  let prev = -1
  for (const p of out) {
    if (p.pos < 0) fail('a keyframe would land before sample 0')
    if (p.pos <= prev) fail('keyframes collide on the sample grid')
    prev = p.pos
  }
  return out
}
