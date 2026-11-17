/**
 * Lyric timing events on the shared montage clock (R14-lyrics / REACH-04).
 *
 * Pure list model: add / set / remove / import each return a new list plus the previous
 * list for one undo step. Persisted as optional `arrangement.lyrics` with `requires: lyrics`
 * (see migrate.ts). This module never touches Electron, disk or the audio thread.
 *
 * Soft-opt analysis assist stays unfinished until R14-analysis-NF6 patent FTO clears —
 * never auto-align from chord/tempo analysis here.
 */

/** `requires` stamp when a project stores arrangement lyric events. */
export const LYRICS_FEATURE = 'lyrics'

/** One timed lyric line (or word group) on the montage clock. */
export interface LyricEvent {
  id: string
  /** Start time in seconds on the montage clock (0..). */
  t: number
  /** Optional end in seconds; when set must be after `t`. */
  end?: number
  /** Display text (line or phrase). */
  text: string
  /** Provenance: manual edit, LRC/SRT-style import, or future analysis assist. */
  source: 'manual' | 'import' | 'analysis'
}

export const MAX_LYRIC_EVENTS = 5_000
export const LYRIC_TEXT_MAX = 500
/** Events closer than this (seconds) count as the same place for snap helpers. */
export const LYRIC_EPS = 0.001

/**
 * Soft-opt analysis assist is labelled unfinished while chord/tempo-driven align
 * is patent-flagged (R14-analysis-NF6). Manual + import remain available.
 */
export const LYRIC_ANALYSIS_ASSIST = {
  available: false,
  label: 'Analysis assist (unfinished)',
  reason:
    'Soft-opt analysis assist waits for R14-analysis-NF6 patent FTO; manual timing and LRC import are not blocked.',
} as const

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** One-line lyric text: no control characters, bounded. */
export function cleanLyricText(raw: unknown, max = LYRIC_TEXT_MAX): string {
  // eslint-disable-next-line no-control-regex
  return typeof raw === 'string'
    ? raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()
    : ''
}

export const sortedLyricEvents = (list: readonly LyricEvent[] | undefined): LyricEvent[] =>
  [...(list ?? [])].sort((a, b) => a.t - b.t || a.id.localeCompare(b.id))

export function newLyricId(list: readonly LyricEvent[] | undefined): string {
  const used = new Set((list ?? []).map((e) => e.id))
  for (let i = (list?.length ?? 0) + 1; ; i++) if (!used.has(`ly${i}`)) return `ly${i}`
}

const validSource = (s: unknown): s is LyricEvent['source'] =>
  s === 'manual' || s === 'import' || s === 'analysis'

/** Loads whatever a file holds into a clean list (bad entries dropped); undefined when empty. */
export function cleanLyricEvents(raw: unknown): LyricEvent[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: LyricEvent[] = []
  const ids = new Set<string>()
  for (const r of raw.slice(0, MAX_LYRIC_EVENTS)) {
    if (!r || typeof r !== 'object') continue
    const m = r as Record<string, unknown>
    if (typeof m.id !== 'string' || !m.id || ids.has(m.id)) continue
    if (typeof m.t !== 'number' || !Number.isFinite(m.t) || m.t < 0) continue
    const text = cleanLyricText(m.text)
    if (!text) continue
    ids.add(m.id)
    const t = round3(m.t)
    const end =
      typeof m.end === 'number' && Number.isFinite(m.end) && m.end > t ? round3(m.end) : undefined
    const source = validSource(m.source) ? m.source : 'manual'
    out.push({ id: m.id, t, ...(end !== undefined ? { end } : {}), text, source })
  }
  return out.length ? out : undefined
}

export type LyricOp =
  | { type: 'add'; t: number; text: string; end?: number; source?: LyricEvent['source']; id?: string }
  | {
      type: 'set'
      id: string
      t?: number
      end?: number | null
      text?: string
      source?: LyricEvent['source']
    }
  | { type: 'remove'; id: string }
  | { type: 'importReplace'; events: readonly LyricEvent[] }
  | { type: 'importAppend'; events: readonly LyricEvent[] }

export type LyricApply =
  | { ok: true; next: LyricEvent[]; undo: LyricEvent[]; label: string }
  | { ok: false; reason: string }

const fail = (reason: string): LyricApply => ({ ok: false, reason })

