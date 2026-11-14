import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { writeAtomic } from './atomic'
import { sealJson, subKey, unsealJson, type BufferKey } from './crypto'

/**
 * The security log: what happened to the app lock, in time order. Entries come from a fixed vocabulary and hold
 * no secrets, file names, project names or paths. The log file is encrypted under a subkey of the app key; while
 * the app is locked, events go to a small pending list sealed with the Windows account and are merged at the next
 * real unlock.
 */
export type LogKind =
  | 'unlock' | 'unlock-failed' | 'lock' | 'auto-lock' | 'sleep-lock' | 'settings-unlock' | 'settings-unlock-failed'
  | 'pin-disabled' | 'pin-restored' | 'credential-changed' | 'policy-changed' | 'recovery-used' | 'decoy-used'
  | 'area-locked' | 'area-unlocked' | 'section-unlocked' | 'reveal' | 'log-cleared' | 'migrated' | 'dropped'
  | 'model-download' | 'model-verified' | 'model-removed' | 'index-worker-start' | 'index-worker-kill'
  | 'assistant-start' | 'assistant-end' | 'ops-assistant' | 'ops-index' | 'cloud-consent'

export type LogMethod = 'pin' | 'password' | 'master' | 'recovery' | 'questions'

export interface LogEntry {
  t: number
  kind: LogKind
  method?: LogMethod
  /** A short word from a fixed vocabulary (e.g. "library", "jobs"); never free text. */
  detail?: string
  /** How many identical events this entry stands for. */
  n?: number
}

export const LOG_DAYS = 90
export const LOG_MAX = 1000
export const PENDING_MAX = 200
const PROTECTED: LogKind[] = ['decoy-used', 'pin-disabled', 'recovery-used', 'migrated']

const KINDS = new Set<string>([
  'unlock', 'unlock-failed', 'lock', 'auto-lock', 'sleep-lock', 'settings-unlock', 'settings-unlock-failed', 'pin-disabled', 'pin-restored',
  'credential-changed', 'policy-changed', 'recovery-used', 'decoy-used', 'area-locked', 'area-unlocked', 'section-unlocked', 'reveal', 'log-cleared',
  'migrated', 'dropped', 'model-download', 'model-verified', 'model-removed', 'index-worker-start', 'index-worker-kill',
  'assistant-start', 'assistant-end', 'ops-assistant', 'ops-index', 'cloud-consent'
])

/** AI events can repeat fast (an index worker restarting, many batches): identical ones within the window fold into one counted entry. */
export const RATE_LIMITED: readonly LogKind[] = [
  'model-download', 'model-verified', 'model-removed', 'index-worker-start', 'index-worker-kill',
  'assistant-start', 'assistant-end', 'ops-assistant', 'ops-index', 'cloud-consent'
]
export const RATE_WINDOW_MS = 60_000
const METHODS = new Set<string>(['pin', 'password', 'master', 'recovery', 'questions'])

/** Only vocabulary survives: unknown kinds are dropped, details are reduced to lowercase words. */
export function cleanEntry(e: Partial<LogEntry> | null | undefined): LogEntry | null {
  if (!e || typeof e.kind !== 'string' || !KINDS.has(e.kind) || typeof e.t !== 'number' || !Number.isFinite(e.t)) return null
  const out: LogEntry = { t: Math.floor(e.t), kind: e.kind as LogKind }
  if (typeof e.method === 'string' && METHODS.has(e.method)) out.method = e.method as LogMethod
  if (typeof e.detail === 'string' && /^[a-z][a-z-]{0,23}$/.test(e.detail)) out.detail = e.detail
  if (typeof e.n === 'number' && e.n > 1 && e.n < 1e6) out.n = Math.floor(e.n)
  return out
}

const sameEvent = (a: LogEntry, b: LogEntry): boolean => a.kind === b.kind && a.method === b.method && a.detail === b.detail

/** Drops entries older than 90 days and beyond 1000, oldest first. */
export function prune(list: LogEntry[], now: number): LogEntry[] {
  const keep = list.filter((e) => now - e.t <= LOG_DAYS * 86_400_000)
  return keep.length > LOG_MAX ? keep.slice(keep.length - LOG_MAX) : keep
}

