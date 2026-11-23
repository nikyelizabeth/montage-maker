/**
 * DAW-E4a plugin state between main and the audio service: protocol 15 requests and the `pluginState` event
 * (docs/spec/2026-11-05-plugin-host-design.md section 10, "State control channel"). Pure: no Node or Electron imports.
 * The bytes are the plugin's own opaque state; nobody here interprets them. The native service
 * (native/audio-service/src/Main.cpp) checks the same rules.
 */
import { isValidId } from '../audioGraph'
import { MASTER_CHAIN, MAX_HOSTED_SLOTS, RACK_SLOT_MIN, isInstrumentSlot } from './pluginSlotProtocol'
import { PLUGIN_STATE_CAPS, crc32, decodeBase64, encodeBase64 } from './pluginState'

export const PLUGIN_STATE_PROTOCOL = 15
/** Decoded bytes per put/pull message (base64 of 32 KiB = 43.7 KiB, inside one 64 KiB JSON frame). */
export const STATE_CHUNK_BYTES = 32768

type Addr = { id: number; track: string; slot: number; epoch: number }
export type PluginStateRequest =
  | (Addr & { type: 'pluginStatePut'; offset: number; total: number; data: string })
  | (Addr & { type: 'pluginStateApply'; bytes: number; crc32: string })
  | (Addr & { type: 'pluginStateGet' | 'pluginStateParams' })
  | (Addr & { type: 'pluginStateRelease'; params?: boolean })
  | (Addr & { type: 'pluginStatePull'; offset: number; params?: boolean })

/**
 * `pluginStateParams` reads the plugin's parameter list (event op "params"); `params: true` on pull / release addresses that
 * list instead of the state. No protocol bump: a service without it refuses the request and main shows no list.
 */
export const PLUGIN_STATE_FIELDS: Record<PluginStateRequest['type'], string[]> = {
  pluginStatePut: ['track', 'slot', 'epoch', 'offset', 'total', 'data'],
  pluginStateApply: ['track', 'slot', 'epoch', 'bytes', 'crc32'],
  pluginStateGet: ['track', 'slot', 'epoch'],
  pluginStateParams: ['track', 'slot', 'epoch'],
  pluginStateRelease: ['track', 'slot', 'epoch', 'params'],
  pluginStatePull: ['track', 'slot', 'epoch', 'offset', 'params'],
}
/** Bytes of a parameter list (= kParamsCap in native/audio-service/src/PluginHandoff.h). */
export const PLUGIN_PARAMS_CAP = 1024 * 1024

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const validChain = (v: unknown): v is string => v === MASTER_CHAIN || isValidId(v)
const B64 = /^[A-Za-z0-9+/]*={0,2}$/
const CRC = /^[0-9a-f]{8}$/
const CAP = PLUGIN_STATE_CAPS.stateBytes

