/**
 * Automation snapshot (DAW-E7b cp2, TS half). Compiles the project's automation curves into ONE immutable, validated list of
 * per-lane breakpoints on the absolute sample timeline, in the lane's own units, for the audio service. The audio thread only
 * reads this snapshot: it interpolates linearly between breakpoints (or holds) per sample, never evaluates easing, tempo maps
 * or project data. `snapshotValueAt` is the reference evaluator the native side must match exactly.
 *
 *  - Musical points are converted to samples here (tempo map), rounded to whole samples.
 *  - Linear and hold segments are sent as they are; every other easing is tessellated into linear pieces every
 *    `SNAPSHOT_TESS_SAMPLES` samples (values taken from `automationAtSample`, so they lie on the curve).
 *  - Lanes in `off` mode, lanes being overridden by a live gesture, and plugin lanes whose plugin is not applied are left out
 *    (the engine then uses the static value).
 * Pure: no IO.
 */
import { MAX_INSERTS, MAX_INSERT_PARAMS, paramLogScaled } from '../audioInserts'
import { SURROUND_AUTOMATION_PROPS, automationAtSample, automationRange, isPluginAutomationProp, isSurroundAutomationProp, type AutomationCurve } from './automation'
import { insertLaneState, insertLaneValue, type InsertLaneState } from './automationInsert'
import type { AutomationMode } from './automationModes'
import { pluginLaneState } from './automationPlugin'
import type { MusicSection } from './model'
import type { TempoMap } from './timebase'
import type { PluginDescription } from '../plugins/scan'

export const SNAPSHOT_TESS_SAMPLES = 64
export const SNAPSHOT_CAPS = { lanes: 256, pointsPerLane: 65536, totalPoints: 262144 } as const
/**
 * Engine-side lane kinds. `volume` = dB added to the strip gain; `pan` replaces the strip pan; `pluginMix` the slot dry/wet;
 * `pluginParam` a normalised parameter; `insertMix` a built-in insert's dry/wet 0..1; `insertParam` one built-in parameter
 * in its own unit (Hz, dB, ms, ...; the range of `INSERT_PARAMS`), already mapped from the lane's 0..1. `surround*` (R12b,
 * protocol 36): a track's surround panner parameter as the lane's 0..1 (the engine maps it, mmsurround::fromNorm; master
 * lanes of these kinds are never built).
 */
export const SNAPSHOT_KINDS = ['volume', 'pan', 'pluginMix', 'pluginParam', 'insertMix', 'insertParam', ...SURROUND_AUTOMATION_PROPS] as const
export type SnapshotKind = (typeof SNAPSHOT_KINDS)[number]
/** Bound of an `insertParam` value on the wire (the engine's own insert parameter sanity bound). */
export const INSERT_PARAM_WIRE_MAX = 1.0e6
export const isInsertKind = (k: unknown): boolean => k === 'insertMix' || k === 'insertParam'

export interface SnapshotLane {
  /** `master` or a music track id. */
  track: string
  kind: SnapshotKind
  /** Plugin lanes: the hosted slot id (main maps it to the service position). */
  slot?: string
  /** Built-in insert lanes: the insert's position in its chain (0..MAX_INSERTS-1). */
  pos?: number
  /** pluginParam: the plugin's parameter id; insertParam: the parameter index in the type's table (0..MAX_INSERT_PARAMS-1). */
  param?: number
  /** Flat triples: sample (whole, increasing), value (finite, in range), hold (1: keep this value until the next sample point, 0: linear). */
  pts: number[]
}
export interface AutomationSnapshot { gen: number; lanes: SnapshotLane[] }

const kindOf = (c: AutomationCurve): SnapshotKind | null =>
  (SNAPSHOT_KINDS as readonly string[]).includes(c.prop) ? (c.prop as SnapshotKind) : null

export interface SnapshotOptions {
  gen: number
  tempo?: TempoMap
  /** Mode of a target strip (`master` or track id); default read. */
  modeOf?: (target: string) => AutomationMode
  /** Curve ids whose live gesture currently overrides the curve. */
  overridden?: ReadonlySet<string>
  installed?: readonly PluginDescription[]
}

