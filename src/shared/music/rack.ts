/**
 * MX-racks: instrument / FX rack model (docs/spec/music-racks.md). Pure and control-plane only.
 *
 * Stored as the optional sibling `track.rack` (never inside `instrument`; `MUSIC_VERSION` stays 1). Absent = today's
 * behaviour. A layer's `deviceRef` is the id of an EXISTING entry of the same track's `pluginSlots` (sandboxed,
 * out-of-process): never a path, never a new host. Macros fold on the control plane (like EP-2 `applyModulation`) into
 * layer gains and plugin parameter values; they are NOT the mixer `macros`.
 *
 * `compileRackSnapshot` / `routeRackNote` / `RackVoices` run on control, test and export threads only. The audio
 * callback may only read the POD snapshot; it never calls anything in this file.
 */
import { isObj, isMusicId, isFiniteNum } from './check'

export const RACK_CAPS = { layers: 8, macros: 8, targetsPerMacro: 8, nameLength: 64, voiceCap: 64 } as const
export const RACK_DEFAULT_VOICE_CAP = 16
/** Same limit as `MAX_HOSTED_SLOTS` (plugins/pluginSlotProtocol.ts): layers past it pass through (honest notice, never an in-process host). */
export const RACK_HOSTED_LIMIT = 4
export const RACK_VOICE_POLICIES = ['dropOldest', 'dropNewest'] as const
export type RackVoicePolicy = (typeof RACK_VOICE_POLICIES)[number]
export const RACK_MACRO_PROPS = ['layerGainDb', 'pluginParam'] as const
export type RackMacroProp = (typeof RACK_MACRO_PROPS)[number]
export const RACK_OVERFLOW_NOTICE = 'Not running: only the first 4 hosted plugins of a track run for now. Audio passes through this layer.'
export const RACK_MISSING_NOTICE = 'Not running: this layer points to a plugin slot that is not on this track. Audio passes through this layer.'

export interface RackLayer {
  id: string
  /** Id of an entry of the same track's `pluginSlots`. */
  deviceRef: string
  /** Inclusive MIDI key range 0..127. Absent = all keys. */
  keyRange?: [number, number]
  /** Inclusive velocity range 1..127. Absent = all velocities. */
  velocityRange?: [number, number]
  /** Linear fade width (keys / velocity steps) INSIDE the range edges. 0 or absent = hard edge. */
  keyFade?: number
  velocityFade?: number
  gainDb?: number
  bypass?: boolean
  [unknown: string]: unknown
}
export interface RackMacroTarget {
  prop: RackMacroProp
  layer: string
  /** pluginParam only: plugin parameter id of the layer's plugin. */
  paramId?: number
  /** Value the target takes at macro 0 and 1 (dB for layerGainDb, 0..1 for pluginParam). */
  from: number
  to: number
  [unknown: string]: unknown
}
export interface RackMacro { id: string; name: string; value: number; targets: RackMacroTarget[]; [unknown: string]: unknown }
export interface Rack {
  layers: RackLayer[]
  macros?: RackMacro[]
  /** Maximum sounding voices across the rack (1..64). Default 16. */
  voiceCap?: number
  /** What happens when a note arrives with every voice used. Default dropOldest. */
  voicePolicy?: RackVoicePolicy
  [unknown: string]: unknown
}

const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi
function rangeProblem(r: unknown, lo: number, hi: number, what: string): string | null {
  if (!Array.isArray(r) || r.length !== 2 || !whole(r[0], lo, hi) || !whole(r[1], lo, hi)) return `${what} must be two whole numbers ${lo}..${hi}`
  if ((r[0] as number) > (r[1] as number)) return `${what} starts above its end`
  return null
}

function layerProblem(l: unknown, layerIds: Set<string>, slotIds: readonly string[]): string | null {
  if (!isObj(l)) return 'a layer is not an object'
  if (!isMusicId(l.id) || layerIds.has(l.id)) return 'a layer id is invalid or repeated'
  layerIds.add(l.id)
  if (!isMusicId(l.deviceRef) || !slotIds.includes(l.deviceRef)) return 'a layer must point at a plugin slot of this track'
  if (l.keyRange !== undefined) { const p = rangeProblem(l.keyRange, 0, 127, 'key range'); if (p) return p }
  if (l.velocityRange !== undefined) { const p = rangeProblem(l.velocityRange, 1, 127, 'velocity range'); if (p) return p }
  if (l.keyFade !== undefined && !whole(l.keyFade, 0, 127)) return 'key fade must be a whole number 0..127'
  if (l.velocityFade !== undefined && !whole(l.velocityFade, 0, 126)) return 'velocity fade must be a whole number 0..126'
  if (l.gainDb !== undefined && !isFiniteNum(l.gainDb, -60, 24)) return 'layer gain must be -60..24 dB'
  if (l.bypass !== undefined && typeof l.bypass !== 'boolean') return 'layer bypass must be true or false'
  return null
}

