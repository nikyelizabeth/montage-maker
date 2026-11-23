/**
 * Mixer snapshot store format and validation (MX-8). Kept apart from `mixerSnapshot.ts` so `model.ts` can validate the
 * `setMixSnapshots` command without importing the recall logic (which itself applies model commands).
 * Pure: no IO.
 */
import { chainProblem, type MusicInsert } from '../audioInserts'
import type { RoutingMatrix } from './channelLayout'

/** Defined here (re-exported by `model.ts`) so this module never imports `model.ts` (no dependency cycle). */
export interface MusicSend { id: string; to: string; level: number; post: boolean; [unknown: string]: unknown }
/** DAW-C13: where a track's signal goes (see `model.ts`): `to` is "master", a group bus or an aux return. */
export interface MusicOutput { to: string; matrix: RoutingMatrix; [unknown: string]: unknown }

export const MIX_SNAPSHOT_VERSION = 1
/** Limits of the stored data: snapshots, name length, strips per mix, sends per strip, VCAs, serialized size (UTF-16 units). */
export const MIX_SNAPSHOT_CAPS = { snapshots: 32, name: 64, strips: 2048, sends: 64, vcas: 256, chars: 4_000_000 } as const

/** One strip's mix settings. `output: null` = the default (master). Absent optional fields = the model defaults. */
export interface StripMix {
  /** Fader, dB. */
  gainDb: number
  /** -1 (left) .. 1 (right). */
  pan: number
  mute: boolean
  solo: boolean
  invert?: boolean
  /** Input trim, dB (-24..24). */
  inputTrimDb?: number
  soloSafe?: boolean
  sends?: MusicSend[]
  output?: MusicOutput | null
  inserts?: MusicInsert[]
  [unknown: string]: unknown
}
export interface MixState {
  tracks: Record<string, StripMix>
  master: { gainDb: number; inserts?: MusicInsert[]; [unknown: string]: unknown }
  vcas?: Array<{ id: string; gainDb: number; mute: boolean; solo: boolean }>
  [unknown: string]: unknown
}
export interface MixSnapshot {
  id: string
  name: string
  /** ISO time the snapshot was saved (display only). */
  at?: string
  mix: MixState
  [unknown: string]: unknown
}
export type AbSide = 'a' | 'b'
export interface AbSlots<T> { active: AbSide; a?: T; b?: T; [unknown: string]: unknown }
export interface MixSnapshotStore {
  v: number
  list: MixSnapshot[]
  /** Whole-mix A/B. */
  ab?: AbSlots<MixState>
  /** Per-strip A/B, keyed by track id. */
  strips?: Record<string, AbSlots<StripMix>>
  [unknown: string]: unknown
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const optBool = (x: unknown): boolean => x === undefined || typeof x === 'boolean'

/** Null when `x` is a readable strip mix. Insert chains get the same check as the project's own chains. */
export function stripMixProblem(x: unknown): string | null {
  if (!isObj(x)) return 'a strip is not an object'
  if (!isNum(x.gainDb) || !isNum(x.pan) || x.pan < -1 || x.pan > 1) return 'a strip level or pan is invalid'
  if (typeof x.mute !== 'boolean' || typeof x.solo !== 'boolean' || !optBool(x.invert) || !optBool(x.soloSafe)) return 'a strip switch is invalid'
  if (x.inputTrimDb !== undefined && !isNum(x.inputTrimDb)) return 'a strip trim is invalid'
  if (x.sends !== undefined) {
    if (!Array.isArray(x.sends) || x.sends.length > MIX_SNAPSHOT_CAPS.sends) return 'strip sends are invalid'
    for (const s of x.sends) if (!isObj(s) || !isId(s.id) || !isId(s.to) || !isNum(s.level) || typeof s.post !== 'boolean') return 'a send is invalid'
  }
  if (x.output !== undefined && x.output !== null && (!isObj(x.output) || !isId(x.output.to))) return 'a strip output is invalid'
  if (x.inserts !== undefined && chainProblem(x.inserts) !== null) return 'a strip insert chain is invalid'
  return null
}

export function mixStateProblem(x: unknown): string | null {
  if (!isObj(x) || !isObj(x.tracks) || !isObj(x.master)) return 'a mix is invalid'
  const ids = Object.keys(x.tracks)
  if (ids.length > MIX_SNAPSHOT_CAPS.strips) return 'a mix has too many strips'
  for (const id of ids) {
    if (!isId(id)) return 'a strip id is invalid'
    const p = stripMixProblem(x.tracks[id])
    if (p) return p
  }
  if (!isNum(x.master.gainDb)) return 'the master level is invalid'
  if (x.master.inserts !== undefined && chainProblem(x.master.inserts) !== null) return 'the master insert chain is invalid'
  if (x.vcas !== undefined) {
    if (!Array.isArray(x.vcas) || x.vcas.length > MIX_SNAPSHOT_CAPS.vcas) return 'mix VCAs are invalid'
    for (const v of x.vcas) if (!isObj(v) || !isId(v.id) || !isNum(v.gainDb) || typeof v.mute !== 'boolean' || typeof v.solo !== 'boolean') return 'a mix VCA is invalid'
  }
  return null
}

function slotsProblem(x: unknown, item: (v: unknown) => string | null): string | null {
  if (!isObj(x) || (x.active !== 'a' && x.active !== 'b')) return 'A/B slots are invalid'
  for (const k of ['a', 'b'] as const) {
    if (x[k] === undefined) continue
    const p = item(x[k])
    if (p) return p
  }
  return null
}

/** Null when `raw` is a store this build can read and write; otherwise the problem. */
export function mixSnapshotStoreProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'mix snapshots are not an object'
  if (raw.v !== MIX_SNAPSHOT_VERSION) return 'mix snapshots were made with another version'
  if (!Array.isArray(raw.list) || raw.list.length > MIX_SNAPSHOT_CAPS.snapshots) return `a project holds at most ${MIX_SNAPSHOT_CAPS.snapshots} mix snapshots`
  const seen = new Set<string>()
  for (const s of raw.list) {
    if (!isObj(s) || !isId(s.id) || seen.has(s.id)) return 'a mix snapshot id is invalid'
    seen.add(s.id)
    if (typeof s.name !== 'string' || s.name.trim().length === 0 || s.name.length > MIX_SNAPSHOT_CAPS.name) return 'a mix snapshot name is invalid'
    if (s.at !== undefined && (typeof s.at !== 'string' || s.at.length > 40)) return 'a mix snapshot time is invalid'
    const p = mixStateProblem(s.mix)
    if (p) return p
  }
  if (raw.ab !== undefined) {
    const p = slotsProblem(raw.ab, mixStateProblem)
    if (p) return p
  }
  if (raw.strips !== undefined) {
    if (!isObj(raw.strips) || Object.keys(raw.strips).length > MIX_SNAPSHOT_CAPS.strips) return 'strip A/B slots are invalid'
    for (const [id, v] of Object.entries(raw.strips)) {
      if (!isId(id)) return 'a strip A/B id is invalid'
      const p = slotsProblem(v, stripMixProblem)
      if (p) return p
    }
  }
  if (JSON.stringify(raw).length > MIX_SNAPSHOT_CAPS.chars) return 'mix snapshots are too large'
  return null
}

export const emptyMixSnapshotStore = (): MixSnapshotStore => ({ v: MIX_SNAPSHOT_VERSION, list: [] })

/** The store held in a section's `mixSnapshots` value (none or unreadable: an empty store; unreadable data stays in the file). */
export function readMixSnapshotStore(raw: unknown): MixSnapshotStore {
  if (raw === undefined || mixSnapshotStoreProblem(raw) !== null) return emptyMixSnapshotStore()
  return raw as MixSnapshotStore
}
