/**
 * Automation controls (DAW-E7d). The user-facing glue between the strip mode, live gestures and the lanes. Pure: no UI, no IO.
 *
 *  - `nextAutomationMode` / `AUTOMATION_MODE_LABEL`: the per-strip mode button and the `music.automationMode` command.
 *  - `findLane` / `newLaneCommand`: one lane per (strip, property, plugin slot, parameter); "Automate dry/wet" and
 *    "Automate <parameter>" create it with one `automationAddPoint` + `create` (one undo step).
 *  - `engineSection`: what the audio engine is given. Lanes of strips in `off` mode are left out; a lane overridden by a
 *    live gesture is left out and the live value becomes the static value meanwhile. The project itself is never changed.
 */
import { automationRange, type AutomationAnchor, type AutomationCurve, type AutomationParamRef, type AutomationProp } from './automation'
import { AUTOMATION_MODES, type AutomationMode } from './automationModes'
import type { AutomationCommand } from './automationOps'
import { posAtSample } from './automationLane'
import { MAX_GAIN_DB, MIN_GAIN_DB, type MusicSection } from './model'
import type { TempoMap } from './timebase'

export const AUTOMATION_MODE_LABEL: Record<AutomationMode, string> = {
  off: 'Off', read: 'Read', write: 'Write', touch: 'Touch', latch: 'Latch', trim: 'Trim'
}
export const AUTOMATION_MODE_HINT: Record<AutomationMode, string> = {
  off: 'Automation is ignored; the strip keeps its own settings',
  read: 'Plays the automation lanes',
  write: 'While playing, moving a control writes over the lane',
  touch: 'While playing, writes while you hold a control, then returns to the lane',
  latch: 'While playing, writes from the first touch until you stop',
  trim: 'Moving a control offsets the lane; nothing is written'
}

/** Modes that turn a control gesture into recorded points while the transport runs. */
export const recordsGestures = (m: AutomationMode): boolean => m === 'write' || m === 'touch' || m === 'latch'

/** Ctrl K cycles: read -> touch -> latch -> write -> trim -> off -> read. */
const CYCLE: readonly AutomationMode[] = ['read', 'touch', 'latch', 'write', 'trim', 'off']
export function nextAutomationMode(m: AutomationMode): AutomationMode {
  const i = CYCLE.indexOf(m)
  return CYCLE[(i + 1) % CYCLE.length] ?? 'read'
}
export { AUTOMATION_MODES }

/** One automatable control of a strip. `target` = `master` or a music track id. */
export interface LaneRef { target: string; prop: AutomationProp; param?: AutomationParamRef }

export const laneKey = (r: LaneRef): string => `${r.target}|${r.prop}|${r.param?.slot ?? ''}|${r.param?.id ?? ''}`

const sameParam = (a?: AutomationParamRef, b?: AutomationParamRef): boolean => (a?.slot ?? '') === (b?.slot ?? '') && (a?.id ?? -1) === (b?.id ?? -1)

/** The lane of a control (the first match; one per control is what the UI creates). */
export function findLane(s: MusicSection, r: LaneRef): AutomationCurve | null {
  return (s.automation ?? []).find((c) => c.target === r.target && c.prop === r.prop && sameParam(c.param, r.param)) ?? null
}

/** The anchor new lanes use: musical when the section has a usable tempo map, else absolute samples. */
export const newLaneAnchor = (tempo?: TempoMap): AutomationAnchor => (tempo ? 'musical' : 'absolute')

/** Creates the lane of `r` with one point holding `v` at `sample`. Null when the lane exists or the position cannot be placed. */
export function newLaneCommand(s: MusicSection, r: LaneRef, curveId: string, v: number, sample: number, tempo?: TempoMap): AutomationCommand | null {
  if (findLane(s, r)) return null
  const anchor = newLaneAnchor(tempo)
  const pos = posAtSample({ anchor } as AutomationCurve, Math.max(0, Math.round(sample)), tempo)
  if (pos === null) return null
  const { min, max } = automationRange(r.prop)
  return {
    op: 'automationAddPoint', curveId, pos, v: Math.min(max, Math.max(min, v)), e: { k: 'linear' },
    create: { target: r.target, prop: r.prop, anchor, ...(r.param ? { param: { ...r.param } } : {}) }
  }
}

