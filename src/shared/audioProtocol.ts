/**
 * Audio service protocol (ADR docs/spec/2026-11-04-daw-engine-adr.md §4). Source of truth for TypeScript; the native
 * service validates the same rules. Frames: 4-byte little-endian length of (type byte + payload), 1 type byte
 * (0 = JSON control message, 1 = binary PCM, reserved), payload. Pure: no Node or Electron imports.
 */
import { isBackendId, validateChoice, type BackendId, type DeviceChoice } from './audioDevices'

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

export type AudioReply =
  | { type: 'reply'; id: number; ok: true; result: Record<string, unknown> }
  | { type: 'reply'; id: number; ok: false; error: string }

export type AudioEvent = { type: 'event'; name: 'state' | 'meters' | 'deviceState'; data: Record<string, unknown> }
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
  debugUnplug: ['plugged']
}
const EVENT_NAMES = new Set(['state', 'meters', 'deviceState'])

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
