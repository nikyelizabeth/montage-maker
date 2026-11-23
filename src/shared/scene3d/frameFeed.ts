/**
 * The ONE function preview and export call to get the RGBA frame of a 3D layer (3D-assets-export-b). The export frame
 * pass feeds these RGBA frames to the existing FFmpeg compositor path (rawvideo input, no second encoder); preview calls
 * `renderFeedFrame` with the same options, so the bytes agree on the same CPU build.
 * Pure: no I/O, nothing cached. Cancel returns null / ends the sequence and leaves nothing behind, so the project is untouched.
 */
import { evalScene } from './eval'
import { renderCpu, type CpuRender } from './cpu/rasterize'
import { renderMotionBlur, type MotionBlurOptions } from './motionBlur'
import type { Scene3D, Vec4 } from './types'

export interface FeedOptions {
  width: number
  height: number
  fps: number
  /** Linear RGB background; alpha 0 = transparent (default). */
  background?: Vec4
  /** Absent or `samples = 1` / `shutterAngleDeg = 0` = no blur (plain `renderCpu`). `fps` is taken from the feed. */
  motionBlur?: Omit<MotionBlurOptions, 'fps'> | null
}

/** Frame `frame` (0-based from the layer start) of the scene. Null when cancelled. */
export function renderFeedFrame(scene: Scene3D, frame: number, o: FeedOptions, shouldCancel?: () => boolean): CpuRender | null {
  const t = frame / o.fps
  const ropts = { width: o.width, height: o.height, background: o.background }
  if (o.motionBlur) return renderMotionBlur(scene, t, ropts, { ...o.motionBlur, fps: o.fps }, shouldCancel)
  return shouldCancel?.() ? null : renderCpu(evalScene(scene, t), ropts)
}

/** RGBA frames for `count` output frames starting at `first`; ends early (without a partial frame) when cancelled. */
export function* feedFrames(scene: Scene3D, first: number, count: number, o: FeedOptions, shouldCancel?: () => boolean): Generator<Uint8ClampedArray> {
  for (let i = 0; i < count; i++) {
    const r = renderFeedFrame(scene, first + i, o, shouldCancel)
    if (!r) return
    yield r.data
  }
}
