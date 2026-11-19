/**
 * Lyric timing events on the shared montage clock (R14-lyrics / REACH-04 / R13-CM-5).
 *
 * Pure list model: add / set / remove / import / word ops each return a new list plus the
 * previous list for one undo step. Persisted as optional `arrangement.lyrics` with
 * `requires: lyrics` (and `lyric-words` when any event has word timings — see migrate.ts).
 * This module never touches Electron, disk or the audio thread.
 *
 * Soft-opt analysis assist stays unfinished until R14-analysis-NF6 patent FTO clears —
 * never auto-align from chord/tempo analysis here. Word timing is user-initiated even /
 * syllable-weighted split only (optional snap to caller-supplied beat/marker times).
 */

/** `requires` stamp when a project stores arrangement lyric events. */
export const LYRICS_FEATURE = 'lyrics'

/**
 * `requires` stamp when any lyric event carries word timings. Separate from `lyrics` so an
 * older lyrics-aware build that would strip `words` on save cannot overwrite this file.
 */
export const LYRIC_WORDS_FEATURE = 'lyric-words'

/** One timed word (or token) inside a lyric line; times are absolute montage seconds. */
export interface LyricWord {
  /** Start time in seconds on the montage clock (>= line.t). */
  t: number
  /** Optional end in seconds; when set must be after `t`. */
  end?: number
  /** Display text for this word/token. */
  text: string
}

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
  /** Optional per-word timings (CM-5); omit when empty. Absolute montage seconds. */
  words?: LyricWord[]
}

export const MAX_LYRIC_EVENTS = 5_000
export const LYRIC_TEXT_MAX = 500
export const MAX_LYRIC_WORDS = 128
export const LYRIC_WORD_TEXT_MAX = 80
/** Events closer than this (seconds) count as the same place for snap helpers. */
export const LYRIC_EPS = 0.001

/** True when any lyric event has at least one word timing (for requires stamp). */
export function projectUsesLyricWords(
  lyrics: readonly LyricEvent[] | undefined,
): boolean {
  return !!(lyrics?.some((e) => e.words && e.words.length > 0))
}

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

/**
 * Clean word timings for one line. Drops junk, caps at MAX_LYRIC_WORDS, sorts by t.
 * Returns undefined when none remain (caller omits the field).
 */
export function cleanLyricWords(raw: unknown, line: { t: number; end?: number }): LyricWord[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const lineEnd = line.end
  const out: LyricWord[] = []
  for (const r of raw.slice(0, MAX_LYRIC_WORDS)) {
    if (!r || typeof r !== 'object') continue
    const m = r as Record<string, unknown>
    if (typeof m.t !== 'number' || !Number.isFinite(m.t)) continue
    const text = cleanLyricText(m.text, LYRIC_WORD_TEXT_MAX)
    if (!text) continue
    const t = round3(m.t)
    if (t < line.t - LYRIC_EPS) continue
    if (lineEnd !== undefined && t >= lineEnd - LYRIC_EPS) continue
    const endRaw =
      typeof m.end === 'number' && Number.isFinite(m.end) && m.end > t ? round3(m.end) : undefined
    const end =
      endRaw !== undefined && lineEnd !== undefined && endRaw > lineEnd ? round3(lineEnd) : endRaw
    out.push({ t, ...(end !== undefined ? { end } : {}), text })
  }
  out.sort((a, b) => a.t - b.t || a.text.localeCompare(b.text))
  return out.length ? out : undefined
}

const withWords = (e: Omit<LyricEvent, 'words'>, words: LyricWord[] | undefined): LyricEvent =>
  words?.length ? { ...e, words } : { ...e }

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
    const base = { id: m.id, t, ...(end !== undefined ? { end } : {}), text, source }
    const words = cleanLyricWords(m.words, { t, ...(end !== undefined ? { end } : {}) })
    out.push(withWords(base, words))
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
  | {
      type: 'splitWords'
      id: string
      mode: 'even' | 'syllable'
      /** Optional montage times (beats/markers) to snap word starts into [line.t, line.end). */
      snapBeats?: readonly number[]
    }
  | { type: 'setWords'; id: string; words: readonly LyricWord[] }
  | { type: 'clearWords'; id: string }

export type LyricApply =
  | { ok: true; next: LyricEvent[]; undo: LyricEvent[]; label: string }
  | { ok: false; reason: string }

const fail = (reason: string): LyricApply => ({ ok: false, reason })

const snapshot = (list: readonly LyricEvent[] | undefined): LyricEvent[] =>
  (list ?? []).map((e) => {
    const base = {
      id: e.id,
      t: e.t,
      ...(e.end !== undefined ? { end: e.end } : {}),
      text: e.text,
      source: e.source,
    }
    return e.words?.length
      ? { ...base, words: e.words.map((w) => ({ ...w })) }
      : base
  })