/** Request-specific rules (fields already restricted to PLUGIN_STATE_FIELDS); null = valid. */
export function validatePluginStateRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!validChain(m['track'])) return bad('bad track id')
  if (!whole(m['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('plugin slot out of range')
  if (isInstrumentSlot(m['slot']) && m['track'] === MASTER_CHAIN) return bad('the master has no instrument')
  if (!whole(m['epoch'], 1, 2 ** 31 - 1)) return bad('bad slot epoch')
  switch (m['type']) {
    case 'pluginStatePut': {
      if (!whole(m['offset'], 0, CAP - 1)) return bad('state offset out of range')
      if (!whole(m['total'], 1, CAP)) return bad('state size out of range')
      const d = m['data']
      if (typeof d !== 'string' || d.length === 0 || d.length % 4 !== 0 || d.length > Math.ceil(STATE_CHUNK_BYTES / 3) * 4 || !B64.test(d)) return bad('bad state data')
      return null
    }
    case 'pluginStateApply':
      if (!whole(m['bytes'], 1, CAP)) return bad('state size out of range')
      return typeof m['crc32'] === 'string' && CRC.test(m['crc32']) ? null : bad('bad state checksum')
    case 'pluginStatePull':
      if (m['params'] !== undefined && typeof m['params'] !== 'boolean') return bad('bad params flag')
      return whole(m['offset'], 0, CAP) ? null : bad('state offset out of range')
    case 'pluginStateRelease':
      return m['params'] !== undefined && typeof m['params'] !== 'boolean' ? bad('bad params flag') : null
    case 'pluginStateGet':
    case 'pluginStateParams':
      return null
    default:
      return bad('unknown request type')
  }
}

export type PluginStateResult = 'applied' | 'ready' | 'refused' | 'too-large' | 'timeout' | 'not-running' | 'fault'
export const PLUGIN_STATE_RESULTS: readonly PluginStateResult[] = ['applied', 'ready', 'refused', 'too-large', 'timeout', 'not-running', 'fault']

/** `pluginState` event: the outcome of a set (`applied`) or get (`ready` + bytes + crc32). Fixed names only. */
export interface PluginStateEvent {
  track: string
  slot: number
  epoch: number
  /** params = the parameter list read (`pluginStateParams`), at most PLUGIN_PARAMS_CAP bytes */
  op: 'set' | 'get' | 'params'
  result: PluginStateResult
  bytes?: number
  crc32?: string
}
const EVENT_KEYS = new Set(['track', 'slot', 'epoch', 'op', 'result', 'bytes', 'crc32'])

/** Strict check of what the service reports (unknown keys or results refused). */
export function validatePluginStateEvent(v: unknown): { ok: true; value: PluginStateEvent } | { ok: false; error: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return bad('bad plugin state event')
  const o = v as Record<string, unknown>
  if (Object.keys(o).some((k) => !EVENT_KEYS.has(k))) return bad('unexpected field')
  if (!validChain(o['track']) || !whole(o['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('bad slot')
  if (isInstrumentSlot(o['slot']) && o['track'] === MASTER_CHAIN) return bad('bad slot')
  if (!whole(o['epoch'], 1, 2 ** 32 - 1)) return bad('bad epoch')
  if (o['op'] !== 'set' && o['op'] !== 'get' && o['op'] !== 'params') return bad('bad op')
  if (!PLUGIN_STATE_RESULTS.includes(o['result'] as PluginStateResult)) return bad('bad result')
  const read = o['op'] === 'get' || o['op'] === 'params'
  const withData = read && o['result'] === 'ready'
  if (withData) {
    if (!whole(o['bytes'], 0, o['op'] === 'params' ? PLUGIN_PARAMS_CAP : CAP)) return bad('bad state size')
    if (typeof o['crc32'] !== 'string' || !CRC.test(o['crc32'])) return bad('bad state checksum')
  } else if (o['bytes'] !== undefined || o['crc32'] !== undefined) return bad('unexpected field')
  if ((o['op'] === 'set' && o['result'] === 'ready') || (read && o['result'] === 'applied')) return bad('bad result')
  return { ok: true, value: { ...o } as unknown as PluginStateEvent }
}

/** The put messages (without id/type addressing) that move `bytes` to the service, then the apply fields. */
export function stateChunks(bytes: Uint8Array): { puts: { offset: number; total: number; data: string }[]; apply: { bytes: number; crc32: string } } {
  if (bytes.length < 1 || bytes.length > CAP) throw new Error('state size out of range')
  const puts: { offset: number; total: number; data: string }[] = []
  for (let off = 0; off < bytes.length; off += STATE_CHUNK_BYTES) {
    puts.push({ offset: off, total: bytes.length, data: encodeBase64(bytes.subarray(off, Math.min(bytes.length, off + STATE_CHUNK_BYTES))) })
  }
  return { puts, apply: { bytes: bytes.length, crc32: crc32(bytes) } }
}

/**
 * Collects pulled chunks for a `get` whose event announced `bytes` + `crc32`. `add` checks each reply (offset in order,
 * total unchanged, chunk size exact); `finish` returns the bytes only when complete and the CRC matches.
 */
export class StateAssembler {
  readonly total: number
  readonly crc: string
  private readonly buf: Uint8Array
  private received = 0
  constructor(total: number, crc: string) {
    if (!whole(total, 0, CAP) || !CRC.test(crc)) throw new Error('bad state announcement')
    this.total = total
    this.crc = crc
    this.buf = new Uint8Array(total)
  }
  get nextOffset(): number { return this.received }
  get done(): boolean { return this.received === this.total }
  add(reply: Record<string, unknown>): string | null {
    if (reply['offset'] !== this.received || reply['total'] !== this.total || typeof reply['data'] !== 'string') return 'state reply out of order'
    const want = Math.min(STATE_CHUNK_BYTES, this.total - this.received)
    let chunk: Uint8Array
    try { chunk = decodeBase64(reply['data']) } catch { return 'bad state data' }
    if (chunk.length !== want) return 'state chunk size differs'
    this.buf.set(chunk, this.received)
    this.received += want
    return null
  }
  finish(): Uint8Array | null {
    if (!this.done) return null
    return crc32(this.buf) === this.crc ? this.buf : null
  }
}
