/**
 * Text-based editing (CA-text-edit / NF-2). Pure helpers: transcript words, filler / silence candidates, and a
 * cut plan that splits clips at source-time boundaries and ripple-removes the inner pieces through the ordinary
 * montage ops (`splitClip`, `rippleRemove`). Callers wrap `cutSourceRanges` in ONE `store.edit` (one undo step).
 * Transcript segments carry no word timing, so word times are an even split of the segment (honest estimate).
 */
import { locate, splitClip, type ClipRef } from './edit'
import type { Arrangement } from './model'
import { rippleRemove } from './ripple'
import { clipSpeed } from './speed'
import type { MediaItem } from '../types'
import type { TranscriptSegment } from '../mediaIndex'

export interface TranscriptWord {
  /** Index in the word list. */
  i: number
  start: number
  end: number
  text: string
  /** Index of the transcript segment it came from. */
  seg: number
}

export type CandidateKind = 'filler' | 'silence'
export interface CutCandidate {
  id: string
  kind: CandidateKind
  start: number
  end: number
  /** The filler word, or "pause 1.2 s". */
  label: string
}

/** Single-word fillers only (never rewrites meaning; the person reviews every one). */
export const FILLER_WORDS: ReadonlySet<string> = new Set(['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'ah', 'hmm', 'mm', 'mhm'])
export const MIN_SILENCE = 0.8

/** Words of a transcript with times spread evenly across each segment. */
export function transcriptWords(segments: readonly TranscriptSegment[]): TranscriptWord[] {
  const out: TranscriptWord[] = []
  segments.forEach((s, seg) => {
    const parts = s.text.split(/\s+/).filter(Boolean)
    if (!parts.length || !(s.end > s.start)) return
    const step = (s.end - s.start) / parts.length
    parts.forEach((text, k) => out.push({ i: out.length, start: s.start + k * step, end: s.start + (k + 1) * step, text, seg }))
  })
  return out
}

const bare = (w: string): string => w.toLowerCase().replace(/[^a-z']/g, '')

/** Filler words and long gaps between segments, in time order. Candidates only; nothing is removed here. */
export function findCandidates(words: readonly TranscriptWord[], segments: readonly TranscriptSegment[], minSilence = MIN_SILENCE): CutCandidate[] {
  const out: CutCandidate[] = []
  for (const w of words) {
    if (FILLER_WORDS.has(bare(w.text))) out.push({ id: `f${w.i}`, kind: 'filler', start: w.start, end: w.end, label: w.text.replace(/[^\w']/g, '') })
  }
  for (let k = 1; k < segments.length; k++) {
    const gap = segments[k].start - segments[k - 1].end
    if (gap >= minSilence) out.push({ id: `s${k}`, kind: 'silence', start: segments[k - 1].end, end: segments[k].start, label: `pause ${gap.toFixed(1)} s` })
  }
  return out.sort((a, b) => a.start - b.start)
}

/** Index of the word playing at source time `t` (the last word starting at or before it), or -1. */
export function wordAt(words: readonly TranscriptWord[], t: number): number {
  let lo = 0
  let hi = words.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (words[mid].start <= t) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans >= 0 && t <= words[ans].end + 1e-6 ? ans : -1
}

/** Montage time where source second `t` of `sourceId` first plays (plain clips only), or null when no clip plays it. */
export function sourceToMontage(a: Arrangement, sourceId: string, t: number): number | null {
  for (const scene of a.scenes)
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      for (const c of panel.clips) {
        if (c.sourceId !== sourceId || c.freeze || c.reverse || clipSpeed(c) !== 1) continue
        const lo = c.in ?? 0
        if (t >= lo - 1e-6 && t <= lo + c.duration - c.hold + 1e-6) return scene.start - panel.offset + c.start + (t - lo)
      }
    }
  return null
}

/** The source second of `sourceId` playing at montage time `m` (plain clips only), or null. */
export function montageToSource(a: Arrangement, sourceId: string, m: number): number | null {
  for (const scene of a.scenes)
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      for (const c of panel.clips) {
        if (c.sourceId !== sourceId || c.freeze || c.reverse || clipSpeed(c) !== 1) continue
        const at = m - (scene.start - panel.offset + c.start)
        if (at >= -1e-6 && at < c.duration - c.hold) return (c.in ?? 0) + at
      }
    }
  return null
}

/** Merged, sorted, non-overlapping source ranges. */
export function mergeRanges(ranges: readonly { start: number; end: number }[]): { start: number; end: number }[] {
  const s = ranges.filter((r) => r.end > r.start).map((r) => ({ ...r })).sort((a, b) => a.start - b.start)
  const out: { start: number; end: number }[] = []
  for (const r of s) {
    const last = out[out.length - 1]
    if (last && r.start <= last.end + 1e-6) last.end = Math.max(last.end, r.end)
    else out.push(r)
  }
  return out
}

export interface CutResult {
  /** Clip pieces removed. */
  removed: number
  /** Seconds closed in the montage. */
  closed: number
  /** Set when nothing was cut (no clip plays that range, or a lane lock refused). */
  reason?: string
}

/**
 * Removes the given source-time ranges of `sourceId` from every plain clip that plays them (normal speed, not frozen,
 * not reversed), closing the gaps. Sources are never touched. Mutates `a`; one undo step in the caller.
 */
export function cutSourceRanges(a: Arrangement, sourceId: string, ranges: readonly { start: number; end: number }[], fps: number, item: MediaItem | undefined): CutResult {
  const merged = mergeRanges(ranges)
  if (!merged.length) return { removed: 0, closed: 0, reason: 'Nothing selected to cut.' }
  const doomed: ClipRef[] = []
  // Later ranges first so earlier lane times stay valid while splitting.
  for (const r of [...merged].reverse()) {
    const refs: ClipRef[] = []
    for (const scene of a.scenes)
      for (const panel of scene.panels) {
        if (panel.mirrorOf !== null) continue
        for (const c of panel.clips) if (c.sourceId === sourceId && !c.freeze && !c.reverse && clipSpeed(c) === 1) refs.push({ scene: scene.id, panel: panel.id, clip: c.id })
      }
    for (const ref of refs) {
      const l = locate(a, ref)
      if (!l) continue
      const c = l.clip
      const lo = c.in ?? 0
      const hi = lo + (c.duration - c.hold)
      const s = Math.max(r.start, lo)
      const e = Math.min(r.end, hi)
      if (e - s < 1 / fps / 2) continue
      let mid: ClipRef = ref
      // Split at the end first, then the start; the piece between is what goes.
      if (e < hi - 1 / fps / 2) splitClip(a, ref, c.start + (e - lo), fps, item)
      if (s > lo + 1 / fps / 2) {
        const second = splitClip(a, ref, c.start + (s - lo), fps, item)
        if (second) mid = second
      }
      doomed.push(mid)
    }
  }
  if (!doomed.length) return { removed: 0, closed: 0, reason: 'No clip on the timeline plays that part of this media.' }
  const res = rippleRemove(a, doomed, fps)
  if (res.reason) return { removed: 0, closed: 0, reason: res.reason }
  return { removed: res.removed, closed: res.closed }
}
