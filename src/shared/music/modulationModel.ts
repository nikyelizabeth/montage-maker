/**
 * Stored shape and validation of modulators (EP-2; evaluation and commands in `modulation.ts`). Kept free of `model.ts`
 * imports because `model.ts` runs `modulationListProblem` for the `setModulation` command.
 *
 * A modulator produces a value over time (`out`, 0..1 unipolar or -1..1 bipolar) and drives one or more parameters through
 * assignments. Units: every time field says its unit in its name (`Hz`, `Beats` = quarter notes, `Sec` = seconds).
 * Assignment depth, base, min and max are in the TARGET's normalised range 0..1 (the same 0..1 the automation lanes of
 * that parameter use; volume and pan are normalised over their lane ranges, -60..24 dB and -1..1).
 */
import { isObj, isMusicId } from './check'

export const MOD_KINDS = ['lfo', 'envelope', 'step', 'midi', 'follower'] as const
export type ModKind = (typeof MOD_KINDS)[number]
export const LFO_SHAPES = ['sine', 'triangle', 'square', 'sawUp', 'sawDown'] as const
export type LfoShape = (typeof LFO_SHAPES)[number]
export const MOD_CURVES = ['linear', 'exp', 'log'] as const
export type ModCurve = (typeof MOD_CURVES)[number]
/** Parameters a modulator may drive (the engine lane kinds; the `param` field addresses effect slots as automation does). */
export const MOD_TARGET_PROPS = ['volume', 'pan', 'pluginParam', 'pluginMix', 'insertParam', 'insertMix'] as const
export type ModTargetProp = (typeof MOD_TARGET_PROPS)[number]
export const MIDI_SIGNALS = ['velocity', 'cc', 'pitchBend', 'channelPressure', 'polyPressure'] as const
export type MidiSignal = (typeof MIDI_SIGNALS)[number]

export const MOD_CAPS = { modulators: 32, assignments: 16, steps: 64, nameLength: 64 } as const
export const MOD_LIMITS = {
  /** LFO rate in Hz. */
  hz: { min: 0.01, max: 40 },
  /** LFO cycle / step length / envelope retrigger, in beats (quarter notes). */
  beats: { min: 1 / 64, max: 64 },
  /** Envelope and follower times, seconds. */
  sec: { min: 0, max: 30 }
} as const

export interface ModAssignment {
  /** `master` or a music track id. */
  track: string
  prop: ModTargetProp
  /** Effect lanes only, like `AutomationCurve.param`: slot id, plugin parameter id or built-in parameter key. */
  param?: { slot: string; id?: number; key?: string }
  /** -1..1: how far the modulator moves the parameter (fraction of its normalised range at full output). */
  depth: number
  /** Response to the modulator output (sign kept): linear, exp (x^2), log (sqrt x). Default linear. */
  curve?: ModCurve
  /** 0..1 range the result is held inside. Default 0..1. */
  min?: number
  max?: number
  /** 0..1 centre used when the parameter has no automation lane and its own value is not in the project (plugin parameters). */
  base?: number
  [unknown: string]: unknown
}

export interface Modulator {
  id: string
  name: string
  kind: ModKind
  /** Default true. A switched-off modulator leaves its targets as automation alone sets them. */
  enabled?: boolean
  /** true: output -1..1 around the centre; false: 0..1 upwards from the centre. */
  bipolar: boolean
  // lfo
  shape?: LfoShape
  rateHz?: number
  rateBeats?: number
  /** 0..1 start phase of the cycle. */
  phase?: number
  // step
  steps?: number[]
  stepBeats?: number
  // envelope (and follower attack/release)
  attackSec?: number
  decaySec?: number
  sustain?: number
  releaseSec?: number
  /** Envelope trigger: note-ons of a MIDI track (`track`) or every `everyBeats`. */
  trigger?: { track?: string; everyBeats?: number }
  /** midi + follower: the source track; midi also the signal (`number` = cc / poly-pressure note, `channel` default any). */
  source?: { track: string; signal?: MidiSignal; number?: number; channel?: number }
  targets: ModAssignment[]
  [unknown: string]: unknown
}

const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const opt = (v: unknown, lo: number, hi: number): boolean => v === undefined || num(v, lo, hi)
const whole = (v: unknown, lo: number, hi: number): boolean => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi

function assignmentProblem(a: unknown, where: string): string | null {
  if (!isObj(a)) return `${where}: a target is not an object`
  if (a.track !== 'master' && !isMusicId(a.track)) return `${where}: a target track is invalid`
  if (!(MOD_TARGET_PROPS as readonly unknown[]).includes(a.prop)) return `${where}: a target parameter is not modulatable`
  const slotted = a.prop !== 'volume' && a.prop !== 'pan'
  if (slotted !== (a.param !== undefined)) return `${where}: only effect targets name an effect slot`
  if (slotted) {
    const p = a.param
    if (!isObj(p) || !isMusicId(p.slot)) return `${where}: the effect slot is invalid`
    if ((a.prop === 'pluginParam') !== (p.id !== undefined) || (p.id !== undefined && !whole(p.id, 0, 0xffffffff))) return `${where}: the plugin parameter id is invalid`
    if ((a.prop === 'insertParam') !== (p.key !== undefined) || (p.key !== undefined && !(typeof p.key === 'string' && /^[A-Za-z][A-Za-z0-9]{0,31}$/.test(p.key)))) return `${where}: the effect parameter key is invalid`
    for (const k of Object.keys(p)) if (k !== 'slot' && k !== 'id' && k !== 'key') return `${where}: unknown effect parameter field`
  }
  if (!num(a.depth, -1, 1)) return `${where}: depth must be -1..1`
  if (a.curve !== undefined && !(MOD_CURVES as readonly unknown[]).includes(a.curve)) return `${where}: curve is invalid`
  if (!opt(a.min, 0, 1) || !opt(a.max, 0, 1) || !opt(a.base, 0, 1)) return `${where}: min, max and base must be 0..1`
  if ((a.min ?? 0) > (a.max ?? 1)) return `${where}: min is above max`
  return null
}

