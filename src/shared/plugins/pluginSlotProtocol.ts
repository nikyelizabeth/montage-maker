/**
 * DAW-E3a2 hosted plugin slots in the audio service: protocol 13 requests and the `pluginSlot` event
 * (docs/spec/2026-11-05-plugin-host-design.md section 14). Pure: no Node or Electron imports. The native service
 * (native/audio-service/src/Main.cpp) checks the same rules and re-checks the plugin file by handle.
 */
import { isValidId } from '../audioGraph'

export const PLUGIN_SLOT_PROTOCOL = 13
/**
 * DAW-E3b (protocol 14): slot -1 is the track's hosted INSTRUMENT (MIDI in, stereo out, one handoff block of latency); it is
 * reached by the track's source (`instrumentPrepare` track `plugin: true`), never by the insert chain. Not on the master.
 */
export const INSTRUMENT_SLOT = -1
export const INSTRUMENT_SLOT_PROTOCOL = 14
/**
 * MX-racksd (protocol 42, no bump): an instrument rack hosts up to 4 instruments on one track; rack slot k is plugin slot
 * `-1 - k` (-1 .. -4). Negative slots are all instrument slots (never on the master, one output bus each except -1).
 */
export const RACK_SLOT_MIN = -4
export const RACK_SLOT_PROTOCOL = 42
export const isInstrumentSlot = (slot: unknown): boolean => typeof slot === 'number' && slot < 0
/** Hosted plugin slots per chain the service runs (the project keeps up to 16; the rest pass through). */
export const MAX_HOSTED_SLOTS = 4
/** Hosted plugin processes per service. */
export const MAX_HOSTED_PLUGINS = 16
export const MASTER_CHAIN = '@master'

export type PluginSlotRequest =
  | {
      type: 'pluginSlotAdd'; id: number; track: string; slot: number; path: string; uid: string; trusted: boolean; container: string
      memoryLimitMb: number; protectedProfile: boolean; size: number; mtimeMs: number; bypass: boolean; mix: number
      /** DAW-E6b (protocol 19): hosting group token from hostGroups.ts; '' or absent = alone (own process). */
      hostGroup?: string
      /** DAW-G2 (protocol 21): instrument slot only: stereo output buses to enable (1..8; absent = 1, the main bus). */
      outputs?: number
    }
  | { type: 'pluginSlotRemove'; id: number; track: string; slot: number }
  | { type: 'pluginSlotRemove'; id: number; all: true }
  | { type: 'pluginSlotSet'; id: number; track: string; slot: number; bypass?: boolean; mix?: number }
  | { type: 'pluginSlotStatus' | 'pluginSlotUnlock'; id: number }
  /** Test hooks only: terminates that slot's host (crash injection). */
  | { type: 'pluginSlotKill'; id: number; track: string; slot: number }

export const PLUGIN_SLOT_FIELDS: Record<PluginSlotRequest['type'], string[]> = {
  pluginSlotAdd: ['track', 'slot', 'path', 'uid', 'trusted', 'container', 'memoryLimitMb', 'protectedProfile', 'size', 'mtimeMs', 'bypass', 'mix', 'hostGroup', 'outputs'],
  pluginSlotRemove: ['track', 'slot', 'all'],
  pluginSlotSet: ['track', 'slot', 'bypass', 'mix'],
  pluginSlotStatus: [],
  pluginSlotUnlock: [],
  pluginSlotKill: ['track', 'slot'],
}

const CONTAINER = /^MontageMirage\.[A-Za-z0-9.]{1,50}$/
const UID = /^[A-Za-z0-9-]{1,64}$/
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const whole = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v)
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })

