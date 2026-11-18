/**
 * Music-driven visual modulation (R14): the EP-2 modulators of the music section (LFO, step sequence, envelope, MIDI
 * source; `modulation.ts`) drive picture parameters of a video layer, read on the Combined transport clock.
 *
 * Stored as the optional `visualModulation` list on the music section (additive; an unreadable list is kept in the file and
 * plays nothing). A binding names a modulator, a picture target and the same depth / curve / min / max / base rules an
 * audio assignment uses, so one modulator can move a filter and a layer's opacity together.
 *
 * Clock: a video frame is turned into the master sample through the AV transport contract (`videoFrameToMusicSample`,
 * SyncModel offset), so a frame shows the modulator value of the audio heard with it. The sample is clamped to the same
 * range the audio path bakes (`modulationEnd`): past the end of the song the last value holds, like the audio lanes.
 * Preview and export must both call `prepareVisualModulation` and read values per frame: they then agree exactly, since
 * every source is a pure function of project data and the frame number (no wall clock, no audio signal).
 *
 * Combine rule (same as audio, in the target's normalised 0..1 range):
 *   value = clamp(lo, hi, base + sum over bindings of depth * response(out(sample)))
 *   base: the binding's `base`, else the property's neutral value (opacity 1, scale 1, position 0, ...).
 * Audio followers need the live signal and are not available for pictures yet (notice `followerVisual`).
 * Pure functions, no IO. Not wired into preview or export yet (ships dark).
 */
import type { MusicSection } from './model'
import { isObj } from './check'
import { modulationEnd, modResponse, prepareModulator, readModulators, MOD_LANE_POINTS, type ModSource } from './modulation'
import { MOD_CURVES, type ModCurve } from './modulationModel'
import { TempoMap, videoFrameToMusicSample, type Fps, type SyncModel } from './timebase'

/**
 * Picture parameters a modulator may drive, with their units and range. `neutral` is the value with no modulation.
 * Position is a fraction of the frame size (0 = centred, 1 = moved one full width/height right/down).
 */
export const VISUAL_PROPS = {
  opacity: { min: 0, max: 1, neutral: 1, unit: 'fraction' },
  scale: { min: 0.1, max: 4, neutral: 1, unit: 'factor' },
  positionX: { min: -1, max: 1, neutral: 0, unit: 'frame widths' },
  positionY: { min: -1, max: 1, neutral: 0, unit: 'frame heights' },
  rotation: { min: -180, max: 180, neutral: 0, unit: 'degrees' },
  brightness: { min: -1, max: 1, neutral: 0, unit: 'offset' },
  contrast: { min: 0, max: 2, neutral: 1, unit: 'factor' },
  saturation: { min: 0, max: 2, neutral: 1, unit: 'factor' },
  blur: { min: 0, max: 50, neutral: 0, unit: 'pixels' }
} as const
export type VisualProp = keyof typeof VISUAL_PROPS
export const VISUAL_PROP_IDS = Object.keys(VISUAL_PROPS) as VisualProp[]

export const VISUAL_MOD_CAPS = { bindings: 64 } as const
/** Layer id of the whole output picture (all layers together). */
export const VISUAL_OUTPUT_LAYER = 'output'

export const VISUAL_MOD_NOTICE = {
  modulatorGone: 'The modulator this binding uses was removed. The binding is kept but not played.',
  followerVisual: 'An audio follower cannot move picture settings yet. Use an LFO, step, envelope or MIDI modulator.',
  noSong: 'The song is empty, so there is no music to follow. Add music to the song.'
} as const

export interface VisualModBinding {
  /** Id of a modulator in the music section's `modulators`. */
  modulator: string
  /** Video layer id, or `output` for the whole picture. */
  layer: string
  prop: VisualProp
  /** -1..1: fraction of the property's range moved at full modulator output. */
  depth: number
  curve?: ModCurve
  /** 0..1 normalised range the result is held inside. Default 0..1. */
  min?: number
  max?: number
  /** 0..1 normalised centre. Default: the property's neutral value. */
  base?: number
  [unknown: string]: unknown
}

const LAYER_ID = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/
const unit = (v: unknown): boolean => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1)
export const visualBindingKey = (b: Pick<VisualModBinding, 'modulator' | 'layer' | 'prop'>): string => `${b.modulator}\u0000${b.layer}\u0000${b.prop}`

/** Why `raw` is not a valid binding list (null = valid). The modulator and layer need not exist (kept, skipped when played). */
export function visualModulationProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'visual modulation must be a list'
  if (raw.length > VISUAL_MOD_CAPS.bindings) return `at most ${VISUAL_MOD_CAPS.bindings} visual bindings`
  const seen = new Set<string>()
  for (const [i, b] of (raw as unknown[]).entries()) {
    const where = `visual binding ${i + 1}`
    if (!isObj(b)) return `${where}: not an object`
    if (typeof b.modulator !== 'string' || !LAYER_ID.test(b.modulator)) return `${where}: the modulator id is invalid`
    if (typeof b.layer !== 'string' || !LAYER_ID.test(b.layer) || b.layer.includes('..')) return `${where}: the layer id is invalid`
    if (typeof b.prop !== 'string' || !Object.prototype.hasOwnProperty.call(VISUAL_PROPS, b.prop)) return `${where}: the picture setting is not modulatable`
    if (typeof b.depth !== 'number' || !Number.isFinite(b.depth) || b.depth < -1 || b.depth > 1) return `${where}: depth must be -1..1`
    if (b.curve !== undefined && !(MOD_CURVES as readonly unknown[]).includes(b.curve)) return `${where}: curve is invalid`
    if (!unit(b.min) || !unit(b.max) || !unit(b.base)) return `${where}: min, max and base must be 0..1`
    if (((b.min as number | undefined) ?? 0) > ((b.max as number | undefined) ?? 1)) return `${where}: min is above max`
    const key = visualBindingKey(b as VisualModBinding)
    if (seen.has(key)) return `${where}: this modulator already drives that setting`
    seen.add(key)
  }
  return null
}

