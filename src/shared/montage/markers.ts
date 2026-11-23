/**
 * Project timeline markers (K10): a point (or a range) on the montage clock with a name, a colour and a note.
 * Saved in `arrangement.markers`, edited only through the `marker.*` operations, exported as MP4/MKV chapters
 * and as a CSV or text list. Old projects have none.
 */
import { FPS, framesToTimecode, fpsToRational, isDropFrameRate, type Fps } from '../music/timebase'

export interface Marker {
  id: string
  /** Seconds on the montage clock. */
  t: number
  /** Optional end of a range (seconds, after `t`). */
  end?: number
  name: string
  /** `#rrggbb`. */
  color: string
  note?: string
  /** POST-SFX: id of the spotting link placed from this marker (additive; the link list is the authority). */
  sfx?: string
}

export const MAX_MARKERS = 500
export const MARKER_NAME_MAX = 120
export const MARKER_NOTE_MAX = 1000
export const MARKER_DEFAULT_COLOR = '#f5a524'
export const MARKER_COLORS: readonly string[] = ['#f5a524', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#9ca3af']
/** Friendly names for the palette (cue lists / client notes); unknown hex stays as hex. */
export const MARKER_COLOR_NAMES: Readonly<Record<string, string>> = {
  '#f5a524': 'Amber',
  '#ef4444': 'Red',
  '#22c55e': 'Green',
  '#3b82f6': 'Blue',
  '#a855f7': 'Purple',
  '#ec4899': 'Pink',
  '#14b8a6': 'Teal',
  '#9ca3af': 'Gray'
}
/** Markers closer than this (seconds) count as the same place. */
export const MARKER_EPS = 0.001
/** UTF-8 BOM so Excel opens CSV as Unicode. */
export const CSV_UTF8_BOM = '\uFEFF'

/** Options for cue-list / client-notes export (CE-marker-export). */
export interface MarkerExportOptions {
  /** Project frame rate (float). Used with optional `fpsRational`. Defaults to 30. */
  fps?: number
  /** Preferred rational rate when the project stores one. */
  fpsRational?: { num: number; den: number } | null
  /**
   * Drop-frame labels for 29.97 / 59.94. Default: on when the rate supports drop-frame.
   * Ignored for other rates.
   */
  dropFrame?: boolean
  /** Keep only markers of this colour (`#rrggbb`, case-insensitive). */
  color?: string
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000
export const markerHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

/** One-line text: no control characters, bounded. */
export function cleanMarkerText(raw: unknown, max: number): string {
  // eslint-disable-next-line no-control-regex
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : ''
}

export const sortedMarkers = (list: readonly Marker[] | undefined): Marker[] => [...(list ?? [])].sort((a, b) => a.t - b.t || a.id.localeCompare(b.id))

export function newMarkerId(list: readonly Marker[] | undefined): string {
  const used = new Set((list ?? []).map((m) => m.id))
  for (let i = (list?.length ?? 0) + 1; ; i++) if (!used.has(`mk${i}`)) return `mk${i}`
}

/** Loads whatever a file holds into a clean list (bad entries dropped); undefined when there is nothing. */
export function cleanMarkers(raw: unknown): Marker[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: Marker[] = []
  const ids = new Set<string>()
  for (const r of raw.slice(0, MAX_MARKERS)) {
    if (!r || typeof r !== 'object') continue
    const m = r as Record<string, unknown>
    if (typeof m.id !== 'string' || !m.id || ids.has(m.id) || typeof m.t !== 'number' || !Number.isFinite(m.t) || m.t < 0) continue
    ids.add(m.id)
    const t = round3(m.t)
    const end = typeof m.end === 'number' && Number.isFinite(m.end) && m.end > t ? round3(m.end) : undefined
    const note = cleanMarkerText(m.note, MARKER_NOTE_MAX)
    out.push({ id: m.id, t, ...(end !== undefined ? { end } : {}), name: cleanMarkerText(m.name, MARKER_NAME_MAX), color: markerHex(m.color) ? m.color.toLowerCase() : MARKER_DEFAULT_COLOR, ...(note ? { note } : {}), ...(typeof m.sfx === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(m.sfx) ? { sfx: m.sfx } : {}) })
  }
  return out.length ? out : undefined
}

/** The next marker after `t` (or null), by start time. */
export function nextMarker(list: readonly Marker[] | undefined, t: number): Marker | null {
  return sortedMarkers(list).find((m) => m.t > t + 0.005) ?? null
}
export function previousMarker(list: readonly Marker[] | undefined, t: number): Marker | null {
  return sortedMarkers(list).reverse().find((m) => m.t < t - 0.005) ?? null
}

/** Times a drag or a seek may snap to: every marker's start and end. */
export function markerSnapPoints(list: readonly Marker[] | undefined, skipId?: string): number[] {
  const out: number[] = []
  for (const m of list ?? []) {
    if (m.id === skipId) continue
    out.push(m.t)
    if (m.end !== undefined) out.push(m.end)
  }
  return out
}

/** The nearest of `points` within `tol` seconds of `t`, else `t`. */
export function snapTime(t: number, points: readonly number[], tol: number): number {
  let best = t
  let d = tol
  for (const p of points) {
    const e = Math.abs(p - t)
    if (e <= d) {
      d = e
      best = p
    }
  }
  return best
}

/** `h:mm:ss.mmm` / `m:ss.mmm`. */
export function markerTime(t: number): string {
  const ms = Math.round(Math.max(0, t) * 1000)
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const s = Math.floor((ms % 60_000) / 1000)
  const f = String(ms % 1000).padStart(3, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${f}` : `${m}:${String(s).padStart(2, '0')}.${f}`
}

/** Palette name for a marker colour, or the hex when unknown. */
export function markerColorName(hex: string): string {
  const key = typeof hex === 'string' ? hex.toLowerCase() : ''
  return MARKER_COLOR_NAMES[key] ?? (markerHex(hex) ? hex.toLowerCase() : String(hex ?? ''))
}

/** Rational fps for marker timecode (same rules as burn-in). */
export function markerExportFps(opts?: MarkerExportOptions): Fps {
  const rational = opts?.fpsRational
  if (rational && rational.num > 0 && rational.den > 0) return { num: rational.num, den: rational.den }
  const fps = opts?.fps
  if (typeof fps === 'number' && Number.isFinite(fps) && fps > 0) return fpsToRational(fps) ?? FPS['30']
  return FPS['30']
}

/** Drop-frame when the rate supports it and the caller did not turn it off. */
export function markerExportDropFrame(fps: Fps, opts?: MarkerExportOptions): boolean {
  if (!isDropFrameRate(fps)) return false
  return opts?.dropFrame !== false
}

/** Floor seconds → frame index at `fps`. */
export function secondsToMarkerFrame(t: number, fps: Fps): number {
  return Math.max(0, Math.floor((Math.max(0, t) * fps.num) / fps.den + 1e-9))
}

/** HH:MM:SS:FF (semicolon before FF when drop-frame). */
export function markerTimecode(t: number, fps: Fps, dropFrame: boolean): string {
  return framesToTimecode(secondsToMarkerFrame(t, fps), fps, dropFrame)
}

/** Markers matching an optional colour filter (hex, case-insensitive). */
export function filterMarkersByColor(list: readonly Marker[] | undefined, color?: string): Marker[] {
  const sorted = sortedMarkers(list)
  if (!color || !markerHex(color)) return sorted
  const want = color.toLowerCase()
  return sorted.filter((m) => m.color === want)
}

/** One CSV field (markers + edit index): formula-injection guard and quoting. */
export const csvCell = (s: string): string => {
  // Spreadsheets run text that starts with = + - @ as a formula: keep it text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const CSV_HEADER =
  'Name,Start (s),End (s),Duration (s),Start,End,Start TC,End TC,Colour,Colour name,Note'

/**
 * Excel-safe UTF-8 CSV (BOM + CRLF): cue list with seconds, clock, project timecode,
 * range end/duration, colour hex + name, and notes. Optional colour filter via `opts.color`.
 */
export function markersCsv(list: readonly Marker[] | undefined, opts?: MarkerExportOptions): string {
  const fps = markerExportFps(opts)
  const df = markerExportDropFrame(fps, opts)
  const rows = [CSV_HEADER]
  for (const m of filterMarkersByColor(list, opts?.color)) {
    const dur = m.end !== undefined ? Math.max(0, m.end - m.t) : undefined
    rows.push(
      [
        csvCell(m.name),
        m.t.toFixed(3),
        m.end !== undefined ? m.end.toFixed(3) : '',
        dur !== undefined ? dur.toFixed(3) : '',
        markerTime(m.t),
        m.end !== undefined ? markerTime(m.end) : '',
        markerTimecode(m.t, fps, df),
        m.end !== undefined ? markerTimecode(m.end, fps, df) : '',
        m.color,
        csvCell(markerColorName(m.color)),
        csvCell(m.note ?? '')
      ].join(',')
    )
  }
  return CSV_UTF8_BOM + rows.join('\r\n') + '\r\n'
}

/** Plain cue list, one marker per line: `0:12.500  Name (note)`; a range shows `-> end`. */
export function markersText(list: readonly Marker[] | undefined, opts?: MarkerExportOptions): string {
  const lines = filterMarkersByColor(list, opts?.color).map(
    (m) =>
      `${markerTime(m.t)}${m.end !== undefined ? ` -> ${markerTime(m.end)}` : ''}  ${m.name || 'Marker'}${m.note ? ` (${m.note.replace(/\s+/g, ' ')})` : ''}`
  )
  return lines.join('\r\n') + (lines.length ? '\r\n' : '')
}

/**
 * Client-notes layout: project timecode, colour name, title and note on following lines.
 * For sharing a review list with clients (not a machine cue sheet).
 */
export function markersClientNotes(list: readonly Marker[] | undefined, opts?: MarkerExportOptions): string {
  const fps = markerExportFps(opts)
  const df = markerExportDropFrame(fps, opts)
  const markers = filterMarkersByColor(list, opts?.color)
  if (!markers.length) return ''
  const blocks = markers.map((m) => {
    const start = markerTimecode(m.t, fps, df)
    const range = m.end !== undefined ? `${start} → ${markerTimecode(m.end, fps, df)}` : start
    const title = `${range}  ${m.name || 'Marker'}  [${markerColorName(m.color)}]`
    const note = m.note?.replace(/\s+/g, ' ').trim()
    return note ? `${title}\r\n${note}` : title
  })
  return `Client notes\r\n============\r\n\r\n${blocks.join('\r\n\r\n')}\r\n`
}

/**
 * Chapters of the exported file as FFmpeg `ffmetadata` (milliseconds). A marker starts a chapter that runs to its own
 * end (a range) or to the next marker, or the end of the file. `from`/`length` are the exported span of the montage
 * (a range export): markers move back by `from`, those outside are dropped and the rest are clamped.
 * Returns null when there is no chapter to write.
 */
export function chapterMetadata(list: readonly Marker[] | undefined, from: number, length: number): string | null {
  const sorted = sortedMarkers(list)
  const chapters: { s: number; e: number; title: string }[] = []
  const lenMs = Math.round(length * 1000)
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i]
    const s = Math.round((m.t - from) * 1000)
    if (s >= lenMs) continue
    const nextStart = sorted.slice(i + 1).find((n) => n.t > m.t + MARKER_EPS)
    const e = Math.min(lenMs, Math.round(((m.end ?? nextStart?.t ?? from + length) - from) * 1000))
    if (e <= 0) continue
    const start = Math.max(0, s)
    if (e <= start) continue
    chapters.push({ s: start, e, title: m.name || 'Marker' })
  }
  if (!chapters.length) return null
  const esc = (t: string): string => t.replace(/[=;#\\\n\r]/g, (c) => (c === '\n' || c === '\r' ? ' ' : `\\${c}`))
  return ';FFMETADATA1\n' + chapters.map((c) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${c.s}\nEND=${c.e}\ntitle=${esc(c.title)}\n`).join('')
}

/**
 * YouTube description chapter lines: `0:00 Title` (or `0:00:00` when ≥ 1 h). Uses each marker's start `t`.
 * Platform rules we document (not enforced as a hard refuse — the text is still produced):
 * - first chapter at 0:00
 * - at least three chapters
 * - neighbouring starts at least 10 seconds apart
 */
export const YOUTUBE_CHAPTER_MIN_GAP = 10
export const YOUTUBE_CHAPTER_MIN_COUNT = 3

/** `m:ss` or `h:mm:ss` with no fractional seconds (YouTube description style). */
export function youtubeChapterClock(t: number): string {
  const s = Math.max(0, Math.floor(t + 1e-9))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  return `${m}:${String(sec).padStart(2, '0')}`
}

export interface YoutubeChapterCheck {
  /** Description body (one chapter per line, CRLF). Empty when there are no markers. */
  text: string
  /** True when first / count / 10 s gap rules are all met. */
  ok: boolean
  /** Human reasons when `ok` is false (for UI tips / help). */
  warnings: string[]
}

/** Builds YouTube description chapter text and reports the documented rules. */
export function youtubeChapterText(list: readonly Marker[] | undefined): YoutubeChapterCheck {
  const sorted = sortedMarkers(list)
  const warnings: string[] = []
  if (!sorted.length) return { text: '', ok: false, warnings: ['Add at least three markers (first at 0:00) to use as chapters.'] }
  if (sorted[0].t > MARKER_EPS) warnings.push('The first chapter should start at 0:00.')
  if (sorted.length < YOUTUBE_CHAPTER_MIN_COUNT) warnings.push(`Add at least ${YOUTUBE_CHAPTER_MIN_COUNT} chapters.`)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].t - sorted[i - 1].t + 1e-9 < YOUTUBE_CHAPTER_MIN_GAP) {
      warnings.push(`Keep at least ${YOUTUBE_CHAPTER_MIN_GAP} seconds between chapters.`)
      break
    }
  }
  const lines = sorted.map((m) => `${youtubeChapterClock(m.t)} ${m.name || 'Marker'}`)
  return { text: lines.join('\r\n') + '\r\n', ok: warnings.length === 0, warnings }
}
