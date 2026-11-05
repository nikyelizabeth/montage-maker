/**
 * Audio service protocol (ADR docs/spec/2026-11-04-daw-engine-adr.md §4). Source of truth for TypeScript; the native
 * service validates the same rules. Frames: 4-byte little-endian length of (type byte + payload), 1 type byte
 * (0 = JSON control message, 1 = binary PCM, reserved), payload. Pure: no Node or Electron imports.
 */
import { isBackendId, validateChoice, type BackendId, type DeviceChoice } from './audioDevices'
import { MAX_GAIN, MAX_SAMPLE, isValidId, validateGraphDescription, type GraphDescription } from './audioGraph'

const SAMPLE_RATES: readonly number[] = [44100, 48000, 88200, 96000]

export const PROTOCOL_VERSION = 1
export const MAX_JSON_BYTES = 64 * 1024
export const MAX_BINARY_BYTES = 4 * 1024 * 1024
export const FRAME_JSON = 0
export const FRAME_BINARY = 1

export type AudioRequest =
  | { type: 'hello'; id: number; version: number }
  | { type: 'ping'; id: number }
  | { type: 'getState'; id: number }
  | { type: 'shutdown'; id: number }
  | { type: 'selfTest'; id: number }
  // Device setup (DAW-B2)
  | { type: 'listBackends'; id: number }
  | { type: 'listDevices'; id: number; backend: BackendId }
  | ({ type: 'openDevice'; id: number } & DeviceChoice)
  | { type: 'closeDevice'; id: number }
  | { type: 'getDeviceState'; id: number }
  | { type: 'testTone'; id: number; on: boolean }
  /** Test hook only: the service accepts it just when started with `--test-hooks`. Simulates removing/re-plugging the output. */
  | { type: 'debugUnplug'; id: number; plugged: boolean }
  // Real-time engine (DAW-B3)
  | { type: 'setGraph'; id: number; graph: GraphDescription }
  | ({ type: 'transport'; id: number } & TransportAction)
  | { type: 'setTrack'; id: number; track: string; gain?: number; pan?: number; mute?: boolean; solo?: boolean }
  | { type: 'setMaster'; id: number; gain: number }
  | { type: 'getEngineState'; id: number }
  /** Test hook only (`--test-hooks`, no device open): renders on a fixed clock and returns a checksum of the exact output. */
  | { type: 'renderBlocks'; id: number; sampleRate: number; frames: number; blockSize: number }

/** `atSample` = output sample at which the command takes effect (sample accurate); absent = start of the next block. */
export type TransportAction =
  | { action: 'play' | 'stop'; atSample?: number }
  | { action: 'locate'; position: number; atSample?: number }
  | { action: 'loop'; start: number; end: number; enabled: boolean; atSample?: number }

export type AudioReply =
  | { type: 'reply'; id: number; ok: true; result: Record<string, unknown> }
  | { type: 'reply'; id: number; ok: false; error: string }

/** `engineStats`: playing, position, clock, graphGen, xruns (device), callbackOverruns, lateCommands, cpuLoad, cpuPeak (fractions of the time budget). */
export type AudioEvent = { type: 'event'; name: 'state' | 'meters' | 'deviceState' | 'engineStats'; data: Record<string, unknown> }
export type AudioMessage = AudioRequest | AudioReply | AudioEvent

/** Request type -> the fields it may carry besides `type` and `id`. */
const REQUEST_FIELDS: Record<string, readonly string[]> = {
  hello: ['version'],
  ping: [],
  getState: [],
  shutdown: [],
  selfTest: [],
  listBackends: [],
  listDevices: ['backend'],
  openDevice: ['backend', 'outputId', 'inputId', 'sampleRate', 'bufferFrames'],
  closeDevice: [],
  getDeviceState: [],
  testTone: ['on'],
  debugUnplug: ['plugged'],
  setGraph: ['graph'],
  transport: ['action', 'position', 'atSample', 'start', 'end', 'enabled'],
  setTrack: ['track', 'gain', 'pan', 'mute', 'solo'],
  setMaster: ['gain'],
  getEngineState: [],
  renderBlocks: ['sampleRate', 'frames', 'blockSize']
}
const EVENT_NAMES = new Set(['state', 'meters', 'deviceState', 'engineStats'])
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const whole = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v)