/** Builds the snapshot. Curves of video items or props the engine does not play are skipped. */
export function buildAutomationSnapshot(s: MusicSection, o: SnapshotOptions): AutomationSnapshot {
  const tracks = new Set(s.tracks.map((t) => t.id))
  const lanes: SnapshotLane[] = []
  for (const c of s.automation ?? []) {
    const kind = kindOf(c)
    if (!kind || c.points.length === 0) continue
    if (c.target !== 'master' && !tracks.has(c.target)) continue
    if (c.target === 'master' && isSurroundAutomationProp(kind)) continue
    if ((o.modeOf?.(c.target) ?? 'read') === 'off' || o.overridden?.has(c.id)) continue
    if (isPluginAutomationProp(c.prop) && !pluginLaneState(s, c, o.installed).applied) continue
    if (c.anchor === 'musical' && !o.tempo) continue
    if (isInsertKind(kind)) {
      const st = insertLaneState(s, c)
      if (!st.applied) continue
      const raw = compileCurve(c, o.tempo)
      const pts = raw && mapInsertLane(raw, st)
      if (!pts) continue
      lanes.push({ track: c.target, kind, pos: st.pos, ...(kind === 'insertParam' ? { param: st.index } : {}), pts })
      continue
    }
    const pts = compileCurve(c, o.tempo)
    if (!pts) continue
    lanes.push({ track: c.target, kind, ...(c.param ? { slot: c.param.slot } : {}), ...(kind === 'pluginParam' ? { param: c.param?.id } : {}), pts })
  }
  return { gen: o.gen, lanes }
}

/**
 * Normalised breakpoints -> engine values. A linear mapping (dry/wet, linear parameters) keeps the breakpoints as they are; a
 * log mapping is re-sampled every SNAPSHOT_TESS_SAMPLES on linear segments so the engine's linear interpolation follows the
 * curve; a choice parameter holds each value (no gliding between steps), re-sampled the same way.
 */
function mapInsertLane(pts: number[], st: InsertLaneState): number[] | null {
  const spec = st.spec
  const steps = !!spec?.steps
  const curved = !!spec && (steps || paramLogScaled(spec))
  if (!curved) {
    const out = pts.slice()
    for (let i = 1; i < out.length; i += 3) out[i] = insertLaneValue(st, out[i])
    return out
  }
  const out: number[] = []
  const n = pts.length / 3
  for (let i = 0; i < n; i++) {
    const s0 = pts[i * 3]
    const v0 = pts[i * 3 + 1]
    const h0 = pts[i * 3 + 2]
    out.push(s0, insertLaneValue(st, v0), steps ? 1 : h0)
    if (i === n - 1 || h0 === 1) continue
    const s1 = pts[(i + 1) * 3]
    const v1 = pts[(i + 1) * 3 + 1]
    for (let s = s0 + SNAPSHOT_TESS_SAMPLES; s < s1; s += SNAPSHOT_TESS_SAMPLES) out.push(s, insertLaneValue(st, v0 + (v1 - v0) * ((s - s0) / (s1 - s0))), steps ? 1 : 0)
  }
  return out.length / 3 > SNAPSHOT_CAPS.pointsPerLane ? null : out
}

/** One curve as engine breakpoints (sample, value, hold triples); null when over the per-lane cap. Musical curves need `tempo`. */
export function compileCurve(c: AutomationCurve, tempo?: TempoMap): number[] | null {
  const at = (i: number): number => Math.round(c.anchor === 'absolute' ? c.points[i].pos : tempo!.ticksToSamples(c.points[i].pos))
  const out: number[] = []
  const push = (sample: number, v: number, hold: 0 | 1): void => {
    const n = out.length
    if (n && sample <= out[n - 3]) {
      // two points rounded onto one sample: the later wins
      out[n - 2] = v
      out[n - 1] = hold
      return
    }
    out.push(sample, v, hold)
  }
  for (let i = 0; i < c.points.length; i++) {
    const p = c.points[i]
    const s0 = at(i)
    const k = p.e.k
    push(s0, p.v, k === 'hold' ? 1 : 0)
    if (i === c.points.length - 1 || k === 'linear' || k === 'hold') continue
    const s1 = at(i + 1)
    for (let s = s0 + SNAPSHOT_TESS_SAMPLES; s < s1; s += SNAPSHOT_TESS_SAMPLES) push(s, automationAtSample(c, s, p.v, tempo), 0)
  }
  return out.length / 3 > SNAPSHOT_CAPS.pointsPerLane ? null : out
}

/** Reference per-sample evaluation of one lane (what the audio thread computes). Before the first / after the last point the end values hold. */
export function snapshotValueAt(pts: readonly number[], sample: number): number {
  const n = pts.length / 3
  if (n === 0) return NaN
  if (sample <= pts[0]) return pts[1]
  if (sample >= pts[(n - 1) * 3]) return pts[(n - 1) * 3 + 1]
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (pts[mid * 3] <= sample) lo = mid
    else hi = mid
  }
  const s0 = pts[lo * 3]
  const v0 = pts[lo * 3 + 1]
  if (pts[lo * 3 + 2] === 1) return v0
  const s1 = pts[hi * 3]
  const v1 = pts[hi * 3 + 1]
  return v0 + (v1 - v0) * ((sample - s0) / (s1 - s0))
}