/** A plugin parameter as the slot menu lists it. */
export interface PluginParamInfo { id: number; name: string }

/** The "Automate ..." entries of a plugin slot: dry/wet (level for an instrument), then one per listed parameter. */
export function automateSlotEntries(target: string, slotId: string, instrument: boolean, params: readonly PluginParamInfo[] = []): { id: string; label: string; lane: LaneRef }[] {
  return [
    { id: 'automateMix', label: instrument ? 'Automate level' : 'Automate dry/wet', lane: { target, prop: 'pluginMix', param: { slot: slotId } } },
    ...params.map((p) => ({ id: `automateParam:${p.id}`, label: `Automate ${p.name.trim() || `parameter ${p.id}`}`, lane: { target, prop: 'pluginParam' as const, param: { slot: slotId, id: p.id } } }))
  ]
}

/** The static value of a control now (used as the first point of a new lane). */
export function staticValue(s: MusicSection, r: LaneRef): number {
  if (r.prop === 'volume') return 0 // a volume lane is a dB offset on the fader
  if (r.prop === 'pan') return r.target === 'master' ? 0 : (s.tracks.find((t) => t.id === r.target)?.pan ?? 0)
  if (r.prop === 'pluginMix') {
    const slot = slotsOf(s, r.target).find((x) => x?.id === r.param?.slot)
    return typeof slot?.mix === 'number' && Number.isFinite(slot.mix) ? Math.min(1, Math.max(0, slot.mix)) : 1
  }
  return 0.5
}

type RawSlot = { id?: unknown; mix?: unknown } | null
function slotsOf(s: MusicSection, target: string): RawSlot[] {
  const raw = target === 'master' ? (s.master as Record<string, unknown>).pluginSlots : (s.tracks.find((t) => t.id === target) as Record<string, unknown> | undefined)?.pluginSlots
  return Array.isArray(raw) ? (raw as RawSlot[]) : []
}

export interface EngineView {
  modeOf: (target: string) => AutomationMode
  /** Curve id -> live value of a gesture that overrides that lane now. */
  live?: ReadonlyMap<string, number>
}

/**
 * The section the audio engine plays (live playback and Mix as WAV): `off` strips lose their lanes, an overridden lane is
 * replaced by its live value as the static setting. Returns the same object when nothing changes.
 */
export function engineSection(s: MusicSection, v: EngineView): MusicSection {
  const curves = s.automation ?? []
  if (curves.length === 0) return s
  const live = v.live ?? new Map<string, number>()
  const keep = curves.filter((c) => v.modeOf(c.target) !== 'off' && !live.has(c.id))
  if (keep.length === curves.length) return s
  let tracks = s.tracks
  let master = s.master
  for (const c of curves) {
    const val = live.get(c.id)
    if (val === undefined || v.modeOf(c.target) === 'off' || !Number.isFinite(val)) continue
    const { min, max } = automationRange(c.prop)
    const x = Math.min(max, Math.max(min, val))
    if (c.prop === 'volume') {
      const g = (db: number): number => Math.min(MAX_GAIN_DB, Math.max(MIN_GAIN_DB, db + x))
      if (c.target === 'master') master = { ...master, gainDb: g(master.gainDb) }
      else tracks = tracks.map((t) => (t.id === c.target ? { ...t, gainDb: g(t.gainDb) } : t))
    } else if (c.prop === 'pan' && c.target !== 'master') tracks = tracks.map((t) => (t.id === c.target ? { ...t, pan: x } : t))
    else if (c.prop === 'pluginMix') {
      const patch = (raw: unknown): unknown => (Array.isArray(raw) ? raw.map((x0: RawSlot) => (x0 && x0.id === c.param?.slot ? { ...x0, mix: x } : x0)) : raw)
      if (c.target === 'master') master = { ...master, pluginSlots: patch((master as Record<string, unknown>).pluginSlots) } as typeof master
      else tracks = tracks.map((t) => (t.id === c.target ? ({ ...t, pluginSlots: patch((t as Record<string, unknown>).pluginSlots) } as typeof t) : t))
    }
  }
  return { ...s, tracks, master, automation: keep }
}