/** Range checks for the engine requests (the native side repeats them). */
function validateEngineRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'setGraph': {
      const g = validateGraphDescription(m['graph'])
      return g.ok ? null : bad(g.error)
    }
    case 'setMaster':
      return num(m['gain'], 0, MAX_GAIN) ? null : bad('master gain out of range')
    case 'setTrack': {
      if (!isValidId(m['track'])) return bad('bad track id')
      if (m['gain'] !== undefined && !num(m['gain'], 0, MAX_GAIN)) return bad('gain out of range')
      if (m['pan'] !== undefined && !num(m['pan'], -1, 1)) return bad('pan out of range')
      if (m['mute'] !== undefined && typeof m['mute'] !== 'boolean') return bad('bad mute flag')
      if (m['solo'] !== undefined && typeof m['solo'] !== 'boolean') return bad('bad solo flag')
      return ['gain', 'pan', 'mute', 'solo'].some((k) => m[k] !== undefined) ? null : bad('nothing to change')
    }
    case 'transport': {
      const a = m['action']
      if (a !== 'play' && a !== 'stop' && a !== 'locate' && a !== 'loop') return bad('bad transport action')
      if (m['atSample'] !== undefined && !whole(m['atSample'], 0, MAX_SAMPLE)) return bad('sample position out of range')
      if ((m['position'] !== undefined) !== (a === 'locate')) return bad(a === 'locate' ? 'locate needs a position' : 'unexpected field')
      if (a === 'locate' && !whole(m['position'], 0, MAX_SAMPLE)) return bad('position out of range')
      const loopFields = ['start', 'end', 'enabled'].some((k) => m[k] !== undefined)
      if (loopFields !== (a === 'loop')) return bad(a === 'loop' ? 'loop needs start, end and enabled' : 'unexpected field')
      if (a === 'loop') {
        if (!whole(m['start'], 0, MAX_SAMPLE) || !whole(m['end'], 1, MAX_SAMPLE) || m['end'] <= m['start']) return bad('bad loop range')
        if (typeof m['enabled'] !== 'boolean') return bad('bad loop flag')
      }
      return null
    }
    case 'renderBlocks':
      if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
      if (!whole(m['frames'], 1, 10_000_000)) return bad('frames out of range')
      return whole(m['blockSize'], 1, 4096) ? null : bad('block size out of range')
    default:
      return null
  }
}

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

/** True when every number anywhere inside is finite (NaN/Infinity are never valid) and nesting stays shallow. */
export function finiteDeep(v: unknown, depth = 0): boolean {
  if (depth > 8) return false
  if (typeof v === 'number') return Number.isFinite(v)
  if (Array.isArray(v)) return v.length <= 4096 && v.every((x) => finiteDeep(x, depth + 1))
  if (isPlain(v)) return Object.values(v).every((x) => finiteDeep(x, depth + 1))
  return true
}

function checkObject(v: unknown): Checked<Record<string, unknown>> {
  if (!isPlain(v)) return bad('message is not an object')
  if (!finiteDeep(v)) return bad('non-finite number or nesting too deep')
  return { ok: true, value: v }
}