const snapshot = (list: readonly LyricEvent[] | undefined): LyricEvent[] =>
  (list ?? []).map((e) => ({ ...e }))

/**
 * Apply one lyric edit. On success, `undo` is the previous list (restore = one undo step).
 * Units: `t` / `end` are seconds on the montage clock.
 */
export function applyLyricOp(list: readonly LyricEvent[] | undefined, op: LyricOp): LyricApply {
  const prev = snapshot(list)
  if (op.type === 'add') {
    if (typeof op.t !== 'number' || !Number.isFinite(op.t) || op.t < 0) return fail('start time must be a non-negative number of seconds')
    const text = cleanLyricText(op.text)
    if (!text) return fail('lyric text is required')
    if (prev.length >= MAX_LYRIC_EVENTS) return fail(`up to ${MAX_LYRIC_EVENTS} lyric events`)
    const t = round3(op.t)
    if (op.end !== undefined) {
      if (typeof op.end !== 'number' || !Number.isFinite(op.end) || op.end <= t) return fail('end must be after start')
    }
    const source = op.source ?? 'manual'
    if (!validSource(source)) return fail('invalid lyric source')
    if (source === 'analysis' && !LYRIC_ANALYSIS_ASSIST.available) {
      return fail(`${LYRIC_ANALYSIS_ASSIST.label}: ${LYRIC_ANALYSIS_ASSIST.reason}`)
    }
    const id = op.id && !prev.some((e) => e.id === op.id) ? op.id : newLyricId(prev)
    const end = op.end !== undefined ? round3(op.end) : undefined
    const event: LyricEvent = { id, t, ...(end !== undefined ? { end } : {}), text, source }
    return { ok: true, next: [...prev, event], undo: prev, label: 'Add lyric' }
  }

  if (op.type === 'set') {
    const i = prev.findIndex((e) => e.id === op.id)
    if (i < 0) return fail('lyric event not found')
    const cur = prev[i]!
    let t = cur.t
    let end = cur.end
    let text = cur.text
    let source = cur.source
    if (op.t !== undefined) {
      if (typeof op.t !== 'number' || !Number.isFinite(op.t) || op.t < 0) return fail('start time must be a non-negative number of seconds')
      t = round3(op.t)
      // Moving a range keeps its length (same as markers).
      if (end !== undefined && op.end === undefined) {
        const len = end - cur.t
        end = round3(t + len)
      }
    }
    if (op.end === null) end = undefined
    else if (op.end !== undefined) {
      if (typeof op.end !== 'number' || !Number.isFinite(op.end) || op.end <= t) return fail('end must be after start')
      end = round3(op.end)
    }
    if (op.text !== undefined) {
      text = cleanLyricText(op.text)
      if (!text) return fail('lyric text is required')
    }
    if (op.source !== undefined) {
      if (!validSource(op.source)) return fail('invalid lyric source')
      if (op.source === 'analysis' && !LYRIC_ANALYSIS_ASSIST.available) {
        return fail(`${LYRIC_ANALYSIS_ASSIST.label}: ${LYRIC_ANALYSIS_ASSIST.reason}`)
      }
      source = op.source
    }
    const next = prev.slice()
    next[i] = { id: cur.id, t, ...(end !== undefined ? { end } : {}), text, source }
    return { ok: true, next, undo: prev, label: 'Edit lyric' }
  }

  if (op.type === 'remove') {
    if (!prev.some((e) => e.id === op.id)) return fail('lyric event not found')
    return { ok: true, next: prev.filter((e) => e.id !== op.id), undo: prev, label: 'Remove lyric' }
  }

  if (op.type === 'importReplace' || op.type === 'importAppend') {
    const cleaned = cleanLyricEvents(op.events.map((e) => ({ ...e, source: e.source === 'analysis' ? 'import' : e.source })))
    if (!cleaned?.length) return fail('no valid lyric events to import')
    if (op.type === 'importReplace') {
      return { ok: true, next: cleaned, undo: prev, label: 'Import lyrics' }
    }
    const used = new Set(prev.map((e) => e.id))
    const appended: LyricEvent[] = []
    for (const e of cleaned) {
      if (prev.length + appended.length >= MAX_LYRIC_EVENTS) break
      let id = e.id
      if (used.has(id)) {
        id = newLyricId([...prev, ...appended])
      }
      used.add(id)
      appended.push({ ...e, id, source: 'import' })
    }
    if (!appended.length) return fail('no lyric events could be appended')
    return { ok: true, next: [...prev, ...appended], undo: prev, label: 'Import lyrics' }
  }

  return fail('unknown lyric op')
}

