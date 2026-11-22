/**
 * Live scheduled streams/recordings model (BC-markers-schedule / SF-28). Pure and Electron-free.
 *
 * - Each entry has one `executionId`: at most one authorized attempt, or an explicit missed/refused outcome.
 * - Destinations are profile id + typed server URL only — never a stream key / token.
 * - Fires always carry `userInitiated: true` from the original schedule consent; callers must pass that to Go Live /
 *   program start. A locked profile never unlocks or starts capture/network from here.
 * - Missed-run policy after the grace window: `skip` or `refuse` — both leave an explicit status, never a silent catch-up.
 * - Dark behind `liveStudio`. No cloud calendar; no always-on background service.
 */
export const LIVE_SCHEDULE_FORMAT = 1 as const
export const LIVE_SCHEDULE_CAPS = {
  maxEntries: 64,
  minGraceMs: 0,
  maxGraceMs: 60 * 60 * 1000,
  defaultGraceMs: 5 * 60 * 1000,
  idMax: 64,
  nameMax: 80,
  tzMax: 80,
  urlMax: 300
} as const

export type LiveScheduleKind = 'stream' | 'record'
export type LiveMissedRunPolicy = 'skip' | 'refuse'
export type LiveScheduleStatus = 'scheduled' | 'armed' | 'fired' | 'missed' | 'cancelled' | 'refused'

export interface LiveScheduleEntry {
  id: string
  /** Single-attempt identity. A second fire with the same id is refused. */
  executionId: string
  name: string
  kind: LiveScheduleKind
  /** Absolute UTC ms for the intended fire. */
  atMs: number
  /** IANA timezone used when the person picked the wall time (DST evidence). */
  timeZone: string
  /** Broadcast profile id — destination key lookup happens only at fire, in main. */
  profileId: string
  /** User-typed server URL snapshot (no key). Empty for record-only. */
  serverUrl: string
  /** Explicit consent recorded when the person scheduled. Always true for valid entries. */
  consent: true
  missedRunPolicy: LiveMissedRunPolicy
  status: LiveScheduleStatus
  cancelled: boolean
  /** How long after `atMs` a late wake may still attempt (then miss/refuse). */
  graceMs: number
}

export interface LiveScheduleDoc {
  formatVersion: typeof LIVE_SCHEDULE_FORMAT
  updatedAt: number
  /** Monotonic per store; save refuses when disk revision is newer than the client's base. */
  revision: number
  entries: LiveScheduleEntry[]
}

export type LiveScheduleFireDecision =
  | { action: 'wait'; remainingMs: number }
  | { action: 'fire'; executionId: string; userInitiated: true; kind: LiveScheduleKind; profileId: string; serverUrl: string }
  | { action: 'missed'; reason: string; executionId: string }
  | { action: 'refuse'; reason: string; executionId: string }
  | { action: 'noop'; reason: string }

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const CTRL = /[\u0000-\u001f\u007f]/

export function emptyLiveScheduleDoc(nowMs = Date.now()): LiveScheduleDoc {
  return { formatVersion: LIVE_SCHEDULE_FORMAT, updatedAt: nowMs, revision: 0, entries: [] }
}

export function newLiveExecutionId(seed = Date.now()): string {
  return `ex-${seed.toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Wall time in `timeZone` → UTC ms. Returns null when the local civil time falls in a DST spring-forward gap. */
export function zonedLocalToUtcMs(
  parts: { year: number; month: number; day: number; hour: number; minute: number; second?: number },
  timeZone: string
): number | null {
  const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
  const local = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second ?? 0)}`
  // Iterative guess: format a UTC instant in the zone and adjust until the civil fields match.
  let guess = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second ?? 0)
  for (let i = 0; i < 4; i++) {
    const got = formatZonedParts(guess, timeZone)
    if (!got) return null
    const asUtc = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, got.second)
    const want = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second ?? 0)
    const delta = want - asUtc
    guess += delta
    if (delta === 0) {
      const check = formatZonedParts(guess, timeZone)
      if (!check) return null
      if (
        check.year === parts.year &&
        check.month === parts.month &&
        check.day === parts.day &&
        check.hour === parts.hour &&
        check.minute === parts.minute
      ) {
        return guess
      }
      // Ambiguous fall-back hour: pick the earlier (first) occurrence by subtracting 1h once and re-check.
      const earlier = guess - 3_600_000
      const e = formatZonedParts(earlier, timeZone)
      if (
        e &&
        e.year === parts.year &&
        e.month === parts.month &&
        e.day === parts.day &&
        e.hour === parts.hour &&
        e.minute === parts.minute
      ) {
        return earlier
      }
      return guess
    }
  }
  return null
}

