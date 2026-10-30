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
  /** Seconds into the source media to show (already looped and held). */
  sourceTime: number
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
  let sourceTime = k / fps
  const it = clip.sourceId ? item(clip.sourceId) : undefined
  if (it && it.kind !== 'image' && it.naturalDuration && it.naturalDuration > 0) {
    sourceTime %= it.naturalDuration
  }
  return { clip, clipIndex, sourceTime }
}

/** Where a source of size sw x sh lands inside a cell, for contain (letterbox) or cover (crop). */
export function fitRect(
  sw: number,
  sh: number,
  cw: number,
  ch: number,
  fit: FitMode
): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  if (sw <= 0 || sh <= 0) return { sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: cw, dh: ch }
  if (fit === 'cover') {
    const scale = Math.max(cw / sw, ch / sh)
    const vw = cw / scale
    const vh = ch / scale
    return { sx: (sw - vw) / 2, sy: (sh - vh) / 2, sw: vw, sh: vh, dx: 0, dy: 0, dw: cw, dh: ch }
  }
  const scale = Math.min(cw / sw, ch / sh)
  const dw = sw * scale
  const dh = sh * scale
  return { sx: 0, sy: 0, sw, sh, dx: (cw - dw) / 2, dy: (ch - dh) / 2, dw, dh }
}