const isId = (x: unknown): boolean => typeof x === 'string' && x.length > 0 && x.length <= 64
const RANGE: Record<SnapshotKind, { min: number; max: number }> = {
  volume: automationRange('volume'),
  pan: automationRange('pan'),
  pluginMix: automationRange('pluginMix'),
  pluginParam: automationRange('pluginParam'),
  insertMix: automationRange('insertMix'),
  // per-parameter ranges are checked when the lane is compiled (normToParam); the wire only bounds the magnitude
  insertParam: { min: -INSERT_PARAM_WIRE_MAX, max: INSERT_PARAM_WIRE_MAX },
  surroundAzimuth: automationRange('surroundAzimuth'),
  surroundElevation: automationRange('surroundElevation'),
  surroundSpread: automationRange('surroundSpread'),
  surroundWidth: automationRange('surroundWidth'),
  surroundLfe: automationRange('surroundLfe')
}
/** Value range of a snapshot / wire lane kind. */
export const snapshotKindRange = (k: SnapshotKind): { min: number; max: number } => RANGE[k]

/** The lane's track, kind, slot, position and param fields (not its points). */
function laneHeaderProblem(lane: Record<string, unknown>): string | null {
  if (!isId(lane.track)) return 'lane track is invalid'
  if (!(SNAPSHOT_KINDS as readonly unknown[]).includes(lane.kind)) return 'lane kind is invalid'
  const kind = lane.kind as SnapshotKind
  const plugin = kind === 'pluginMix' || kind === 'pluginParam'
  if (plugin !== (lane.slot !== undefined) || (lane.slot !== undefined && !isId(lane.slot))) return 'lane slot is invalid'
  const insert = isInsertKind(kind)
  if (insert !== (lane.pos !== undefined) || (insert && (!Number.isInteger(lane.pos) || (lane.pos as number) < 0 || (lane.pos as number) >= MAX_INSERTS))) return 'lane position is invalid'
  if ((kind === 'pluginParam' || kind === 'insertParam') !== (lane.param !== undefined)) return 'lane param is invalid'
  const maxParam = kind === 'insertParam' ? MAX_INSERT_PARAMS - 1 : 0xffffffff
  if (lane.param !== undefined && (!Number.isSafeInteger(lane.param) || (lane.param as number) < 0 || (lane.param as number) > maxParam)) return 'lane param is invalid'
  return null
}

/** The (sample, value, hold) triples of one lane: increasing whole samples, values in the kind's range, hold flags 0 or 1. */
function lanePointsProblem(pts: unknown[], r: { min: number; max: number }): string | null {
  let prev = -1
  for (let i = 0; i < pts.length; i += 3) {
    const s = pts[i]
    const v = pts[i + 1]
    const h = pts[i + 2]
    if (!Number.isSafeInteger(s) || (s as number) < 0 || (s as number) <= prev) return 'point samples must be whole and increasing'
    if (typeof v !== 'number' || !Number.isFinite(v) || v < r.min || v > r.max) return 'point value is out of range'
    if (h !== 0 && h !== 1) return 'point hold flag is invalid'
    prev = s as number
  }
  return null
}

/** Protocol-side check (main, before sending; the service checks again). Returns the problem or null. */
export function snapshotProblem(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'snapshot is not an object'
  const x = raw as Record<string, unknown>
  if (!Number.isSafeInteger(x.gen) || (x.gen as number) < 0) return 'gen is invalid'
  if (!Array.isArray(x.lanes) || x.lanes.length > SNAPSHOT_CAPS.lanes) return 'lanes are missing or too many'
  let total = 0
  for (const l of x.lanes as unknown[]) {
    if (typeof l !== 'object' || l === null) return 'a lane is not an object'
    const lane = l as Record<string, unknown>
    const header = laneHeaderProblem(lane)
    if (header) return header
    const pts = lane.pts
    if (!Array.isArray(pts) || pts.length === 0 || pts.length % 3 !== 0 || pts.length / 3 > SNAPSHOT_CAPS.pointsPerLane) return 'lane points are invalid'
    total += pts.length / 3
    if (total > SNAPSHOT_CAPS.totalPoints) return 'too many points'
    const bad = lanePointsProblem(pts, RANGE[lane.kind as SnapshotKind])
    if (bad) return bad
  }
  return null
}