export function formatZonedParts(
  utcMs: number,
  timeZone: string
): { year: number; month: number; day: number; hour: number; minute: number; second: number } | null {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    })
    const bag: Record<string, string> = {}
    for (const p of dtf.formatToParts(new Date(utcMs))) {
      if (p.type !== 'literal') bag[p.type] = p.value
    }
    return {
      year: Number(bag.year),
      month: Number(bag.month),
      day: Number(bag.day),
      hour: Number(bag.hour),
      minute: Number(bag.minute),
      second: Number(bag.second)
    }
  } catch {
    return null
  }
}

export function validateLiveScheduleEntry(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return 'Invalid schedule entry.'
  const o = raw as Record<string, unknown>
  if (typeof o['id'] !== 'string' || !ID_RE.test(o['id'])) return 'Invalid schedule id.'
  if (typeof o['executionId'] !== 'string' || !ID_RE.test(o['executionId'])) return 'Invalid execution id.'
  if (typeof o['name'] !== 'string' || !o['name'].trim() || o['name'].length > LIVE_SCHEDULE_CAPS.nameMax) {
    return 'Give the schedule a name.'
  }
  if (o['kind'] !== 'stream' && o['kind'] !== 'record') return 'Choose stream or record.'
  if (typeof o['atMs'] !== 'number' || !Number.isFinite(o['atMs'])) return 'Pick a valid start time.'
  if (typeof o['timeZone'] !== 'string' || !o['timeZone'].trim() || o['timeZone'].length > LIVE_SCHEDULE_CAPS.tzMax) {
    return 'Pick a time zone.'
  }
  if (typeof o['profileId'] !== 'string' || !ID_RE.test(o['profileId'])) return 'Pick a stream profile.'
  if (typeof o['serverUrl'] !== 'string' || o['serverUrl'].length > LIVE_SCHEDULE_CAPS.urlMax) return 'Invalid server address.'
  if (CTRL.test(o['serverUrl'])) return 'The server address has hidden characters.'
  if (o['consent'] !== true) return 'Confirm you want this schedule to run.'
  if (o['missedRunPolicy'] !== 'skip' && o['missedRunPolicy'] !== 'refuse') return 'Pick a missed-run policy.'
  const statuses: LiveScheduleStatus[] = ['scheduled', 'armed', 'fired', 'missed', 'cancelled', 'refused']
  if (!statuses.includes(o['status'] as LiveScheduleStatus)) return 'Invalid schedule status.'
  if (typeof o['cancelled'] !== 'boolean') return 'Invalid schedule cancel flag.'
  if (
    typeof o['graceMs'] !== 'number' ||
    !Number.isFinite(o['graceMs']) ||
    o['graceMs'] < LIVE_SCHEDULE_CAPS.minGraceMs ||
    o['graceMs'] > LIVE_SCHEDULE_CAPS.maxGraceMs
  ) {
    return 'Invalid grace window.'
  }
  if (o['kind'] === 'stream' && !String(o['serverUrl']).trim()) return 'Type the server address for a scheduled stream.'
  return null
}

export function cleanLiveScheduleEntry(e: LiveScheduleEntry): LiveScheduleEntry {
  return {
    id: e.id,
    executionId: e.executionId,
    name: e.name.trim().slice(0, LIVE_SCHEDULE_CAPS.nameMax),
    kind: e.kind,
    atMs: Math.round(e.atMs),
    timeZone: e.timeZone.trim(),
    profileId: e.profileId,
    serverUrl: e.serverUrl.trim(),
    consent: true,
    missedRunPolicy: e.missedRunPolicy,
    status: e.status,
    cancelled: e.cancelled,
    graceMs: Math.round(e.graceMs)
  }
}