const targetKey = (a: ModAssignment): string => `${a.track}\u0000${a.prop}\u0000${a.param?.slot ?? ''}\u0000${a.param?.id ?? ''}\u0000${a.param?.key ?? ''}`
export const modTargetKey = targetKey

function kindProblem(m: Record<string, unknown>, where: string): string | null {
  const { hz, beats, sec } = MOD_LIMITS
  switch (m.kind) {
    case 'lfo':
      if (!(LFO_SHAPES as readonly unknown[]).includes(m.shape)) return `${where}: LFO shape is invalid`
      if ((m.rateHz === undefined) === (m.rateBeats === undefined)) return `${where}: give the LFO rate in Hz or in beats`
      if (!opt(m.rateHz, hz.min, hz.max) || !opt(m.rateBeats, beats.min, beats.max)) return `${where}: LFO rate is out of range`
      if (!opt(m.phase, 0, 1)) return `${where}: phase must be 0..1`
      return null
    case 'step': {
      const st = m.steps
      if (!Array.isArray(st) || st.length < 1 || st.length > MOD_CAPS.steps || !st.every((v) => num(v, 0, 1))) return `${where}: steps must be 1..${MOD_CAPS.steps} values 0..1`
      if (!num(m.stepBeats, beats.min, beats.max)) return `${where}: step length is out of range`
      return null
    }
    case 'envelope': {
      if (!opt(m.attackSec, sec.min, sec.max) || !opt(m.decaySec, sec.min, sec.max) || !opt(m.releaseSec, sec.min, sec.max) || !opt(m.sustain, 0, 1)) return `${where}: envelope times or sustain are out of range`
      const t = m.trigger
      if (!isObj(t) || (t.track === undefined) === (t.everyBeats === undefined)) return `${where}: the envelope needs one trigger: a MIDI track or every N beats`
      if (t.track !== undefined && !isMusicId(t.track)) return `${where}: the trigger track is invalid`
      if (t.everyBeats !== undefined && !num(t.everyBeats, beats.min, beats.max)) return `${where}: the trigger interval is out of range`
      return null
    }
    case 'midi': {
      const s = m.source
      if (!isObj(s) || !isMusicId(s.track) || !(MIDI_SIGNALS as readonly unknown[]).includes(s.signal)) return `${where}: the MIDI source is invalid`
      if (s.signal === 'cc' && s.number === undefined) return `${where}: a controller source needs its number`
      if (s.number !== undefined && s.signal !== 'cc' && s.signal !== 'polyPressure') return `${where}: only controller and key-pressure sources have a number`
      if (s.number !== undefined && !whole(s.number, 0, 127)) return `${where}: the controller number is invalid`
      if (s.channel !== undefined && !whole(s.channel, 0, 15)) return `${where}: the MIDI channel is invalid`
      return null
    }
    case 'follower': {
      const s = m.source
      if (!isObj(s) || !isMusicId(s.track)) return `${where}: the follower source track is invalid`
      if (!opt(m.attackSec, sec.min, sec.max) || !opt(m.releaseSec, sec.min, sec.max)) return `${where}: follower times are out of range`
      return null
    }
    default:
      return `${where}: kind is invalid`
  }
}

/**
 * Why `raw` is not a valid modulator list (null = valid). Targets and sources need not exist: an assignment whose track or
 * effect is gone is kept and skipped when the project plays (see `modulation.ts`), like an orphan automation lane.
 * Two modulators may drive the same parameter (their effects add); one modulator drives each parameter at most once.
 */
export function modulationListProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'modulators must be a list'
  if (raw.length > MOD_CAPS.modulators) return `at most ${MOD_CAPS.modulators} modulators`
  const ids = new Set<string>()
  for (const m of raw as unknown[]) {
    if (!isObj(m) || !isMusicId(m.id) || ids.has(m.id)) return 'a modulator id is missing, invalid or used twice'
    ids.add(m.id)
    const where = `modulator ${m.id}`
    if (typeof m.name !== 'string' || m.name.length === 0 || m.name.length > MOD_CAPS.nameLength) return `${where}: name is missing or longer than ${MOD_CAPS.nameLength} characters`
    if (m.enabled !== undefined && typeof m.enabled !== 'boolean') return `${where}: enabled must be true or false`
    if (typeof m.bipolar !== 'boolean') return `${where}: bipolar must be true or false`
    const k = kindProblem(m, where)
    if (k) return k
    if (!Array.isArray(m.targets) || m.targets.length > MOD_CAPS.assignments) return `${where}: targets must be a list of at most ${MOD_CAPS.assignments}`
    const seen = new Set<string>()
    for (const a of m.targets as unknown[]) {
      const p = assignmentProblem(a, where)
      if (p) return p
      const key = targetKey(a as ModAssignment)
      if (seen.has(key)) return `${where}: a parameter is targeted twice`
      seen.add(key)
    }
  }
  return null
}
