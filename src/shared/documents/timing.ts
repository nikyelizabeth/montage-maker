/**
 * Documents timing helpers (DOC-timing-outline): timecode links, line-level lyric cues, outline, speaking time.
 * Pure: no I/O, no clock. Reuses the SA4 `LinkMode` vocabulary from model.ts; there is no second timeline clock —
 * a timecode is just milliseconds on the target's own timeline. Syllable-level timing is deferred (line cues only).
 * Everything is derived from the document text, so protected documents stay inside the encrypted project envelope.
 */
import type { LinkMode } from './model'

export const TIMING_MAX_MS = 100 * 3_600_000 // 100 h, rejects absurd values

/** Parse `SS`, `MM:SS`, `HH:MM:SS` with optional `.mmm` (1-3 digits). Returns ms or null. */
export function parseTimecode(raw: string): number | null {
  const m = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/.exec(raw.trim()) ?? /^(\d{1,6})(?:\.(\d{1,3}))?$/.exec(raw.trim())
  if (!m) return null
  let ms: number
  if (m.length === 5) {
    const [h, mi, s, f] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3]), m[4] ? Number(m[4].padEnd(3, '0')) : 0]
    if (mi > 59 || s > 59) return null
    ms = ((h * 60 + mi) * 60 + s) * 1000 + f
  } else {
    ms = Number(m[1]) * 1000 + (m[2] ? Number(m[2].padEnd(3, '0')) : 0)
  }
  return ms <= TIMING_MAX_MS ? ms : null
}

/** `MM:SS.mmm`, or `H:MM:SS.mmm` from one hour. */
export function formatTimecode(ms: number): string {
  const t = Math.max(0, Math.min(TIMING_MAX_MS, Math.round(Number.isFinite(ms) ? ms : 0)))
  const h = Math.floor(t / 3_600_000)
  const m = Math.floor(t / 60_000) % 60
  const s = Math.floor(t / 1000) % 60
  const f = t % 1000
  const p2 = (n: number): string => String(n).padStart(2, '0')
  const head = h > 0 ? `${h}:${p2(m)}` : p2(m)
  return `${head}:${p2(s)}.${String(f).padStart(3, '0')}`
}

/** A link written in text as `[[tc:01:23.500|label]]`, `[[tc:01:23.500@pinned=3|label]]` or `@live`. */
export interface TimecodeLink {
  /** Offset of `[[` in the text and the full match length. */
  index: number
  length: number
  ms: number
  mode: LinkMode
  pinnedVersion?: number
  label: string
}

const TC_LINK = /\[\[tc:([0-9:.]+)(?:@(live|pinned|frozen)(?:=(\d{1,6}))?)?(?:\|([^\]\n]{0,120}))?\]\]/g

export function extractTimecodeLinks(text: string): TimecodeLink[] {
  const out: TimecodeLink[] = []
  for (const m of text.matchAll(TC_LINK)) {
    const ms = parseTimecode(m[1])
    if (ms === null) continue
    const mode = (m[2] as LinkMode | undefined) ?? 'live'
    const pinnedVersion = m[3] !== undefined ? Number(m[3]) : undefined
    const label = (m[4] ?? '').trim() || formatTimecode(ms)
    out.push({ index: m.index ?? 0, length: m[0].length, ms, mode, ...(pinnedVersion !== undefined ? { pinnedVersion } : {}), label })
  }
  return out
}

export function buildTimecodeLink(ms: number, label = '', mode: LinkMode = 'live', pinnedVersion?: number): string {
  const tc = formatTimecode(ms)
  const modePart = mode === 'live' ? '' : mode === 'pinned' && pinnedVersion !== undefined ? `@pinned=${pinnedVersion}` : `@${mode}`
  const clean = label.replace(/[\]\n|]/g, ' ').trim()
  return `[[tc:${tc}${modePart}${clean ? `|${clean}` : ''}]]`
}

export interface TimecodeTarget {
  /** Duration of the media / timeline the link points into; undefined = unknown (no range check). */
  durationMs?: number
  /** Saved versions of the target (SA4 pinned validation). */
  versions?: number[]
  /** Target lives in another profile or protected scope that this document may not reach. */
  blocked?: boolean
}

export type TimecodeStatus = 'ok' | 'out-of-range' | 'invalid' | 'missing-version' | 'blocked'

/** Same ordering as SA4 `linkStatus`: shape, protection boundary, version, then range. Jump only on `ok`. */
export function timecodeLinkStatus(link: TimecodeLink, target: TimecodeTarget): TimecodeStatus {
  if (link.mode === 'pinned' && link.pinnedVersion === undefined) return 'invalid'
  if (link.mode !== 'pinned' && link.pinnedVersion !== undefined) return 'invalid'
  if (target.blocked) return 'blocked'
  if (link.mode === 'pinned' && target.versions && !target.versions.includes(link.pinnedVersion as number)) return 'missing-version'
  if (target.durationMs !== undefined && link.ms > target.durationMs) return 'out-of-range'
  return 'ok'
}

/** Link whose range covers the caret offset, if any (for "jump to timecode at caret"). */
export function linkAtOffset(links: TimecodeLink[], offset: number): TimecodeLink | undefined {
  return links.find((l) => offset >= l.index && offset <= l.index + l.length)
}

// ---------------------------------------------------------------------------------------------- outline

export interface OutlineEntry {
  level: number
  title: string
  /** Offset of the heading line start, and its zero-based line number. */
  index: number
  line: number
}