export function parseLiveScheduleDoc(raw: unknown): LiveScheduleDoc | null | { refused: 'newer-format' } {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o['formatVersion'] !== 'number') return null
  if (o['formatVersion'] > LIVE_SCHEDULE_FORMAT) return { refused: 'newer-format' }
  if (o['formatVersion'] !== LIVE_SCHEDULE_FORMAT) return null
  if (typeof o['updatedAt'] !== 'number' || !Number.isFinite(o['updatedAt'])) return null
  if (typeof o['revision'] !== 'number' || !Number.isInteger(o['revision']) || o['revision'] < 0) return null
  if (!Array.isArray(o['entries'])) return null
  if (o['entries'].length > LIVE_SCHEDULE_CAPS.maxEntries) return null
  const entries: LiveScheduleEntry[] = []
  const seen = new Set<string>()
  const exec = new Set<string>()
  for (const row of o['entries']) {
    if (validateLiveScheduleEntry(row)) return null
    const e = cleanLiveScheduleEntry(row as LiveScheduleEntry)
    if (seen.has(e.id) || exec.has(e.executionId)) return null
    seen.add(e.id)
    exec.add(e.executionId)
    entries.push(e)
  }
  return { formatVersion: LIVE_SCHEDULE_FORMAT, updatedAt: o['updatedAt'], revision: o['revision'], entries }
}

/**
 * Decides what to do for one entry at `nowMs`.
 * Locked / missing auth / duplicate terminal states never start network or capture.
 */
export function decideScheduleFire(
  entry: LiveScheduleEntry,
  nowMs: number,
  opts: { locked: boolean; hasCredential: boolean; alreadyAttempted: boolean }
): LiveScheduleFireDecision {
  if (entry.cancelled || entry.status === 'cancelled') {
    return { action: 'noop', reason: 'cancelled' }
  }
  if (entry.status === 'fired' || opts.alreadyAttempted) {
    return { action: 'noop', reason: 'already-attempted' }
  }
  if (entry.status === 'missed' || entry.status === 'refused') {
    return { action: 'noop', reason: entry.status }
  }
  if (opts.locked) {
    return { action: 'refuse', reason: 'Montage Mirage is locked.', executionId: entry.executionId }
  }
  const remaining = entry.atMs - nowMs
  if (remaining > 0) return { action: 'wait', remainingMs: remaining }
  const late = nowMs - entry.atMs
  if (late > entry.graceMs) {
    if (entry.missedRunPolicy === 'refuse') {
      return { action: 'refuse', reason: 'The scheduled start was missed.', executionId: entry.executionId }
    }
    return { action: 'missed', reason: 'The scheduled start was missed.', executionId: entry.executionId }
  }
  if (entry.kind === 'stream' && !opts.hasCredential) {
    return { action: 'refuse', reason: 'The stream key is missing or expired.', executionId: entry.executionId }
  }
  if (entry.consent !== true) {
    return { action: 'refuse', reason: 'Schedule consent is missing.', executionId: entry.executionId }
  }
  return {
    action: 'fire',
    executionId: entry.executionId,
    userInitiated: true,
    kind: entry.kind,
    profileId: entry.profileId,
    serverUrl: entry.serverUrl
  }
}

/** Apply a decision to a copy of the entry (pure). */
export function applyScheduleDecision(entry: LiveScheduleEntry, d: LiveScheduleFireDecision): LiveScheduleEntry {
  if (d.action === 'fire') return { ...entry, status: 'fired', cancelled: false }
  if (d.action === 'missed') return { ...entry, status: 'missed' }
  if (d.action === 'refuse') return { ...entry, status: 'refused' }
  if (d.action === 'noop' && d.reason === 'cancelled') return { ...entry, status: 'cancelled', cancelled: true }
  return entry
}

export function cancelLiveScheduleEntry(entry: LiveScheduleEntry): LiveScheduleEntry {
  if (entry.status === 'fired') return entry
  return { ...entry, cancelled: true, status: 'cancelled' }
}

export function upsertLiveScheduleEntry(doc: LiveScheduleDoc, entry: LiveScheduleEntry, nowMs: number): LiveScheduleDoc | { error: string } {
  const bad = validateLiveScheduleEntry(entry)
  if (bad) return { error: bad }
  const clean = cleanLiveScheduleEntry(entry)
  const others = doc.entries.filter((e) => e.id !== clean.id)
  if (others.some((e) => e.executionId === clean.executionId)) return { error: 'That execution id is already used.' }
  if (others.length + 1 > LIVE_SCHEDULE_CAPS.maxEntries) return { error: 'Too many scheduled items.' }
  return {
    formatVersion: LIVE_SCHEDULE_FORMAT,
    updatedAt: nowMs,
    revision: doc.revision + 1,
    entries: [...others, clean]
  }
}