/** Absolute drive path with backslashes only, no quotes/control/wildcard characters, no "." or ".." component, ends in .vst3. */
export function validPluginPath(p: unknown): p is string {
  if (typeof p !== 'string' || p.length < 8 || p.length > 1024) return false
  if (!/^[A-Za-z]:\\/.test(p)) return false
  if (/[\u0000-\u001f"/*?<>|]/.test(p) || p.indexOf(':', 2) !== -1) return false
  if (p.slice(3).split('\\').some((s) => s === '' || s === '.' || s === '..')) return false
  return /\.vst3$/i.test(p)
}

const validChain = (v: unknown): v is string => v === MASTER_CHAIN || isValidId(v)
/** DAW-E6b: the service accepts hostGroup only from protocol 19 on (older services refuse the unknown field). */
export const HOST_GROUP_PROTOCOL = 19
/** DAW-E6b: '' (alone) or a short opaque token, as the service checks it (never a track id or name). */
export const validHostGroup = (v: unknown): v is string => typeof v === 'string' && v.length <= 48 && /^[a-z0-9:-]*$/.test(v)
/** DAW-G2: stereo output buses an instrument slot may enable (native mmsynth::kPluginMaxOutputs); protocol 21 on. */
export const MAX_SLOT_OUTPUTS = 8

/** Request-specific rules (fields already restricted to PLUGIN_SLOT_FIELDS); null = valid. */
export function validatePluginSlotRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (m['type'] === 'pluginSlotStatus' || m['type'] === 'pluginSlotUnlock') return null
  if (m['type'] === 'pluginSlotRemove' && m['all'] !== undefined) {
    return m['all'] === true && m['track'] === undefined && m['slot'] === undefined ? null : bad('bad remove-all')
  }
  if (!validChain(m['track'])) return bad('bad track id')
  if (!whole(m['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('plugin slot out of range')
  if (isInstrumentSlot(m['slot']) && m['track'] === MASTER_CHAIN) return bad('the master has no instrument')
  const bypassOk = (required: boolean): boolean => (m['bypass'] === undefined ? !required : typeof m['bypass'] === 'boolean')
  const mixOk = (required: boolean): boolean => (m['mix'] === undefined ? !required : num(m['mix'], 0, 1))
  switch (m['type']) {
    case 'pluginSlotRemove':
    case 'pluginSlotKill':
      return null
    case 'pluginSlotSet':
      if (!bypassOk(false) || !mixOk(false)) return bad('bad bypass or dry/wet')
      return m['bypass'] === undefined && m['mix'] === undefined ? bad('nothing to set') : null
    case 'pluginSlotAdd': {
      if (!validPluginPath(m['path'])) return bad('bad plugin path')
      if (typeof m['uid'] !== 'string' || !UID.test(m['uid'])) return bad('bad plugin uid')
      if (typeof m['trusted'] !== 'boolean' || typeof m['protectedProfile'] !== 'boolean') return bad('bad trust flags')
      if (typeof m['container'] !== 'string' || (m['trusted'] ? m['container'] !== '' : !CONTAINER.test(m['container']))) return bad('bad container')
      if (!whole(m['memoryLimitMb'], 64, 8192)) return bad('memory limit out of range')
      if (!whole(m['size'], 1, 2 ** 40)) return bad('bad plugin size')
      if (!whole(m['mtimeMs'], 0, 2 ** 50)) return bad('bad plugin mtime')
      if (m['hostGroup'] !== undefined && !validHostGroup(m['hostGroup'])) return bad('bad host group')
      if (m['outputs'] !== undefined && (m['slot'] !== INSTRUMENT_SLOT || !whole(m['outputs'], 1, MAX_SLOT_OUTPUTS))) return bad('bad plugin outputs')
      return bypassOk(true) && mixOk(true) ? null : bad('bad bypass or dry/wet')
    }
    default:
      return bad('unknown request type')
  }
}

export type PluginSlotState = 'pending' | 'starting' | 'ready' | 'refused' | 'crashed' | 'restarted' | 'unavailable' | 'removed'
export const PLUGIN_SLOT_STATES: readonly PluginSlotState[] = ['pending', 'starting', 'ready', 'refused', 'crashed', 'restarted', 'unavailable', 'removed']
/** Fixed reason names the service may send (HostState names + "restart limit"); anything else is refused. */
export const PLUGIN_SLOT_REASONS = ['load-failed', 'layout-refused', 'bad-region', 'bad-args', 'launch-failed', 'timeout', 'crashed', 'hung', 'stopped', 'restart limit', 'host-shared'] as const
export type PluginSlotReason = (typeof PLUGIN_SLOT_REASONS)[number]
/**
 * DAW-E3d: why a host launch failed (reason 'launch-failed' / 'bad-args'), classified by the service from its own error
 * text into one of these fixed tokens (never a path or Windows message). An unknown token from a newer service = 'other'.
 */
export const PLUGIN_SLOT_DETAILS = ['host-hash', 'host-missing', 'sandbox-profile', 'access-denied', 'stage', 'memory', 'other'] as const
export type PluginSlotDetail = (typeof PLUGIN_SLOT_DETAILS)[number]

/**
 * `pluginSlot` event / `pluginSlotStatus` entry. `latency` = slot latency in samples (effect: 2 x block + the plugin's own;
 * instrument slot -1: 1 x block + the plugin's own).
 */
export interface PluginSlotEvent {
  track: string
  slot: number
  epoch: number
  state: PluginSlotState
  reason?: PluginSlotReason
  detail?: PluginSlotDetail
  latency: number
  crashes: number
  restarts: number
  hostLate: number
  sanitised: number
  forcedBypass: boolean
  /** DAW-E6-2: the host's processing time per block as a fraction of the block budget (frames / rate; 1 = the whole
   *  budget), moving average; `peakCpu` = the highest block since the previous report. Absent from older services. */
  cpu?: number
  peakCpu?: number
  /** DAW-E6-2: the host process's private bytes in MiB (rounded up; 0 = no host running). */
  memoryMb?: number
  /** DAW-E6-2: audio device xruns since this slot became ready (shown beside `hostLate`: device vs this plugin late). */
  underruns?: number
  /** DAW-E6b: the plugin runs in a shared (group) host process; `memoryMb` is then the whole process's. A `restarted` event
   *  with reason 'host-shared' = another plugin of that process failed and this one was restarted with its settings. */
  shared?: boolean
  /** DAW-G2: instrument slot: output buses the plugin really enabled (1 = main only, e.g. it refused the multi-output layout). */
  outputs?: number
  /** DAW-G2: instrument slot: output buses the plugin offers (more than 1 = "Outputs" can activate extra channels). */
  outputBuses?: number
}

/** DAW-E6-2: largest CPU fraction the service reports (the host value is clamped to 1000 x the budget). */
export const MAX_SLOT_CPU = 1000

const EVENT_KEYS = new Set(['track', 'slot', 'epoch', 'state', 'reason', 'detail', 'latency', 'crashes', 'restarts', 'hostLate', 'sanitised', 'forcedBypass', 'cpu', 'peakCpu', 'memoryMb', 'underruns', 'shared', 'outputs', 'outputBuses'])

/** Strict check of what the service reports (unknown keys, states or reasons refused). */
export function validatePluginSlotEvent(v: unknown): { ok: true; value: PluginSlotEvent } | { ok: false; error: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return bad('bad plugin slot event')
  const o = v as Record<string, unknown>
  if (Object.keys(o).some((k) => !EVENT_KEYS.has(k))) return bad('unexpected field')
  if (!validChain(o['track']) || !whole(o['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('bad slot')
  if (isInstrumentSlot(o['slot']) && o['track'] === MASTER_CHAIN) return bad('bad slot')
  if (!whole(o['epoch'], 1, 2 ** 32 - 1)) return bad('bad epoch')
  if (!PLUGIN_SLOT_STATES.includes(o['state'] as PluginSlotState)) return bad('bad state')
  if (o['reason'] !== undefined && !(PLUGIN_SLOT_REASONS as readonly string[]).includes(o['reason'] as string)) return bad('bad reason')
  if (!whole(o['latency'], 0, 2 ** 20)) return bad('bad latency')
  for (const k of ['crashes', 'restarts', 'hostLate', 'sanitised']) if (!whole(o[k], 0, Number.MAX_SAFE_INTEGER)) return bad(`bad ${k}`)
  if (typeof o['forcedBypass'] !== 'boolean') return bad('bad bypass flag')
  if (o['shared'] !== undefined && o['shared'] !== true) return bad('bad shared flag')
  for (const k of ['outputs', 'outputBuses'])
    if (o[k] !== undefined && (!isInstrumentSlot(o['slot']) || !whole(o[k], 1, MAX_SLOT_OUTPUTS))) return bad(`bad ${k}`)
  for (const k of ['cpu', 'peakCpu']) {
    const x = o[k]
    if (x !== undefined && !(typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= MAX_SLOT_CPU)) return bad(`bad ${k}`)
  }
  if (o['memoryMb'] !== undefined && !whole(o['memoryMb'], 0, 2 ** 20)) return bad('bad memoryMb')
  if (o['underruns'] !== undefined && !whole(o['underruns'], 0, Number.MAX_SAFE_INTEGER)) return bad('bad underruns')
  if (o['detail'] !== undefined && (typeof o['detail'] !== 'string' || o['detail'].length > 32)) return bad('bad detail')
  const value = { ...o } as unknown as PluginSlotEvent
  if (value.detail !== undefined && !(PLUGIN_SLOT_DETAILS as readonly string[]).includes(value.detail)) value.detail = 'other'
  return { ok: true, value }
}