const SCENE = /^(?:\d+[A-Z]?\s+)?(?:INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i

/** Markdown `#` headings (not inside code fences); for `script` text, scene headings (INT./EXT.) at level 2. */
export function buildOutline(text: string, format: 'txt' | 'markdown' | 'script' = 'markdown'): OutlineEntry[] {
  const out: OutlineEntry[] = []
  let fence = false
  let offset = 0
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    else if (!fence) {
      const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
      if (h && format !== 'txt') out.push({ level: h[1].length, title: h[2], index: offset, line: i })
      else if (format === 'script' && SCENE.test(line.trim())) out.push({ level: 2, title: line.trim(), index: offset, line: i })
    }
    offset += line.length + 1
  }
  return out
}

// ---------------------------------------------------------------------------------------------- lyrics (line cues)

export interface LyricCue {
  startMs: number
  text: string
}

const LRC_LINE = /^\[(\d{1,3}:\d{1,2}(?:\.\d{1,3})?)\]\s?(.*)$/

/** Parse LRC-style lines `[mm:ss.xx] text`; non-matching lines are ignored; result sorted by time (stable). */
export function parseLyricCues(text: string): LyricCue[] {
  const cues: LyricCue[] = []
  for (const line of text.split('\n')) {
    const m = LRC_LINE.exec(line.trimEnd())
    if (!m) continue
    const ms = parseTimecode(m[1])
    if (ms !== null) cues.push({ startMs: ms, text: m[2] })
  }
  return cues.map((c, i) => ({ c, i })).sort((a, b) => a.c.startMs - b.c.startMs || a.i - b.i).map((x) => x.c)
}

export function formatLyricCues(cues: LyricCue[]): string {
  return [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((c) => `[${formatTimecode(c.startMs).replace(/^(\d\d:\d\d\.\d\d)\d$/, '$1')}] ${c.text.replace(/\n/g, ' ')}`.trimEnd())
    .join('\n')
}

/** Cue active at `ms` (last cue whose start is <= ms), or undefined before the first cue. */
export function cueAt(cues: LyricCue[], ms: number): LyricCue | undefined {
  let found: LyricCue | undefined
  for (const c of cues) {
    if (c.startMs <= ms) found = c
    else break
  }
  return found
}

/** Replace one cue's time/text and keep the list sorted. Out-of-range index leaves the list unchanged. */
export function editLyricCue(cues: LyricCue[], index: number, patch: Partial<LyricCue>): LyricCue[] {
  if (index < 0 || index >= cues.length) return cues
  const startMs = patch.startMs !== undefined && patch.startMs >= 0 && patch.startMs <= TIMING_MAX_MS ? Math.round(patch.startMs) : cues[index].startMs
  const next = cues.map((c, i) => (i === index ? { startMs, text: patch.text ?? c.text } : c))
  return next.sort((a, b) => a.startMs - b.startMs)
}

/**
 * Patch the Nth LRC line in document text in place (preserves non-cue lines). Cue index follows
 * parseLyricCues order (sorted by time); the matching source line is the Nth valid LRC line in
 * that sorted order — we rewrite by locating the original line that produced that cue.
 */
export function patchLyricCueInText(text: string, cueIndex: number, patch: Partial<LyricCue>): string {
  const cues = parseLyricCues(text)
  if (cueIndex < 0 || cueIndex >= cues.length) return text
  const target = cues[cueIndex]
  const startMs =
    patch.startMs !== undefined && patch.startMs >= 0 && patch.startMs <= TIMING_MAX_MS ? Math.round(patch.startMs) : target.startMs
  const cueText = patch.text ?? target.text
  const stamp = formatTimecode(startMs).replace(/^(\d\d:\d\d\.\d\d)\d$/, '$1')
  const replacement = `[${stamp}] ${cueText.replace(/\n/g, ' ')}`.trimEnd()
  // Walk source lines, then map sorted cueIndex back to the original line (same order as parseLyricCues).
  const valid: { line: number; startMs: number }[] = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const m = LRC_LINE.exec(lines[i].trimEnd())
    if (!m) continue
    const ms = parseTimecode(m[1])
    if (ms === null) continue
    valid.push({ line: i, startMs: ms })
  }
  const sorted = valid
    .map((v, i) => ({ v, i }))
    .sort((a, b) => a.v.startMs - b.v.startMs || a.i - b.i)
  const src = sorted[cueIndex]?.v
  if (!src) return text
  return lines.map((line, i) => (i === src.line ? replacement : line)).join('\n')
}

// ---------------------------------------------------------------------------------------------- speaking time

export const DEFAULT_WORDS_PER_MINUTE = 150

export interface SpeakingTime {
  words: number
  wordsPerMinute: number
  /** Estimate = words / wpm; labelled an estimate in the UI (no AI, no voice model). */
  seconds: number
}

/** Counts words in prose: skips outline markers, timecode link syntax (keeps labels), LRC stamps and code fences. */
export function estimateSpeakingTime(text: string, wordsPerMinute = DEFAULT_WORDS_PER_MINUTE): SpeakingTime {
  const wpm = Number.isFinite(wordsPerMinute) && wordsPerMinute >= 40 && wordsPerMinute <= 400 ? wordsPerMinute : DEFAULT_WORDS_PER_MINUTE
  const prose = text
    .replace(/(```|~~~)[\s\S]*?(\1|$)/g, ' ')
    .replace(/\[\[tc:[0-9:.]+(?:@\w+(?:=\d+)?)?(?:\|([^\]\n]*))?\]\]/g, ' $1 ')
    .replace(/^\[\d{1,3}:\d{1,2}(?:\.\d{1,3})?\]/gm, ' ')
    .replace(/^#{1,6}\s+/gm, ' ')
  const words = (prose.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length
  return { words, wordsPerMinute: wpm, seconds: Math.round((words / wpm) * 60) }
}