/** English-ish vowel-group syllable weight (min 1). No dictionary; patent-safe heuristic. */
export function syllableWeight(token: string): number {
  const s = token.toLowerCase().replace(/[^a-z']/g, '')
  if (!s) return 1
  const groups = s.match(/[aeiouy]+/g)
  return Math.max(1, groups?.length ?? 1)
}

const tokenizeLine = (text: string): string[] =>
  text
    .split(/\s+/)
    .map((t) => cleanLyricText(t, LYRIC_WORD_TEXT_MAX))
    .filter(Boolean)

/** Snap each start to the nearest provided beat inside [lo, hi), then force non-decreasing order. */
function snapStarts(starts: number[], lo: number, hi: number, beats: readonly number[]): number[] {
  const inRange = beats
    .filter((b) => Number.isFinite(b) && b >= lo - LYRIC_EPS && b < hi - LYRIC_EPS)
    .map(round3)
  if (!inRange.length) return starts.map(round3)
  const snapped = starts.map((s) => {
    let best = s
    let bestD = Infinity
    for (const b of inRange) {
      const d = Math.abs(b - s)
      if (d < bestD) {
        bestD = d
        best = b
      }
    }
    return round3(best)
  })
  for (let i = 1; i < snapped.length; i++) {
    if (snapped[i]! < snapped[i - 1]!) snapped[i] = snapped[i - 1]!
  }
  return snapped
}

function buildSplitWords(
  line: LyricEvent,
  mode: 'even' | 'syllable',
  snapBeats?: readonly number[],
): LyricWord[] | { ok: false; reason: string } {
  if (line.end === undefined || !(line.end > line.t)) {
    return { ok: false, reason: 'word split needs a lyric end after its start' }
  }
  const tokens = tokenizeLine(line.text)
  if (!tokens.length) return { ok: false, reason: 'lyric text has no words to split' }
  if (tokens.length > MAX_LYRIC_WORDS) {
    return { ok: false, reason: `up to ${MAX_LYRIC_WORDS} words per line` }
  }
  const lo = line.t
  const hi = line.end
  const span = hi - lo
  const weights =
    mode === 'even' ? tokens.map(() => 1) : tokens.map((tok) => syllableWeight(tok))
  const total = weights.reduce((a, b) => a + b, 0) || tokens.length
  const starts: number[] = []
  let acc = 0
  for (let i = 0; i < tokens.length; i++) {
    starts.push(round3(lo + (acc / total) * span))
    acc += weights[i]!
  }
  const snapped = snapBeats?.length ? snapStarts(starts, lo, hi, snapBeats) : starts
  const words: LyricWord[] = []
  for (let i = 0; i < tokens.length; i++) {
    const t = snapped[i]!
    const end = i + 1 < tokens.length ? snapped[i + 1]! : round3(hi)
    words.push({
      t,
      ...(end > t ? { end: round3(end) } : {}),
      text: tokens[i]!,
    })
  }
  return words
}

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
    let words = cur.words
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
    // L7: word timings are dropped only when the text really changed (a re-commit of the same text keeps the split).
    if (text !== cur.text) {
      words = undefined
    } else if (words?.length) {
      const dt = round3(t - cur.t)
      const shifted = words.map((w) => ({
        t: round3(w.t + dt),
        ...(w.end !== undefined ? { end: round3(w.end + dt) } : {}),
        text: w.text,
      }))
      words = cleanLyricWords(shifted, { t, ...(end !== undefined ? { end } : {}) })
    }
    const next = prev.slice()
    next[i] = withWords(
      { id: cur.id, t, ...(end !== undefined ? { end } : {}), text, source },
      words,
    )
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

  if (op.type === 'splitWords') {
    const i = prev.findIndex((e) => e.id === op.id)
    if (i < 0) return fail('lyric event not found')
    if (op.mode !== 'even' && op.mode !== 'syllable') return fail('split mode must be even or syllable')
    const built = buildSplitWords(prev[i]!, op.mode, op.snapBeats)
    if (!Array.isArray(built)) return fail(built.reason)
    const cur = prev[i]!
    const next = prev.slice()
    next[i] = withWords(
      { id: cur.id, t: cur.t, ...(cur.end !== undefined ? { end: cur.end } : {}), text: cur.text, source: cur.source },
      built,
    )
    return { ok: true, next, undo: prev, label: 'Split lyric words' }
  }

  if (op.type === 'setWords' || op.type === 'clearWords') {
    const i = prev.findIndex((e) => e.id === op.id)
    if (i < 0) return fail('lyric event not found')
    const cur = prev[i]!
    const words =
      op.type === 'clearWords'
        ? undefined
        : cleanLyricWords(op.words, { t: cur.t, ...(cur.end !== undefined ? { end: cur.end } : {}) })
    // L7: a setWords whose words all fall outside the line is refused (clearWords removes them on purpose).
    if (op.type === 'setWords' && !words?.length) return fail('none of the word timings fit this lyric line')
    const next = prev.slice()
    next[i] = withWords(
      { id: cur.id, t: cur.t, ...(cur.end !== undefined ? { end: cur.end } : {}), text: cur.text, source: cur.source },
      words,
    )
    return {
      ok: true,
      next,
      undo: prev,
      label: op.type === 'clearWords' || !words?.length ? 'Clear lyric words' : 'Edit lyric words',
    }
  }

  return fail('unknown lyric op')
}

/** Undo one successful apply by restoring its `undo` snapshot. */
export function undoLyricApply(applied: Extract<LyricApply, { ok: true }>): LyricEvent[] {
  return snapshot(applied.undo)
}

/** Times a drag or seek may snap to (line and word starts/ends). */
export function lyricSnapPoints(list: readonly LyricEvent[] | undefined, skipId?: string): number[] {
  const out: number[] = []
  for (const e of list ?? []) {
    if (e.id === skipId) continue
    out.push(e.t)
    if (e.end !== undefined) out.push(e.end)
    for (const w of e.words ?? []) {
      out.push(w.t)
      if (w.end !== undefined) out.push(w.end)
    }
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
