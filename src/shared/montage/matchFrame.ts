/**
 * Match frame / reverse match frame (1.6.18 CE-match-frame). Pure helpers shared by commands and tests so
 * source ↔ program time agree with preview/export remapping (`speed.ts` remapTime).
 *
 * Units: seconds on the project fps grid. `localSec` is time from the clip's start (0..duration).
 * Absolute program time for a hit is supplied by the caller (scene.start − panel.offset + clip.start + local).
 */
import { editFrameLen, editToFrame } from './edit'
import { remapTime, type Remap } from './speed'

/** Clip fields needed to map program time ↔ source time (no arrangement dependency). */
export type MatchClip = Remap & {
  sourceId: string | null
  start: number
  duration: number
  hold: number
  in?: number
}

/** One place on the timeline that shows a given source frame. */
export interface SourceUse {
  /** Time within the clip (seconds from clip.start) of the matching output frame. */
  localSec: number
  /** Clip id (when known) for selection / Ctrl K labels. */
  clipId?: string
  /** Media id of the source. */
  mediaId: string
}

/** Same source frame: nearest whole frame index on `fps` matches. */
export function sameSourceFrame(a: number, b: number, fps: number): boolean {
  return editToFrame(a, fps) === editToFrame(b, fps)
}

/**
 * Source time (seconds into the media) shown at `localSec` into the clip.
 * Hold shows the last played frame; outside the clip returns null; black fillers return null.
 */
export function sourceTimeAtProgram(
  clip: MatchClip,
  localSec: number,
  fps: number,
  natural: number | null
): number | null {
  if (!clip.sourceId || !(fps > 0) || clip.duration <= 0) return null
  if (localSec < -1e-9 || localSec > clip.duration + 1e-9) return null
  const frame = editFrameLen(fps)
  const play = Math.max(0, clip.duration - Math.max(0, clip.hold))
  // Hold (and a playhead past the last play frame) keeps the last picture.
  const shown = Math.min(Math.max(0, localSec), Math.max(0, play - frame))
  const playFrames = Math.max(1, editToFrame(play, fps))
  const k = Math.min(playFrames - 1, Math.max(0, editToFrame(shown, fps)))
  return remapTime(clip, k, playFrames, fps, natural)
}

/**
 * Every local time inside `clip` where the output shows source frame `srcT` (play portion only; hold is
 * the same picture as the last play frame and is not listed again). Empty when unused.
 */
export function programLocalsForSource(
  clip: MatchClip,
  srcT: number,
  fps: number,
  natural: number | null
): number[] {
  if (!clip.sourceId || !(fps > 0) || clip.duration <= 0) return []
  const frame = editFrameLen(fps)
  const play = Math.max(0, clip.duration - Math.max(0, clip.hold))
  if (play < frame - 1e-9 && !clip.freeze) return []
  const playFrames = Math.max(1, editToFrame(Math.max(play, frame), fps))
  const out: number[] = []
  for (let k = 0; k < playFrames; k++) {
    const src = remapTime(clip, k, playFrames, fps, natural)
    if (sameSourceFrame(src, srcT, fps)) out.push((k * frame))
  }
  return out
}

/** User-facing note when reverse match finds nothing. */
export const NO_USE_MESSAGE = 'That source frame is not used on the timeline.'

/**
 * All timeline uses of `mediaId` at source time `srcT`, in caller-supplied clip order.
 * Each clip contributes its local hits; the caller attaches absolute program times.
 */
export function sourceUsesOnClips(
  clips: readonly (MatchClip & { id?: string })[],
  mediaId: string,
  srcT: number,
  fps: number,
  natural: number | null
): SourceUse[] {
  const out: SourceUse[] = []
  for (const c of clips) {
    if (c.sourceId !== mediaId) continue
    for (const localSec of programLocalsForSource(c, srcT, fps, natural)) {
      out.push({ localSec, clipId: c.id, mediaId })
    }
  }
  return out
}

/**
 * Next use after `afterLocal` in a sorted list of absolute program times (seconds). Wraps to the first
 * when none are strictly later. Null when the list is empty.
 */
export function nextUseTime(times: readonly number[], after: number): number | null {
  if (!times.length) return null
  const sorted = [...times].sort((a, b) => a - b)
  for (const t of sorted) if (t > after + 1e-9) return t
  return sorted[0]!
}