/** Undo one successful apply by restoring its `undo` snapshot. */
export function undoLyricApply(applied: Extract<LyricApply, { ok: true }>): LyricEvent[] {
  return snapshot(applied.undo)
}

/** Times a drag or seek may snap to. */
export function lyricSnapPoints(list: readonly LyricEvent[] | undefined, skipId?: string): number[] {
  const out: number[] = []
  for (const e of list ?? []) {
    if (e.id === skipId) continue
    out.push(e.t)
    if (e.end !== undefined) out.push(e.end)
  }
  return out
}

/** `m:ss.mmm` / `h:mm:ss.mmm` (same shape as marker times). */
export function lyricTime(t: number): string {
  const ms = Math.round(Math.max(0, t) * 1000)
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const s = Math.floor((ms % 60_000) / 1000)
  const f = String(ms % 1000).padStart(3, '0')
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${f}`
    : `${m}:${String(s).padStart(2, '0')}.${f}`
}

/** Plain list for export / help samples. */
export function lyricsText(list: readonly LyricEvent[] | undefined): string {
  const lines = sortedLyricEvents(list).map(
    (e) =>
      `${lyricTime(e.t)}${e.end !== undefined ? ` -> ${lyricTime(e.end)}` : ''}  ${e.text}`,
  )
  return lines.join('\r\n') + (lines.length ? '\r\n' : '')
}

/** Parse one LRC timestamp tag `[mm:ss.xx]` or `[mm:ss.xxx]` → seconds. */
function lrcStamp(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?$/)
  if (!m) return null
  const min = Number(m[1])
  const sec = Number(m[2])
  const frac = m[3] ? Number(m[3].padEnd(3, '0').slice(0, 3)) : 0
  if (!Number.isFinite(min) || !Number.isFinite(sec) || sec >= 60) return null
  return round3(min * 60 + sec + frac / 1000)
}

/**
 * Import an LRC lyric file into timed events (source: import).
 * Enhanced/A2 tags and metadata lines (`[ti:…]`) are skipped; bad rows counted in `skipped`.
 */
export function parseLrc(text: string): { events: Omit<LyricEvent, 'id'>[]; skipped: number } {
  const body = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const events: Omit<LyricEvent, 'id'>[] = []
  let skipped = 0
  for (const line of body.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    // Metadata or id tags: [ti:…], [ar:…], [offset:…]
    if (/^\[[a-zA-Z]+:/.test(trimmed)) {
      skipped++
      continue
    }
    const tags: number[] = []
    let rest = trimmed
    for (;;) {
      const m = rest.match(/^\[(\d{1,3}:\d{2}(?:\.\d{1,3})?)\]/)
      if (!m) break
      const t = lrcStamp(m[1]!)
      if (t === null) {
        skipped++
        rest = rest.slice(m[0].length)
        continue
      }
      tags.push(t)
      rest = rest.slice(m[0].length)
    }
    const lyric = cleanLyricText(rest)
    if (!tags.length || !lyric) {
      if (trimmed) skipped++
      continue
    }
    for (const t of tags) events.push({ t, text: lyric, source: 'import' })
  }
  events.sort((a, b) => a.t - b.t)
  // Infer end from the next line start when gaps are positive.
  for (let i = 0; i < events.length - 1; i++) {
    const a = events[i]!
    const b = events[i + 1]!
    if (b.t > a.t) a.end = b.t
  }
  return { events, skipped }
}

/** Build importable LyricEvent[] (fresh ids) from parseLrc output against an existing list. */
export function eventsFromLrc(
  text: string,
  existing?: readonly LyricEvent[],
): { events: LyricEvent[]; skipped: number } {
  const { events: raw, skipped } = parseLrc(text)
  const out: LyricEvent[] = []
  let base: LyricEvent[] = [...(existing ?? [])]
  for (const e of raw.slice(0, MAX_LYRIC_EVENTS)) {
    const id = newLyricId([...base, ...out])
    out.push({ id, t: e.t, ...(e.end !== undefined ? { end: e.end } : {}), text: e.text, source: 'import' })
  }
  return { events: out, skipped }
}
