import type { FitMode, MediaItem } from '../types'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from './model'

/**
 * Frame maths shared by the preview and the export, so both pick the same source frame.
 * A clip covers frames [f0, f0 + frames) of its lane; it plays `play` frames, then holds the last.
 */
export interface ClipFrames {
  f0: number
  frames: number
  play: number
}

export function clipFrames(clip: { start: number; duration: number; hold: number }, fps: number): ClipFrames {
  const f0 = Math.round(clip.start * fps)
  const frames = Math.round((clip.start + clip.duration) * fps) - f0
  const hold = Math.min(frames - 1, Math.round(clip.hold * fps))
  return { f0, frames, play: Math.max(1, frames - Math.max(0, hold)) }
}

/** Index of the clip covering `laneTime`, or -1. Clips are sorted by start. */
export function clipIndexAt(clips: ClipInstance[], laneTime: number): number {
  let lo = 0
  let hi = clips.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (clips[mid].start <= laneTime + 1e-9) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  if (found < 0) return -1
  const c = clips[found]
  return laneTime < c.start + c.duration + 1e-9 ? found : -1
}

/** The scene playing at `t` (seconds from the start of the montage). */
export function sceneAt(a: Arrangement, t: number): { scene: Scene; index: number; local: number } | null {
  for (let i = a.scenes.length - 1; i >= 0; i--) {
    const scene = a.scenes[i]
    if (t >= scene.start - 1e-9) return { scene, index: i, local: t - scene.start }
  }
  return null
}

/** The lane a panel draws from: its own, or the panel it mirrors. */
export function sourcePanel(scene: Scene, panel: ScenePanel): ScenePanel {
  if (panel.mirrorOf === null) return panel
  return scene.panels.find((p) => p.index === panel.mirrorOf) ?? panel
}

export interface PanelFrame {
  clip: ClipInstance
  clipIndex: number
  /** Media time a decoder seeks to for this frame (already looped and held); see `decodeTime`. */
  sourceTime: number
  /** In the clip's trailing hold, frozen on its last played frame. */
  holding: boolean
}

/**
 * What a panel shows at scene-local time `t`, matching the export: whole frames, the lane offset
 * (stagger) applied, videos looping and the final `hold` frozen on the last played frame.
 */
export function panelFrameAt(
  scene: Scene,
  panel: ScenePanel,
  t: number,
  fps: number,
  item: (id: string) => MediaItem | undefined
): PanelFrame | null {
  const lane = sourcePanel(scene, panel)
  const frame = Math.round(panel.offset * fps) + Math.floor(t * fps + 1e-6)
  const laneTime = frame / fps
  const clipIndex = clipIndexAt(lane.clips, laneTime)
  if (clipIndex < 0) return null
  const clip = lane.clips[clipIndex]
  const f = clipFrames(clip, fps)
  const k = Math.min(Math.max(0, frame - f.f0), f.play - 1)
  const it = clip.sourceId ? item(clip.sourceId) : undefined
  const sourceTime = decodeTime(k, fps, it && it.kind !== 'image' ? it.naturalDuration : null)
  return { clip, clipIndex, sourceTime, holding: frame - f.f0 >= f.play }
}

/**
 * Media time that shows the source frame the export uses for frame `k` of a clip. The export's
 * fps filter rounds source timestamps to the nearest output frame, so frame k shows the last source
 * frame before (k + ½) / fps; a decoder seeked just short of that point shows the same one.
 * Looping media (videos, GIFs) wrap at their natural duration, as `-stream_loop` does.
 */
export function decodeTime(k: number, fps: number, natural: number | null): number {
  let t = (k + 0.5) / fps
  if (natural && natural > 0) t %= natural
  return Math.max(0, t - 0.0005)
}

/**
 * Where a source of size sw x sh lands inside a cw x ch cell (export pixels), for contain (letterbox)
 * or cover (crop). Follows FFmpeg's `scale=...:force_original_aspect_ratio` rounding as used by the
 * export, so letterbox bars come out the same size.
 */
export function fitRect(
  sw: number,
  sh: number,
  cw: number,
  ch: number,
  fit: FitMode
): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  if (sw <= 0 || sh <= 0) return { sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: cw, dh: ch }
  const tw = Math.round((ch * sw) / sh)
  const th = Math.round((cw * sh) / sw)
  if (fit === 'cover') {
    // scale (increase) then a centred crop.
    const w = Math.max(tw, cw)
    const h = Math.max(th, ch)
    const k = sw / w
    return { sx: ((w - cw) / 2) * k, sy: ((h - ch) / 2) * (sh / h), sw: cw * k, sh: ch * (sh / h), dx: 0, dy: 0, dw: cw, dh: ch }
  }
  // scale (decrease, even sizes) then pad to the centre.
  const dw = Math.max(2, Math.floor(Math.min(tw, cw) / 2) * 2)
  const dh = Math.max(2, Math.floor(Math.min(th, ch) / 2) * 2)
  return { sx: 0, sy: 0, sw, sh, dx: Math.floor((cw - dw) / 2), dy: Math.floor((ch - dh) / 2), dw, dh }
}

/** Length of the exported video: whole frames. */
export const outputDuration = (a: Arrangement, fps: number): number => Math.round(a.duration * fps) / fps

/** The music as the export mixes it: tracks back to back, repeated when looping, then silence, with a fade-out. */
export interface MusicPlan {
  parts: { track: number; start: number; length: number }[]
  /** Where the music stops (it may end before the video). */
  end: number
  duration: number
  fade: number
}

export function musicPlan(tracks: { duration: number }[], loop: boolean, fadeOut: number, duration: number): MusicPlan {
  const total = tracks.reduce((n, t) => n + t.duration, 0)
  const parts: MusicPlan['parts'] = []
  if (total > 0) {
    const repeats = loop && total < duration ? Math.ceil(duration / total) : 1
    let at = 0
    for (let r = 0; r < repeats; r++) {
      tracks.forEach((t, i) => {
        if (t.duration > 0) parts.push({ track: i, start: at, length: t.duration })
        at += t.duration
      })
    }
  }
  const last = parts[parts.length - 1]
  return { parts, end: Math.min(duration, last ? last.start + last.length : 0), duration, fade: Math.min(fadeOut, duration / 2) }
}

/** Which part plays at `t`, and how far into its track. */
export function musicAt(plan: MusicPlan, t: number): { part: number; offset: number } | null {
  if (t < 0 || t >= plan.end) return null
  let lo = 0
  let hi = plan.parts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (plan.parts[mid].start <= t) lo = mid
    else hi = mid - 1
  }
  const p = plan.parts[lo]
  return p && t < p.start + p.length ? { part: lo, offset: t - p.start } : null
}

/** Linear fade-out over the last `fade` seconds (FFmpeg's afade default curve). */
export function musicGain(plan: MusicPlan, t: number): number {
  if (plan.fade <= 0) return 1
  const from = plan.duration - plan.fade
  if (t <= from) return 1
  return Math.max(0, (plan.duration - t) / plan.fade)
}
