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
 * Written only through the `setVisualModulation` command. Pure functions, no IO.
 */
import type { MusicCommand, MusicSection } from './model'
import { modulationEnd, modResponse, prepareModulator, readModulators, MOD_LANE_POINTS, type ModSource } from './modulation'
import { TempoMap, videoFrameToMusicSample, type Fps, type SyncModel } from './timebase'
import { VISUAL_PROPS, visualBindingKey, visualModulationProblem, type VisualModBinding, type VisualProp } from './visualModulationModel'

export {
  VISUAL_MOD_CAPS, VISUAL_OUTPUT_LAYER, VISUAL_PROP_IDS, VISUAL_PROPS, visualBindingKey, visualModulationProblem,
  type VisualModBinding, type VisualProp
} from './visualModulationModel'

export const VISUAL_MOD_NOTICE = {
  modulatorGone: 'The modulator this binding uses was removed. The binding is kept but not played.',
  followerVisual: 'An audio follower cannot move picture settings yet. Use an LFO, step, envelope or MIDI modulator.',
  noSong: 'The song is empty, so there is no music to follow. Add music to the song.'
} as const

/** The section's visual bindings, validated (unreadable list: none; the stored data is never rewritten here). */
export function readVisualModulation(s: MusicSection): VisualModBinding[] {
  const raw = (s as Record<string, unknown>).visualModulation
  if (raw === undefined || visualModulationProblem(raw) !== null) return []
  return raw as VisualModBinding[]
}

/** The `setVisualModulation` command (one undo step). An unreadable stored list is replaced only by an explicit edit. */
export const setVisualModulation = (bindings: VisualModBinding[], label: string): MusicCommand => ({ op: 'setVisualModulation', bindings, label })

/** Add or replace (same modulator + layer + setting) one binding. */
export function putVisualBinding(s: MusicSection, b: VisualModBinding): MusicCommand {
  const key = visualBindingKey(b)
  const list = readVisualModulation(s)
  const at = list.findIndex((x) => visualBindingKey(x) === key)
  if (at < 0) return setVisualModulation([...list, b], 'Modulate picture')
  return setVisualModulation(list.map((x, i) => (i === at ? b : x)), 'Change picture modulation')
}

/** Remove the binding with `key` (`visualBindingKey`). */
export function removeVisualBinding(s: MusicSection, key: string): MusicCommand {
  return setVisualModulation(readVisualModulation(s).filter((x) => visualBindingKey(x) !== key), 'Remove picture modulation')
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