/** Validates a request (main → service, and the native side's incoming rules). Unknown types and fields are rejected. */
export function validateRequest(v: unknown): Checked<AudioRequest> {
  const o = checkObject(v)
  if (!o.ok) return o
  const m = o.value
  if (typeof m['type'] !== 'string' || !Object.prototype.hasOwnProperty.call(REQUEST_FIELDS, m['type'])) return bad('unknown request type')
  if (!isId(m['id'])) return bad('bad id')
  const allowed = ['type', 'id', ...REQUEST_FIELDS[m['type']]!]
  if (Object.keys(m).some((k) => !allowed.includes(k))) return bad('unexpected field')
  if (m['type'] === 'hello' && (typeof m['version'] !== 'number' || !Number.isInteger(m['version']))) return bad('bad version')
  if (m['type'] === 'listDevices' && !isBackendId(m['backend'])) return bad('unknown backend')
  if (m['type'] === 'testTone' && typeof m['on'] !== 'boolean') return bad('bad tone flag')
  if (m['type'] === 'debugUnplug' && typeof m['plugged'] !== 'boolean') return bad('bad plug flag')
  if (m['type'] === 'openDevice') {
    const { type: _t, id: _i, ...choice } = m
    const c = validateChoice(choice)
    if (!c.ok) return c
  }
  const eng = validateEngineRequest(m)
  if (eng) return eng
  return { ok: true, value: m as AudioRequest }
}

/** Validates anything the service sends to main: a reply or a push event. */
export function validateIncoming(v: unknown): Checked<AudioReply | AudioEvent> {
  const o = checkObject(v)
  if (!o.ok) return o
  const m = o.value
  if (m['type'] === 'event') {
    if (typeof m['name'] !== 'string' || !EVENT_NAMES.has(m['name'])) return bad('unknown event')
    if (!isPlain(m['data'])) return bad('bad event data')
    return { ok: true, value: m as AudioEvent }
  }
  if (m['type'] === 'reply') {
    if (!isId(m['id'])) return bad('bad id')
    if (m['ok'] === true && isPlain(m['result'])) return { ok: true, value: m as AudioReply }
    if (m['ok'] === false && typeof m['error'] === 'string' && m['error'].length <= 200) return { ok: true, value: m as AudioReply }
    return bad('bad reply')
  }
  return bad('unknown message type')
}

/** Parses and validates one JSON payload (UTF-8 bytes). */
export function parseJsonPayload(buf: Uint8Array): Checked<unknown> {
  if (buf.byteLength > MAX_JSON_BYTES) return bad('json frame too large')
  try {
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf)) }
  } catch {
    return bad('json parse error')
  }
}

export function encodeFrame(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(5 + payload.byteLength)
  new DataView(out.buffer).setUint32(0, payload.byteLength + 1, true)
  out[4] = type
  out.set(payload, 5)
  return out
}

export function encodeJson(msg: AudioMessage): Uint8Array {
  const bytes = new TextEncoder().encode(JSON.stringify(msg))
  if (bytes.byteLength > MAX_JSON_BYTES) throw new Error('json frame too large')
  return encodeFrame(FRAME_JSON, bytes)
}

export type Frame = { type: number; payload: Uint8Array }

/** Incremental frame reader. `push` returns complete frames; an oversize or unknown frame sets `error` and stops reading. */
export class FrameReader {
  private buf = new Uint8Array(0)
  error: string | null = null

  push(chunk: Uint8Array): Frame[] {
    if (this.error) return []
    const joined = new Uint8Array(this.buf.byteLength + chunk.byteLength)
    joined.set(this.buf)
    joined.set(chunk, this.buf.byteLength)
    this.buf = joined
    const frames: Frame[] = []
    while (this.buf.byteLength >= 4) {
      const len = new DataView(this.buf.buffer, this.buf.byteOffset).getUint32(0, true)
      if (len < 1) return this.fail('empty frame', frames)
      if (len - 1 > MAX_BINARY_BYTES) return this.fail('frame too large', frames)
      if (this.buf.byteLength < 4 + len) break
      const type = this.buf[4]!
      const payload = this.buf.slice(5, 4 + len)
      if (type !== FRAME_JSON && type !== FRAME_BINARY) return this.fail('unknown frame type', frames)
      if (type === FRAME_JSON && payload.byteLength > MAX_JSON_BYTES) return this.fail('json frame too large', frames)
      frames.push({ type, payload })
      this.buf = this.buf.slice(4 + len)
    }
    return frames
  }

  private fail(msg: string, frames: Frame[]): Frame[] {
    this.error = msg
    this.buf = new Uint8Array(0)
    return frames
  }
}