export function append(list: LogEntry[], e: LogEntry, now: number): LogEntry[] {
  const last = list[list.length - 1]
  if (last && RATE_LIMITED.includes(e.kind) && sameEvent(last, e) && e.t - last.t >= 0 && e.t - last.t < RATE_WINDOW_MS) {
    return prune([...list.slice(0, -1), { ...last, t: e.t, n: (last.n ?? 1) + (e.n ?? 1) }], now)
  }
  return prune([...list, e], now)
}

/**
 * Adds to the pending list. Runs of the same failed attempt are folded into one counted entry; when full, counted
 * failures are dropped first and a decoy, disable, recovery or migration event is never evicted by a flood.
 */
export function addPending(list: LogEntry[], e: LogEntry): LogEntry[] {
  const last = list[list.length - 1]
  let out = list
  if (last && sameEvent(last, e) && (e.kind === 'unlock-failed' || e.kind === 'settings-unlock-failed' || RATE_LIMITED.includes(e.kind))) {
    out = [...list.slice(0, -1), { ...last, t: e.t, n: (last.n ?? 1) + (e.n ?? 1) }]
  } else out = [...list, e]
  if (out.length <= PENDING_MAX) return out
  const i = out.findIndex((x) => !PROTECTED.includes(x.kind) && x.kind !== 'dropped')
  const dropped = i >= 0 ? out[i]!.n ?? 1 : 1
  const rest = i >= 0 ? [...out.slice(0, i), ...out.slice(i + 1)] : out.slice(1)
  const d = rest.find((x) => x.kind === 'dropped')
  if (d) d.n = (d.n ?? 1) + dropped
  else rest.unshift({ t: rest[0]?.t ?? e.t, kind: 'dropped', n: dropped })
  return rest
}

/** Merges pending events into the log in time order, without duplicating an event already there (a crash during a merge is safe). */
export function merge(log: LogEntry[], pending: LogEntry[], now: number): LogEntry[] {
  const key = (x: LogEntry): string => `${x.t}|${x.kind}|${x.method ?? ''}|${x.detail ?? ''}|${x.n ?? 1}`
  const have = new Set(log.map(key))
  const add = pending.filter((p) => !have.has(key(p)))
  return prune([...log, ...add].sort((a, b) => a.t - b.t), now)
}

/** Failed unlock attempts after the given time, for the "since you last unlocked" line. */
export const countFailures = (list: LogEntry[]): number => list.reduce((n, e) => (e.kind === 'unlock-failed' ? n + (e.n ?? 1) : n), 0)

const AAD = Buffer.from('mm:seclog:v1')

export function sealLog(dataKey: BufferKey, list: LogEntry[]): Buffer {
  const key = subKey(dataKey, 'seclog')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, iv)
  c.setAAD(AAD)
  const body = Buffer.concat([c.update(Buffer.from(JSON.stringify(list), 'utf8')), c.final()])
  key.fill(0)
  return Buffer.concat([iv, c.getAuthTag(), body])
}

export function openLog(dataKey: BufferKey, buf: Buffer): LogEntry[] | null {
  try {
    const key = subKey(dataKey, 'seclog')
    const d = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12))
    d.setAAD(AAD)
    d.setAuthTag(buf.subarray(12, 28))
    key.fill(0)
    const parsed = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8')) as unknown
    return Array.isArray(parsed) ? parsed.map((e) => cleanEntry(e as LogEntry)).filter((e): e is LogEntry => !!e) : null
  } catch {
    return null
  }
}

export async function readLogFile(file: string, dataKey: BufferKey): Promise<LogEntry[]> {
  const buf = await readFile(file).catch(() => null)
  return (buf && openLog(dataKey, buf)) || []
}

export const writeLogFile = (file: string, dataKey: BufferKey, list: LogEntry[]): Promise<void> => writeAtomic(file, sealLog(dataKey, list))

/** Writes a log already sealed by `sealLog` (sealed synchronously while a handle was still live). */
export const writeSealedLog = (file: string, sealed: Buffer): Promise<void> => writeAtomic(file, sealed)

export async function readPendingFile(file: string): Promise<LogEntry[]> {
  const buf = await readFile(file).catch(() => null)
  if (!buf) return []
  try {
    const v = unsealJson<unknown>(buf)
    return Array.isArray(v) ? v.map((e) => cleanEntry(e as LogEntry)).filter((e): e is LogEntry => !!e) : []
  } catch {
    return []
  }
}

export const writePendingFile = (file: string, list: LogEntry[]): Promise<void> => writeAtomic(file, sealJson(list))

export const removeFile = (file: string): Promise<void> => rm(file, { force: true })
