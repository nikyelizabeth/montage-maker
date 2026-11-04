import type { FitMode, Flip, MediaItem } from '../types'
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

/** Output frames a scene covers: [f0, f1). Scene edges round to whole frames, as the export cuts them. */
export function sceneFrames(scene: Scene, fps: number): { f0: number; f1: number } {
  return { f0: Math.round(scene.start * fps), f1: Math.round((scene.start + scene.duration) * fps) }
}

/** The scene showing output frame `frame`, with the frame's time inside the scene (whole frames). */
export function sceneAtFrame(a: Arrangement, frame: number, fps: number): { scene: Scene; index: number; local: number } | null {
  for (let i = a.scenes.length - 1; i >= 0; i--) {
    const { f0 } = sceneFrames(a.scenes[i], fps)
    if (frame >= f0 || i === 0) return { scene: a.scenes[i], index: i, local: Math.max(0, frame - f0) / fps }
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
  /** Frame of the clip shown (0 .. last played frame): clip-local time for keyframes. */
  k: number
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
  const moving = it && it.kind !== 'image'
  const sourceTime = decodeTime(k, fps, moving ? it.naturalDuration : null, moving ? (clip.in ?? 0) : 0)
  return { clip, clipIndex, sourceTime, holding: frame - f.f0 >= f.play, k }
}

/**
 * Media time that shows the source frame the export uses for frame `k` of a clip. The export's
 * fps filter rounds source timestamps to the nearest output frame, so frame k shows the last source
 * frame before (k + ½) / fps; a decoder seeked just short of that point shows the same one.
 * Looping media (videos, GIFs) wrap at their natural duration, as `-stream_loop` does. `inPoint`
 * starts the clip partway into the source (the export seeks there before decoding).
 */
export function decodeTime(k: number, fps: number, natural: number | null, inPoint = 0): number {
  let t = inPoint + (k + 0.5) / fps
  if (natural && natural > 0) t %= natural
  return Math.max(0, t - 0.0005)
}

/** Cropped share of a picture under Fill below which Adaptive framing fills rather than fits. */
export const ADAPTIVE_MAX_CROP = 0.2

/**
 * Framing for one picture in one panel: Fit or Fill. Adaptive fills when the shapes are close
 * (at most `ADAPTIVE_MAX_CROP` of the picture would be cut off) and falls back to Fit otherwise.
 */
export function resolveFit(mode: FitMode, sw: number, sh: number, cw: number, ch: number): 'contain' | 'cover' {
  if (mode !== 'adaptive') return mode
  if (!(sw > 0 && sh > 0)) return 'contain'
  const a = sw / sh / (cw / ch)
  return 1 - Math.min(a, 1 / a) <= ADAPTIVE_MAX_CROP + 1e-9 ? 'cover' : 'contain'
}

/** A panel's framing settings: its own when set, otherwise the montage's. */
export function panelFraming(
  s: { fitMode: FitMode },
  cfg: { fit?: FitMode | null; focusX?: number; focusY?: number } | undefined
): { fit: FitMode; focusX: number; focusY: number } {
  const clamp = (v: number | undefined): number => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5)
  return { fit: cfg?.fit ?? s.fitMode, focusX: clamp(cfg?.focusX), focusY: clamp(cfg?.focusY) }
}

/**
 * Where a source of size sw x sh lands inside a cw x ch cell (export pixels), for contain (letterbox)
 * or cover (crop). Follows FFmpeg's `scale=...:force_original_aspect_ratio` rounding as used by the
 * export, so letterbox bars come out the same size. Offsets round down to even pixels like `pad`
 * and `crop` do for 4:2:0 video. `focusX`/`focusY` pick the visible part of a cropped picture.
 */
export function fitRect(
  sw: number,
  sh: number,
  cw: number,
  ch: number,
  fit: FitMode,
  focusX = 0.5,
  focusY = 0.5
): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  if (sw <= 0 || sh <= 0) return { sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: cw, dh: ch }
  const tw = Math.round((ch * sw) / sh)
  const th = Math.round((cw * sh) / sw)
  if (resolveFit(fit, sw, sh, cw, ch) === 'cover') {
    // scale (increase) then crop.
    const w = Math.max(tw, cw)
    const h = Math.max(th, ch)
    const kx = sw / w
    const ky = sh / h
    const ox = cropOffset(w - cw, focusX)
    const oy = cropOffset(h - ch, focusY)
    return { sx: ox * kx, sy: oy * ky, sw: cw * kx, sh: ch * ky, dx: 0, dy: 0, dw: cw, dh: ch }
  }
  // scale (decrease, even sizes) then pad to the centre. With force_divisible_by the scaled side
  // rounds to the nearest even number; the cell's own side rounds down.
  const ew = Math.round((ch * sw) / sh / 2) * 2
  const eh = Math.round((cw * sh) / sw / 2) * 2
  const dw = Math.max(2, Math.min(ew, Math.floor(cw / 2) * 2))
  const dh = Math.max(2, Math.min(eh, Math.floor(ch / 2) * 2))
  return { sx: 0, sy: 0, sw, sh, dx: Math.floor((cw - dw) / 4) * 2, dy: Math.floor((ch - dh) / 4) * 2, dw, dh }
}

/** Two mirrorings applied one after the other. */
export function combineFlips(a: Flip, b: Flip): Flip {
  const h = (a === 'h' || a === 'hv') !== (b === 'h' || b === 'hv')
  const v = (a === 'v' || a === 'hv') !== (b === 'v' || b === 'hv')
  return h && v ? 'hv' : h ? 'h' : v ? 'v' : 'none'
}

/** Size of a w x h picture after a clip's crop (0..1 of each side). */
export function croppedSize(w: number, h: number, crop: { w: number; h: number } | undefined): { w: number; h: number } {
  return crop ? { w: w * crop.w, h: h * crop.h } : { w, h }
}

/** Box-blur radius of blurred bars in a cw x ch panel (export: `boxblur=r:2`). */
export const barBlurRadius = (cw: number, ch: number): number => Math.max(1, Math.min(40, Math.floor(Math.min(cw, ch) / 24)))

/** Crop offset for `extra` overflowing pixels at focus 0..1, rounded down to even like FFmpeg's crop. */
export const cropOffset = (extra: number, focus: number): number => Math.floor((Math.max(0, extra) * focus) / 2) * 2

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
