/**
 * Ripple delete and frame-accurate trims (Timeline E1a). Pure; callers run `settleEdits` afterwards
 * (rippleRemove does it itself) and wrap the call in one undo step.
 */
import { refKey, removeClips, setClipDuration, settleEdits, trimClipStart, type ClipRef } from './edit'
import type { Arrangement, ClipInstance } from './model'
import { stretchLocked, stretchScene } from './stretch'
import type { MediaItem } from '../types'

export interface RippleResult {
  /** Clips removed. */
  removed: number
  /** Seconds taken out of the montage (later scenes, texts and overlays moved back by this much). */
  closed: number
}

/**
 * Removes clips and closes the gap: the clips after them in the lane move up (as with an ordinary
 * remove), and each scene they were in gets as short as its longest lane, so everything after it
 * moves back. A scene left with no clips at all keeps its length (nothing to close the gap to), and
 * a scene the app keeps fixed is not shortened. Scenes only ever get shorter.
 */
export function rippleRemove(a: Arrangement, refs: ClipRef[], fps: number): RippleResult {
  const frame = 1 / fps
  const keys = new Set(refs.map(refKey))
  const touched = a.scenes.filter((s) => s.panels.some((p) => p.clips.some((c) => keys.has(refKey({ scene: s.id, panel: p.id, clip: c.id }))))).map((s) => s.id)
  const before = a.duration
  const removed = removeClips(a, refs)
  settleEdits(a, fps)
  for (const id of touched) {
    const scene = a.scenes.find((s) => s.id === id)
    if (!scene || stretchLocked(scene)) continue
    const lanes = scene.panels.filter((p) => p.mirrorOf === null && p.clips.length)
    if (!lanes.length) continue
    const longest = Math.max(...lanes.map((p) => p.length - p.offset))
    const want = Math.max(frame, Math.round(longest * fps) / fps)
    if (want < scene.duration - frame / 2) stretchScene(a, id, want, { fps, roll: false, fill: 'black' })
  }
  return { removed, closed: Math.round((before - a.duration) * fps) / fps }
}

/**
 * Moves one edge of a clip by whole frames (positive: later in time). The end edge makes the clip
 * longer or shorter; the start edge trims into the source (or gives back what was trimmed).
 */
export function nudgeEdge(c: ClipInstance, edge: 'start' | 'end', frames: number, fps: number, item: MediaItem | undefined): void {
  const seconds = frames / fps
  if (edge === 'end') setClipDuration(c, c.duration + seconds, fps)
  else trimClipStart(c, seconds, fps, item)
}

/**
 * A length typed by the person: seconds ("2.5", "2.5s"), frames ("75f") or minutes and seconds
 * ("1:02.5"). Whole frames, at least one; null when it isn't a length.
 */
export function parseClipLength(text: string, fps: number): number | null {
  const s = text.trim().toLowerCase().replace(',', '.')
  let seconds: number
  let m: RegExpMatchArray | null
  if ((m = s.match(/^(\d+(?:\.\d+)?)\s*f(?:rames?)?$/))) seconds = Number(m[1]) / fps
  else if ((m = s.match(/^(\d+):(\d+(?:\.\d+)?)$/))) seconds = Number(m[1]) * 60 + Number(m[2])
  else if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?$/))) seconds = Number(m[1])
  else return null
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 86_400) return null
  return Math.max(1 / fps, Math.round(seconds * fps) / fps)
}
