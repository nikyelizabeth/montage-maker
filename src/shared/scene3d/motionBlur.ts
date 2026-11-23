/**
 * Motion blur for the CPU 3D reference: temporal supersampling. The scene is evaluated and rendered at N times spread
 * across the shutter interval and averaged in LINEAR light with premultiplied alpha. Preview and export call the same
 * function with the same options, so they agree exactly on the same CPU build.
 *
 * Documented tolerances: `samples = 1` or `shutterAngleDeg = 0` returns the plain `renderCpu` frame byte for byte; for
 * static content any N reproduces the unblurred frame within 1 level per channel (sRGB<->linear rounding). More
 * samples = smoother streaks; below about 8 samples fast motion shows stepping (banding), which is expected.
 */
import { evalScene, Scene3DError } from './eval'
import { renderCpu, type CpuRender } from './cpu/rasterize'
import type { RenderOptions, Scene3D } from './types'

const sceneErr = (m: string): Scene3DError => new Scene3DError([m])

export const MOTION_BLUR_LIMITS = { maxSamples: 64, maxShutterDeg: 720 } as const

export interface MotionBlurOptions {
  samples: number
  /** Shutter angle in degrees, 360 = open for the whole frame interval (film default 180). */
  shutterAngleDeg: number
  fps: number
  /** Where the shutter sits relative to the frame time. Default 'center'. */
  phase?: 'center' | 'start' | 'end'
}

export function validateMotionBlur(o: MotionBlurOptions): void {
  if (!Number.isInteger(o.samples) || o.samples < 1 || o.samples > MOTION_BLUR_LIMITS.maxSamples) throw sceneErr(`Motion blur samples must be 1..${MOTION_BLUR_LIMITS.maxSamples}`)
  if (!Number.isFinite(o.shutterAngleDeg) || o.shutterAngleDeg < 0 || o.shutterAngleDeg > MOTION_BLUR_LIMITS.maxShutterDeg) throw sceneErr(`Shutter angle must be 0..${MOTION_BLUR_LIMITS.maxShutterDeg}`)
  if (!Number.isFinite(o.fps) || o.fps <= 0 || o.fps > 1000) throw sceneErr('Motion blur needs a frame rate between 0 and 1000')
}

/** Sample times (seconds) for the frame at time `t`. */
export function motionBlurTimes(t: number, o: MotionBlurOptions): number[] {
  validateMotionBlur(o)
  if (o.samples === 1 || o.shutterAngleDeg === 0) return [t]
  const d = o.shutterAngleDeg / 360 / o.fps
  const phase = o.phase ?? 'center'
  const start = phase === 'center' ? -d / 2 : phase === 'start' ? 0 : -d
  const out: number[] = []
  for (let i = 0; i < o.samples; i++) out.push(t + start + ((i + 0.5) / o.samples) * d)
  return out
}

const TO_LIN = new Float64Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  TO_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}
const toSrgb8 = (l: number): number => {
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(c * 255)))
}

/**
 * Render a motion-blurred frame. `shouldCancel` is polled between samples; on cancel the function returns null and has
 * produced nothing that outlives the call (no caches, no files), so the project is untouched.
 */
export function renderMotionBlur(
  scene: Scene3D,
  t: number,
  ropts: RenderOptions,
  mb: MotionBlurOptions,
  shouldCancel?: () => boolean
): CpuRender | null {
  const times = motionBlurTimes(t, mb)
  if (times.length === 1) return shouldCancel?.() ? null : renderCpu(evalScene(scene, times[0]), ropts)
  let acc: Float64Array | null = null
  let accA: Float64Array | null = null
  let first: CpuRender | null = null
  for (const ts of times) {
    if (shouldCancel?.()) return null
    const r = renderCpu(evalScene(scene, ts), ropts)
    if (!first) {
      first = r
      acc = new Float64Array(r.width * r.height * 3)
      accA = new Float64Array(r.width * r.height)
    }
    const px = r.width * r.height
    for (let p = 0; p < px; p++) {
      const a = r.data[p * 4 + 3] / 255
      accA![p] += a
      for (let c = 0; c < 3; c++) acc![p * 3 + c] += TO_LIN[r.data[p * 4 + c]] * a
    }
  }
  if (!first || !acc || !accA) return null
  const n = times.length
  const out = new Uint8ClampedArray(first.width * first.height * 4)
  for (let p = 0; p < first.width * first.height; p++) {
    const A = accA[p]
    if (A > 0) for (let c = 0; c < 3; c++) out[p * 4 + c] = toSrgb8(acc[p * 3 + c] / A)
    out[p * 4 + 3] = Math.max(0, Math.min(255, Math.round((A / n) * 255)))
  }
  return { ...first, data: out, notes: [...first.notes, `Motion blur: ${n} samples, shutter ${mb.shutterAngleDeg}°`] }
}
