/**
 * NOTES-lyrics-follow: pure helpers for the Lyrics document in the Notes panel. The current line comes from the shared
 * `cueAt` (shared/documents/timing.ts, the same LRC line cues the Documents studio uses); "Insert current time" writes an LRC
 * stamp `[mm:ss.xx]` at the start of the caret's line. No I/O, no clock: the caller passes the playhead in milliseconds.
 * Lyric text is never logged or put in errors; these functions only return values.
 */
import { cueAt, parseLyricCues, type LyricCue } from '../../../../shared/documents/timing'

/** Latest time an LRC stamp can hold: `parseTimecode` rejects minutes above 59, so 59:59.99. */
export const LYRIC_STAMP_MAX_MS = 59 * 60_000 + 59_990

/** LRC stamp for a playhead time, rounded DOWN to hundredths so the stamped line is already current at that time. */
export function lyricStamp(ms: number): string {
  const t = Math.max(0, Math.min(LYRIC_STAMP_MAX_MS, Number.isFinite(ms) ? Math.floor(ms / 10) * 10 : 0))
  const p2 = (n: number): string => String(n).padStart(2, '0')
  return `[${p2(Math.floor(t / 60_000))}:${p2(Math.floor(t / 1000) % 60)}.${p2(Math.floor(t / 10) % 100)}]`
}

const STAMP_AT_START = /^\[\d{1,3}:\d{1,2}(?:\.\d{1,3})?\] ?/

/**
 * Stamp the line holding `caret` with the playhead time: an existing leading stamp is replaced (re-timing a line), otherwise the
 * stamp and one space are put in front. Returns the new text and where the caret goes (same place in the line's words).
 */
export function stampLyricLine(text: string, caret: number, ms: number): { text: string; caret: number } {
  const at = Math.max(0, Math.min(text.length, Number.isFinite(caret) ? Math.floor(caret) : text.length))
  const start = text.lastIndexOf('\n', at - 1) + 1
  const endNl = text.indexOf('\n', start)
  const line = text.slice(start, endNl < 0 ? text.length : endNl)
  const old = STAMP_AT_START.exec(line)?.[0] ?? ''
  const stamp = `${lyricStamp(ms)} `
  const next = text.slice(0, start) + stamp + text.slice(start + old.length)
  const inLine = at - start
  const newCaret = inLine <= old.length ? start + stamp.length : at + stamp.length - old.length
  return { text: next, caret: newCaret }
}

export interface LyricsFollowView {
  cues: LyricCue[]
  /** Index into `cues` of the line the playhead is on; -1 before the first cue or with no cues. */
  current: number
}

/** Cue lines of a lyrics text and which one is current at `ms` (via the shared `cueAt`). */
export function lyricsFollowView(text: string, ms: number): LyricsFollowView {
  const cues = parseLyricCues(text)
  const cue = cueAt(cues, Number.isFinite(ms) ? ms : 0)
  return { cues, current: cue ? cues.indexOf(cue) : -1 }
}

/** Playhead in ms from Music Studio samples (project sample rate) or the preview clock in seconds. */
export function playheadToMs(source: { samples: number; sampleRate: number } | { seconds: number }): number {
  if ('samples' in source) return source.sampleRate > 0 && Number.isFinite(source.samples) ? Math.max(0, (source.samples / source.sampleRate) * 1000) : 0
  return Number.isFinite(source.seconds) ? Math.max(0, source.seconds * 1000) : 0
}