function macroTargetProblem(t: unknown, layerIds: Set<string>): string | null {
  if (!isObj(t) || !(RACK_MACRO_PROPS as readonly unknown[]).includes(t.prop)) return 'a macro target is invalid'
  if (typeof t.layer !== 'string' || !layerIds.has(t.layer)) return 'a macro target points at a missing layer'
  if ((t.prop === 'pluginParam') !== (t.paramId !== undefined) || (t.paramId !== undefined && !whole(t.paramId, 0, 0xffffffff))) return 'only plugin-parameter targets carry a parameter id'
  const [lo, hi] = t.prop === 'layerGainDb' ? [-60, 24] : [0, 1]
  if (!isFiniteNum(t.from, lo, hi) || !isFiniteNum(t.to, lo, hi)) return `macro target values must be ${lo}..${hi}`
  return null
}

function macrosProblem(ms: unknown, layerIds: Set<string>): string | null {
  if (!Array.isArray(ms) || ms.length > RACK_CAPS.macros) return `a rack has at most ${RACK_CAPS.macros} macros`
  const ids = new Set<string>()
  for (const m of ms) {
    if (!isObj(m) || !isMusicId(m.id) || ids.has(m.id)) return 'a macro id is invalid or repeated'
    ids.add(m.id)
    if (typeof m.name !== 'string' || m.name.length > RACK_CAPS.nameLength) return `macro names are up to ${RACK_CAPS.nameLength} characters`
    if (!isFiniteNum(m.value, 0, 1)) return 'macro value must be 0..1'
    if (!Array.isArray(m.targets) || m.targets.length > RACK_CAPS.targetsPerMacro) return `a macro has at most ${RACK_CAPS.targetsPerMacro} targets`
    for (const t of m.targets) { const p = macroTargetProblem(t, layerIds); if (p) return p }
  }
  return null
}

/** Why a rack cannot be stored, or null. `slotIds` = the ids in the track's pluginSlots (a layer must point at one). */
export function rackProblem(rack: unknown, slotIds: readonly string[]): string | null {
  if (!isObj(rack)) return 'the rack is not an object'
  const layers = rack.layers
  if (!Array.isArray(layers) || layers.length < 1 || layers.length > RACK_CAPS.layers) return `a rack has 1..${RACK_CAPS.layers} layers`
  const layerIds = new Set<string>()
  for (const l of layers) { const p = layerProblem(l, layerIds, slotIds); if (p) return p }
  if (rack.voiceCap !== undefined && !whole(rack.voiceCap, 1, RACK_CAPS.voiceCap)) return `voice cap must be 1..${RACK_CAPS.voiceCap}`
  if (rack.voicePolicy !== undefined && !(RACK_VOICE_POLICIES as readonly unknown[]).includes(rack.voicePolicy)) return 'voice policy is invalid'
  if (rack.macros !== undefined) return macrosProblem(rack.macros, layerIds)
  return null
}

/**
 * Read a stored `track.rack`. An unreadable blob (older/newer/damaged) is kept as is by the caller and bypassed:
 * returns null, never throws, never fails the section.
 */
export function readRack(raw: unknown, slotIds: readonly string[]): Rack | null {
  return raw !== undefined && rackProblem(raw, slotIds) === null ? (raw as Rack) : null
}

/** Control plane: layer gains (dB, macro-adjusted) and plugin parameter values the macros set. Later macros win on the same target. */
export function foldRackMacros(rack: Rack): { layerGainDb: Record<string, number>; params: { layer: string; id: number; value: number }[] } {
  const layerGainDb: Record<string, number> = {}
  for (const l of rack.layers) layerGainDb[l.id] = l.gainDb ?? 0
  const params = new Map<string, { layer: string; id: number; value: number }>()
  for (const m of rack.macros ?? []) {
    for (const t of m.targets) {
      const v = t.from + (t.to - t.from) * m.value
      if (t.prop === 'layerGainDb') layerGainDb[t.layer] = v
      else params.set(`${t.layer}:${t.paramId}`, { layer: t.layer, id: t.paramId as number, value: v })
    }
  }
  return { layerGainDb, params: [...params.values()] }
}

