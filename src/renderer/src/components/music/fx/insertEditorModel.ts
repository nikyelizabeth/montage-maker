/**
 * Pure logic of the built-in effect editors (no React, no IO): display names and value text, how a parameter is edited
 * (choice list or knob on the 0..1 lane scale, so Hz and ms knobs move logarithmically like their automation lanes), the A/B
 * compare state, the preset list of one type and the command that creates a parameter's automation lane.
 */
import {
  DEFAULT_MIX, FACTORY_PRESETS, INSERT_PARAMS, changeInsert, defaultParams, fullParams, normToParam, paramAutomatable, paramToNorm,
  type InsertPreset, type InsertType, type MusicInsert, type ParamSpec, type UserInsertPreset
} from '../../../../../shared/audioInserts'
import { withoutKey } from '../../../../../shared/music/keyRouting'
import { automationRange, type AutomationCurve } from '../../../../../shared/music/automation'
import type { AutomationCommand } from '../../../../../shared/music/automationOps'
import { posAtSample } from '../../../../../shared/music/automationLane'
import { newLaneAnchor } from '../../../../../shared/music/automationControl'
import type { MusicSection } from '../../../../../shared/music/model'
import type { TempoMap } from '../../../../../shared/music/timebase'

export const INSERT_NAMES: Record<InsertType, string> = {
  eq: 'EQ', highpass: 'High pass', lowpass: 'Low pass', compressor: 'Compressor', limiter: 'Limiter', gate: 'Gate', delay: 'Delay', reverb: 'Reverb',
  parametricEq: 'Parametric EQ', chorus: 'Chorus', flanger: 'Flanger', saturation: 'Saturation', utility: 'Utility', convReverb: 'Convolution reverb', deEsser: 'De-esser', multiband: 'Multiband compressor', hardware: 'Hardware insert', amp: 'Amp', cabinet: 'Cabinet',
  phaser: 'Phaser', autoFilter: 'Auto-filter', transient: 'Transient shaper', imager: 'Stereo imager', crusher: 'Bitcrusher'
}

/** Knob resolution on the 0..1 scale: 200 arrow steps end to end (Shift = a tenth, Page = ten). */
export const KNOB_STEP = 0.005

/** Choices (filter shape, sync, oversampling) are lists; everything else is a knob. */
export const isChoice = (s: ParamSpec): boolean => !!s.steps && s.steps.length > 0

/**
 * How a choice is shown: an on/off pair ("Off"/"On", sync "Off"/"Tempo") is a switch, up to four named options a segmented
 * control (modes, peak/RMS, oversampling), longer lists (EQ shapes and slopes, note values, look-ahead) a list.
 */
export function choiceKind(s: ParamSpec): 'switch' | 'segmented' | 'list' {
  const steps = s.steps ?? []
  const labels = s.stepLabels ?? []
  if (steps.length === 2 && steps[0] === 0 && steps[1] === 1 && labels[0] === 'Off') return 'switch'
  return steps.length <= 4 ? 'segmented' : 'list'
}

/** Pseudo unit of the dry/wet control (0..1 shown as percent wet). */
export const MIX_UNIT = 'mix'
export const formatMix = (v: number): string => `${Math.round(v * 100)} % wet`

const trim = (v: number, digits: number): string => String(Number(v.toFixed(digits)))

/** Value text in the parameter's unit, e.g. "1.25 kHz", "-6.0 dB", "12 ms", "3:1", "45 %". */
export function formatParam(s: ParamSpec, v: number): string {
  if (isChoice(s)) {
    const i = s.steps!.indexOf(v)
    return i >= 0 && s.stepLabels?.[i] ? s.stepLabels[i] : trim(v, 2)
  }
  switch (s.unit) {
    case 'Hz':
      return v >= 1000 ? `${trim(v / 1000, v >= 10000 ? 1 : 2)} kHz` : `${trim(v, v < 100 ? 1 : 0)} Hz`
    case 'dB':
    case 'dBFS':
      return `${v.toFixed(1)} ${s.unit}`
    case 'ms':
      return `${trim(v, v < 10 ? 2 : v < 100 ? 1 : 0)} ms`
    case 's':
      return `${trim(v, 2)} s`
    case ':1':
      return `${trim(v, 1)}:1`
    case '%':
      return `${trim(v, 0)} %`
    case MIX_UNIT:
      return formatMix(v)
    case '':
      return trim(v, 2)
    default:
      return `${trim(v, 2)} ${s.unit}`
  }
}

/** Settings the editor compares and presets carry: dry/wet and every parameter of the type (full list). */
export interface InsertSettings { mix: number; params: number[] }

export const settingsOf = (ins: MusicInsert): InsertSettings => ({ mix: ins.mix, params: fullParams(ins.type, ins.params) })
export const defaultSettings = (type: InsertType): InsertSettings => ({ mix: DEFAULT_MIX[type], params: defaultParams(type) })

/** The `changeInsert` change that turns an insert into `to` (only what differs, by parameter index). */
export function changeTo(ins: MusicInsert, to: InsertSettings): { mix?: number; params?: Record<number, number> } {
  const cur = fullParams(ins.type, ins.params)
  const params: Record<number, number> = {}
  to.params.forEach((v, i) => {
    if (i < cur.length && cur[i] !== v) params[i] = v
  })
  return { ...(to.mix !== ins.mix ? { mix: to.mix } : {}), ...(Object.keys(params).length ? { params } : {}) }
}

