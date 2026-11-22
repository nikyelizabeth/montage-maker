import type { TextScript } from './model'

/**
 * K9 captions: a bounded speech transcript (shared/mediaIndex TranscriptSegment) becomes subtitle
 * text for the existing editable text track (a `TextScript` with timed blocks, same path as an
 * imported SRT). Pure; no Electron/Node. The transcript travels as SRT text so the operation layer
 * (undo, assistant) stays on its closed parameter types and `parseSrt` stays the one reader.
 */

export interface CaptionSegment {
  start: number
  end: number
  text: string
}

/** Longest caption line group shown at once; longer segments are split on word boundaries. */
export const CAPTION_MAX_CHARS = 84
/** Shortest a split piece may show, seconds. */
export const CAPTION_MIN_SECONDS = 0.4

const pad = (n: number, w: number): string => String(n).padStart(w, '0')

function stamp(sec: number, sep: ',' | '.'): string {
  const ms = Math.max(0, Math.round(sec * 1000))
  return `${pad(Math.floor(ms / 3_600_000), 2)}:${pad(Math.floor(ms / 60_000) % 60, 2)}:${pad(Math.floor(ms / 1000) % 60, 2)}${sep}${pad(ms % 1000, 3)}`
}

/** Splits one segment into pieces of at most `maxChars`, timed in proportion to their length. */
export function splitSegment(seg: CaptionSegment, maxChars = CAPTION_MAX_CHARS): CaptionSegment[] {
  const text = seg.text.replace(/\s+/g, ' ').trim()
  if (!text || !(seg.end > seg.start)) return []
  if (text.length <= maxChars) return [{ start: seg.start, end: seg.end, text }]
  const pieces: string[] = []
  let cur = ''
  for (const w of text.split(' ')) {
    if (cur && cur.length + 1 + w.length > maxChars) {
      pieces.push(cur)
      cur = w
    } else cur = cur ? `${cur} ${w}` : w
  }
  if (cur) pieces.push(cur)
  const total = pieces.reduce((n, p) => n + p.length, 0)
  const span = seg.end - seg.start
  let t = seg.start
  return pieces.map((p, i) => {
    const end = i === pieces.length - 1 ? seg.end : t + (span * p.length) / total
    const out = { start: t, end, text: p }
    t = end
    return out
  })
}

/** Cleaned, ordered, non-overlapping caption pieces; `offset` shifts them onto the montage timeline. */
export function captionCues(segments: readonly CaptionSegment[], offset = 0): CaptionSegment[] {
  const out: CaptionSegment[] = []
  for (const s of [...segments].sort((a, b) => a.start - b.start)) {
    for (const p of splitSegment(s)) {
      const start = p.start + offset
      const end = p.end + offset
      if (end <= 0 || end - start < 0.05) continue
      out.push({ start: Math.max(0, start), end, text: p.text })
    }
  }
  for (let i = 0; i + 1 < out.length; i++) if (out[i].end > out[i + 1].start) out[i] = { ...out[i], end: out[i + 1].start }
  return out.filter((c) => c.end - c.start >= 0.05)
}

export function toSrt(cues: readonly CaptionSegment[]): string {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${c.text}\n`).join('\n')
}

export function toVtt(cues: readonly CaptionSegment[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text}\n`).join('\n')}`
}

/** The cues of a caption/subtitle text, in seconds on the montage (block `at` + the text's `start`). */
export function scriptToCues(s: Pick<TextScript, 'blocks' | 'start' | 'perBlock' | 'gap'>): CaptionSegment[] {
  const out: CaptionSegment[] = []
  let t = 0
  for (const b of s.blocks) {
    const at = b.at ?? t
    const dur = b.duration && b.duration > 0 ? b.duration : Math.max(0.1, s.perBlock)
    out.push({ start: s.start + at, end: s.start + at + dur, text: b.text })
    t = at + dur + Math.max(0, s.gap)
  }
  return out
}

/** Where a caption text came from: the library asset, its analysis `source` (size|mtime + version), language and engine. */
export interface CaptionOrigin {
  asset: string
  source: string
  lang: string
  by: string
}

/**
 * True when the analysis the captions were made from has changed (file edited or analysed again with
 * another version): the captions stay as they are (they may be hand-corrected) and are only marked.
 */
export const captionsStale = (s: Pick<TextScript, 'captions'>, currentSource: string | null | undefined): boolean =>
  !!s.captions && !!currentSource && s.captions.source !== currentSource

/** Ids of the caption texts whose analysis changed, given the current `source` per Library asset (unknown assets are never stale). */
export function staleCaptionIds(
  scripts: readonly (Pick<TextScript, 'id' | 'captions'>)[],
  sources: Readonly<Record<string, string>>
): string[] {
  return scripts.filter((s) => s.captions && captionsStale(s, sources[s.captions.asset])).map((s) => s.id)
}