/** The section's visual bindings, validated (unreadable list: none; the stored data is never rewritten here). */
export function readVisualModulation(s: MusicSection): VisualModBinding[] {
  const raw = (s as Record<string, unknown>).visualModulation
  if (raw === undefined || visualModulationProblem(raw) !== null) return []
  return raw as VisualModBinding[]
}

/** Normalised 0..1 <-> property units (linear over the property's range). */
export function visualFromNorm(prop: VisualProp, n: number): number {
  const r = VISUAL_PROPS[prop]
  return r.min + (r.max - r.min) * n
}
export function visualToNorm(prop: VisualProp, v: number): number {
  const r = VISUAL_PROPS[prop]
  return (v - r.min) / (r.max - r.min)
}

/** Property values of one layer at one frame (only modulated properties are present). */
export type VisualValues = Partial<Record<VisualProp, number>>

export interface VisualModReport {
  /** `visualBindingKey` -> why that binding does not play (absent: plays). */
  bindings: Record<string, string>
}

export interface PreparedVisualModulation {
  /** True when at least one binding plays. */
  active: boolean
  /** Layer id -> modulated values at a video frame (frame >= 0, integer). Layers without playing bindings are absent. */
  at(frame: number): Map<string, VisualValues>
  report: VisualModReport
}

export interface Group { layer: string; prop: VisualProp; drivers: Array<{ b: VisualModBinding; src: ModSource }> }

/**
 * Prepare the section's visual bindings once (sources are built here), then read values per frame with `at`.
 * `fps` and `sync` are the video timeline's; the tempo map and sample rate are the music section's.
 */
export function prepareVisualModulation(s: MusicSection, fps: Fps, sync: SyncModel): PreparedVisualModulation {
  const report: VisualModReport = { bindings: {} }
  const bindings = readVisualModulation(s)
  const none: PreparedVisualModulation = { active: false, at: () => new Map(), report }
  if (bindings.length === 0) return none
  let tempo: TempoMap | undefined
  try { tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate) } catch { tempo = undefined }
  const end = modulationEnd(s, tempo)
  if (end <= 0) {
    for (const b of bindings) report.bindings[visualBindingKey(b)] = VISUAL_MOD_NOTICE.noSong
    return none
  }
  const mods = new Map(readModulators(s).map((m) => [m.id, m]))
  const sources = new Map<string, ModSource | string>()
  const groups = new Map<string, Group>()
  for (const b of bindings) {
    const key = visualBindingKey(b)
    const m = mods.get(b.modulator)
    if (!m) { report.bindings[key] = VISUAL_MOD_NOTICE.modulatorGone; continue }
    if (m.kind === 'follower') { report.bindings[key] = VISUAL_MOD_NOTICE.followerVisual; continue }
    let src = sources.get(m.id)
    if (src === undefined) {
      src = prepareModulator(m, { sr: s.sampleRate, tempo, end, section: s }, MOD_LANE_POINTS)
      sources.set(m.id, src)
    }
    if (typeof src === 'string') { report.bindings[key] = src; continue }
    const gk = `${b.layer}\u0000${b.prop}`
    let g = groups.get(gk)
    if (!g) { g = { layer: b.layer, prop: b.prop, drivers: [] }; groups.set(gk, g) }
    g.drivers.push({ b, src })
  }
  if (groups.size === 0) return none
  const list = [...groups.values()]
  return {
    active: true,
    report,
    at(frame: number): Map<string, VisualValues> {
      const f = Math.max(0, Math.floor(frame))
      const sample = Math.min(end, Math.max(0, videoFrameToMusicSample(f, sync, s.sampleRate, fps)))
      const out = new Map<string, VisualValues>()
      for (const g of list) out.set(g.layer, { ...out.get(g.layer), [g.prop]: groupValue(g, sample) })
      return out
    }
  }
}

/** One property's value (property units) at a master sample: the audio combine rule over its drivers. Exported for tests. */
export function groupValue(g: Group, sample: number): number {
  const first = g.drivers[0].b
  const centre = first.base ?? visualToNorm(g.prop, VISUAL_PROPS[g.prop].neutral)
  let sum = 0
  let lo = 0
  let hi = 1
  for (const d of g.drivers) {
    // A NaN driver value (bad source output, depth or bounds) adds nothing instead of poisoning the sum (REVIEW-1.6.15 L9).
    const v = d.b.depth * modResponse(d.b.curve, d.src.out(sample))
    if (Number.isFinite(v)) sum += v
    if (Number.isFinite(d.b.min ?? 0)) lo = Math.max(lo, d.b.min ?? 0)
    if (Number.isFinite(d.b.max ?? 1)) hi = Math.min(hi, d.b.max ?? 1)
  }
  if (hi < lo) hi = lo
  const at = (Number.isFinite(centre) ? centre : visualToNorm(g.prop, VISUAL_PROPS[g.prop].neutral)) + sum
  return visualFromNorm(g.prop, Math.min(hi, Math.max(lo, at)))
}