/**
 * A/B compare of one open editor (view state, never saved): `side` is the slot being edited, `other` the stored settings of
 * the other slot (null until first used: B then starts as a copy of A, so switching is silent until something changes).
 */
export interface AbState { side: 'A' | 'B'; other: InsertSettings | null }
export const AB_START: AbState = { side: 'A', other: null }

/** Switching sides: the current settings are kept for the side we leave, the other side's settings become current. */
export function abSwitch(ab: AbState, current: InsertSettings): { ab: AbState; apply: InsertSettings } {
  const apply = ab.other ?? current
  return { ab: { side: ab.side === 'A' ? 'B' : 'A', other: current }, apply }
}

/** Factory presets and the user's presets for one effect type. */
export function presetsOfType(type: InsertType, user: readonly UserInsertPreset[] = []): { factory: InsertPreset[]; user: UserInsertPreset[] } {
  return { factory: FACTORY_PRESETS.filter((p) => p.type === type), user: user.filter((p) => p.type === type) }
}

/** A preset as editor settings (a short version-1 parameter list gets the defaults for the rest). */
export const presetSettings = (p: Pick<InsertPreset, 'type' | 'mix' | 'params'>): InsertSettings => ({ mix: p.mix, params: fullParams(p.type, p.params) })

/** Knob position 0..1 for a parameter value (the automation lane scale) and back. */
export const knobOf = (s: ParamSpec, v: number): number => paramToNorm(s, v)
export const valueOfKnob = (s: ParamSpec, n: number): number => normToParam(s, n)

// ---- sidechain key source ----------------------------------------------------------------------------------------------

/** Undo label of every Key source pick (a track or None). */
export const KEY_SOURCE_LABEL = 'Set key source'

/**
 * The chain after picking a Key source on insert `insertId` (one setInserts, one undo step): a track sets `keyFrom` AND switches
 * Key input to External, so the pick is heard at once; null removes `keyFrom` and leaves Key input as it is (External with
 * nothing connected keys from the insert's own input).
 */
export function keyedChain(chain: readonly MusicInsert[], insertId: string, from: string | null): ReturnType<typeof changeInsert> {
  const ins = chain.find((x) => x.id === insertId)
  if (!ins) return changeInsert(chain, insertId, {})
  const k = INSERT_PARAMS[ins.type].findIndex((p) => p.key === 'keySource')
  if (k < 0) return { ok: false, reason: 'only the compressor and the gate take a key input' }
  const r = changeInsert(chain, insertId, from === null ? {} : { params: { [k]: 1 } })
  if (!r.ok) return r
  return { ok: true, chain: r.chain.map((x) => (x.id !== insertId ? x : from === null ? withoutKey(x) : { ...x, keyFrom: from })) }
}

// ---- automation lanes ---------------------------------------------------------------------------------------------------

/** Chains address the master as "@master" (setInserts), automation lanes as "master". */
export const laneTarget = (chainTarget: string): string => (chainTarget === '@master' ? 'master' : chainTarget)

/** Lane of one built-in parameter (`key`) or of the dry/wet (`key` null) of insert `insId` on `target`. */
export function findInsertLane(s: MusicSection, target: string, insId: string, key: string | null): AutomationCurve | null {
  return (s.automation ?? []).find((c) => c.target === target && c.param?.slot === insId && (key === null ? c.prop === 'insertMix' : c.prop === 'insertParam' && c.param?.key === key)) ?? null
}

/** Whether "Show automation lane" is offered for a parameter (null = dry/wet, always automatable). */
export const laneOffered = (type: InsertType, key: string | null): boolean => {
  if (key === null) return true
  const spec = INSERT_PARAMS[type].find((p) => p.key === key)
  return !!spec && paramAutomatable(spec)
}

/**
 * Creates the lane of a built-in parameter (or dry/wet) with one point holding the current value at `sample` (one undo step).
 * Null when the lane already exists, the parameter is not automatable or the position cannot be placed.
 */
export function insertLaneCommand(s: MusicSection, target: string, ins: MusicInsert, key: string | null, curveId: string, sample: number, tempo?: TempoMap): AutomationCommand | null {
  if (!laneOffered(ins.type, key) || findInsertLane(s, target, ins.id, key)) return null
  const anchor = newLaneAnchor(tempo)
  const pos = posAtSample({ anchor } as AutomationCurve, Math.max(0, Math.round(sample)), tempo)
  if (pos === null) return null
  const prop = key === null ? 'insertMix' : 'insertParam'
  let v = ins.mix
  if (key !== null) {
    const i = INSERT_PARAMS[ins.type].findIndex((p) => p.key === key)
    v = paramToNorm(INSERT_PARAMS[ins.type][i], fullParams(ins.type, ins.params)[i])
  }
  const { min, max } = automationRange(prop)
  return {
    op: 'automationAddPoint', curveId, pos, v: Math.min(max, Math.max(min, v)), e: { k: 'linear' },
    create: { target, prop, anchor, param: key === null ? { slot: ins.id } : { slot: ins.id, key } }
  }
}