/** Flat POD layer for the audio callback (numbers and booleans only). `slot` = index into the track's pluginSlots, or -1 = pass-through. */
export interface RackSnapshotLayer {
  slot: number
  keyLo: number; keyHi: number; keyFade: number
  velLo: number; velHi: number; velFade: number
  gain: number
  /** Not running: bypassed, slot missing, or past the hosted limit (audio passes through). */
  passThrough: boolean
}
export interface RackSnapshot { voiceCap: number; policy: RackVoicePolicy; layers: RackSnapshotLayer[] }
export interface RackCompileResult { snapshot: RackSnapshot; notices: { layer: string; message: string }[] }

/** Control / test / export only: never call from the audio callback. */
export function compileRackSnapshot(rack: Rack, slotIds: readonly string[]): RackCompileResult {
  const { layerGainDb } = foldRackMacros(rack)
  const notices: { layer: string; message: string }[] = []
  const layers = rack.layers.map((l): RackSnapshotLayer => {
    const slot = slotIds.indexOf(l.deviceRef)
    let passThrough = l.bypass === true
    if (slot < 0) { passThrough = true; notices.push({ layer: l.id, message: RACK_MISSING_NOTICE }) }
    else if (slot >= RACK_HOSTED_LIMIT) { passThrough = true; notices.push({ layer: l.id, message: RACK_OVERFLOW_NOTICE }) }
    return {
      slot,
      keyLo: l.keyRange?.[0] ?? 0, keyHi: l.keyRange?.[1] ?? 127, keyFade: l.keyFade ?? 0,
      velLo: l.velocityRange?.[0] ?? 1, velHi: l.velocityRange?.[1] ?? 127, velFade: l.velocityFade ?? 0,
      gain: 10 ** ((layerGainDb[l.id] ?? 0) / 20),
      passThrough
    }
  })
  return { snapshot: { voiceCap: rack.voiceCap ?? RACK_DEFAULT_VOICE_CAP, policy: rack.voicePolicy ?? 'dropOldest', layers }, notices }
}

/** 0..1 across one range: 1 inside, linear ramp over `fade` steps from each edge, 0 outside (the edge step itself is the first ramp step). */
function zoneGain(v: number, lo: number, hi: number, fade: number): number {
  if (v < lo || v > hi) return 0
  if (fade <= 0) return 1
  const edge = Math.min(v - lo, hi - v)
  return edge >= fade ? 1 : (edge + 1) / (fade + 1)
}

/** Which running layers a note plays and at what gain (linear, zone fades and layer gain applied). Pass-through layers play nothing here. */
export function routeRackNote(snap: RackSnapshot, key: number, velocity: number): { layer: number; slot: number; gain: number }[] {
  const out: { layer: number; slot: number; gain: number }[] = []
  snap.layers.forEach((l, layer) => {
    if (l.passThrough) return
    const g = zoneGain(key, l.keyLo, l.keyHi, l.keyFade) * zoneGain(velocity, l.velLo, l.velHi, l.velFade)
    if (g > 0) out.push({ layer, slot: l.slot, gain: g * l.gain })
  })
  return out
}

/**
 * Voice cap bookkeeping with the documented overload policy (spec: honest drop, never a silent freeze):
 * `dropOldest` ends the longest-sounding voice(s) to make room; `dropNewest` refuses the new note's voices.
 * One note can need several voices (one per matching layer); a note that cannot fit as a whole under `dropNewest` is dropped whole.
 */
export class RackVoices {
  private seq = 0
  private live: { n: number; key: number }[] = []
  dropped = 0
  private readonly cap: number
  private readonly policy: RackVoicePolicy
  constructor(cap: number, policy: RackVoicePolicy) {
    this.cap = cap
    this.policy = policy
  }
  get active(): number { return this.live.length }
  /** Start `count` voices for `key`. Returns the keys of voices ended to make room, and how many started. */
  noteOn(key: number, count: number): { started: number; stolen: number[] } {
    const stolen: number[] = []
    const want = Math.min(count, this.cap)
    if (this.policy === 'dropNewest' && this.live.length + count > this.cap) { this.dropped += count; return { started: 0, stolen } }
    while (this.live.length + want > this.cap) { const v = this.live.shift(); if (!v) break; stolen.push(v.key); this.dropped++ }
    for (let i = 0; i < want; i++) this.live.push({ n: this.seq++, key })
    this.dropped += count - want
    return { started: want, stolen }
  }
  /** Release every voice of `key`. */
  noteOff(key: number): number {
    const before = this.live.length
    this.live = this.live.filter((v) => v.key !== key)
    return before - this.live.length
  }
}
