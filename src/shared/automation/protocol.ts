/**
 * Local automation protocol (JSON lines over a Windows named pipe). One request object per line, one response object per line.
 * Pure parsing and limits; no I/O. Documented in docs/automation/PROTOCOL.md.
 */

export const MAX_LINE_BYTES = 16 * 1024
export const MAX_TOKEN_CHARS = 128
export const MAX_ID_CHARS = 64
/** Requests per second per connection before `rate-limited`. */
export const RATE_PER_SECOND = 20

export type AutomationOp = 'ping' | 'list' | 'state' | 'run' | 'screenshot'
const OPS: readonly string[] = ['ping', 'list', 'state', 'run', 'screenshot']

export interface AutomationRequest {
  /** Echoed back in the response so a client can match replies. */
  id: string
  token: string
  op: AutomationOp
  /** `run`: command id. */
  command?: string
  /** `run`: params for the command (phase 1 commands take none, so this must be absent or `{}`). */
  params?: Record<string, never>
  /** `run`: set true to allow a destructive command. */
  destructive?: boolean
}

export type ErrorCode =
  | 'bad-request'
  | 'too-large'
  | 'unauthorized'
  | 'forbidden-scope'
  | 'destructive-flag-required'
  | 'unknown-command'
  | 'command-not-exposed'
  | 'locked'
  | 'disabled'
  | 'rate-limited'
  | 'unavailable'

export type AutomationResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: { code: ErrorCode; message: string } }

export function fail(id: string, code: ErrorCode, message: string): AutomationResponse {
  return { id, ok: false, error: { code, message } }
}

export type ParseResult = { ok: true; request: AutomationRequest } | { ok: false; id: string; code: ErrorCode; message: string }

const COMMAND_ID = /^[a-z][A-Za-z]*\.[a-z][A-Za-z]*$/

/** Strict parse: unknown keys, wrong types, oversized lines and bad ids are rejected, never coerced. */
export function parseRequest(line: string): ParseResult {
  const bad = (message: string, id = '', code: ErrorCode = 'bad-request'): ParseResult => ({ ok: false, id, code, message })
  if (new TextEncoder().encode(line).length > MAX_LINE_BYTES) return bad('Request is too large', '', 'too-large')
  let raw: unknown
  try {
    raw = JSON.parse(line)
  } catch {
    return bad('Request is not valid JSON')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('Request must be an object')
  const o = raw as Record<string, unknown>
  const id = typeof o['id'] === 'string' && o['id'].length <= MAX_ID_CHARS ? (o['id'] as string) : ''
  if (id === '') return bad('"id" must be a non-empty string of at most 64 characters')
  const allowed = new Set(['id', 'token', 'op', 'command', 'params', 'destructive'])
  for (const k of Object.keys(o)) if (!allowed.has(k)) return bad(`Unknown field "${k.slice(0, 20)}"`, id)
  const token = o['token']
  if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_CHARS) return bad('"token" is required', id, 'unauthorized')
  const op = o['op']
  if (typeof op !== 'string' || !OPS.includes(op)) return bad('"op" must be ping, list, state, run or screenshot', id)
  const request: AutomationRequest = { id, token, op: op as AutomationOp }
  if (o['command'] !== undefined) {
    if (typeof o['command'] !== 'string' || !COMMAND_ID.test(o['command'])) return bad('"command" must be a command id', id)
    request.command = o['command']
  }
  if (o['params'] !== undefined) {
    const p = o['params']
    if (typeof p !== 'object' || p === null || Array.isArray(p) || Object.keys(p).length > 0) return bad('This command takes no params', id)
    request.params = {}
  }
  if (o['destructive'] !== undefined) {
    if (typeof o['destructive'] !== 'boolean') return bad('"destructive" must be true or false', id)
    request.destructive = o['destructive']
  }
  if (op === 'run' && request.command === undefined) return bad('"command" is required for run', id)
  return { ok: true, request }
}

/** Token bucket: at most `perSecond` requests per rolling second. */
export class RateLimiter {
  private stamps: number[] = []
  private readonly perSecond: number
  constructor(perSecond: number = RATE_PER_SECOND) {
    this.perSecond = perSecond
  }
  allow(now: number): boolean {
    this.stamps = this.stamps.filter((t) => now - t < 1000)
    if (this.stamps.length >= this.perSecond) return false
    this.stamps.push(now)
    return true
  }
}
