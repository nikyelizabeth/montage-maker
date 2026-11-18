import { fpsToRational } from './music/timebase'

/**
 * Equal-part exports: one range of the montage cut into parts by duration. Boundaries fall on output
 * frames; the remainder frames go one each to the first parts, so parts differ by at most one frame.
 */

export interface PartSplit {
  mode: 'single' | 'equal'
  count: number
  /** The whole montage, or the From/To range of the request. */
  over: 'all' | 'range'
}

export const PART_SHORTCUTS = [2, 3, 4, 10]
/** Every boundary goes on the FFmpeg command line (frame numbers), which Windows limits in length. */
export const MAX_PARTS = 2000

/** One part: frames [f0, f1) of the montage. */
export interface PartSpan {
  index: number
  f0: number
  f1: number
}

/** Why `count` parts can't be made from `frames` frames, or null. */
export function partsProblem(count: number, frames: number): string | null {
  if (!Number.isInteger(count) || count < 1) return 'Enter a whole number of parts (1 or more).'
  if (frames < 1) return 'The range is empty.'
  if (count > frames) return `That would leave parts with no frames: this range has ${frames.toLocaleString()} frame${frames === 1 ? '' : 's'}.`
  if (count > MAX_PARTS) return `At most ${MAX_PARTS.toLocaleString()} parts per export.`
  return null
}

/** The parts of frames [start, end), in order. The first `end - start mod count` parts are one frame longer. */
export function partSpans(start: number, end: number, count: number): PartSpan[] {
  const frames = end - start
  const len = Math.floor(frames / count)
  const rem = frames - len * count
  const out: PartSpan[] = []
  for (let k = 0; k < count; k++) out.push({ index: k, f0: start + boundary(k, len, rem), f1: start + boundary(k + 1, len, rem) })
  return out
}

const boundary = (k: number, len: number, rem: number): number => k * len + Math.min(k, rem)

/**
 * FFmpeg `-force_key_frames` expression: true on the first frame of every part. `n` counts the
 * encoder's frames from `offset` frames into the split (an export resumed at a later part).
 */
export function keyframeExpr(frames: number, count: number, offset: number): string {
  const len = Math.floor(frames / count)
  const rem = frames - len * count
  const head = rem * (len + 1)
  const m = offset ? `(n+${offset})` : 'n'
  return rem ? `expr:if(lt(${m},${head}),not(mod(${m},${len + 1})),not(mod(${m}-${head},${len})))` : `expr:not(mod(${m},${len}))`
}

/** The same rule as `keyframeExpr`, for tests: is frame `m` of the split (from its start) the first of a part? */
export function isPartStart(m: number, frames: number, count: number): boolean {
  const len = Math.floor(frames / count)
  const rem = frames - len * count
  const head = rem * (len + 1)
  return m < head ? m % (len + 1) === 0 : (m - head) % len === 0
}

/**
 * First and one-past-last audio sample of frames [f0, f1) of a range starting at frame `from`. The frame rate is taken
 * as its exact rational (29.97 = 30000/1001) so a long 29.97 project does not drift: a float 29.97 is about 1e-6 slow,
 * which reaches 1 ms at 48 kHz by frame 29660. Rounding is `Math.round`, at most one sample from the exact grid.
 */
export function partSamples(f0: number, f1: number, from: number, fps: number, rate: number): { s0: number; s1: number } {
  const r = fpsToRational(fps) ?? { num: fps, den: 1 }
  const at = (f: number): number => Math.round(((f - from) * rate * r.den) / r.num)
  return { s0: at(f0), s1: at(f1) }
}

/** `_part_001_of_010`: numbers padded to at least three digits, all to the same width. */
export function partSuffix(i: number, count: number): string {
  const w = Math.max(3, String(count).length)
  return `_part_${String(i + 1).padStart(w, '0')}_of_${String(count).padStart(w, '0')}`
}

/** h:mm:ss.fff (or m:ss.fff under an hour). */
export function partTime(seconds: number): string {
  const ms = Math.round(seconds * 1000)
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = (ms % 60000) / 1000
  const ss = s.toFixed(3).padStart(6, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
