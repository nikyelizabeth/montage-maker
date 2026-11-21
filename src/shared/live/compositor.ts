/**
 * Live program/preview compositor (LIVE-filters-compositor).
 *
 * When a source has a picture frame, filters run through the shared `applyLiveFilterStack`
 * adapter (no second filter engine). Preview and program MUST call this same function so
 * parity stays within LIVE_FILTER_TOLERANCE. Sources without a frame are skipped honestly
 * (layout boxes remain the UI fallback). Hardware loss / missing LUT leave pixels unchanged
 * with a reason from the filter adapter.
 */
import type { PxRect } from '../montage/layouts'
import { applyLiveFilterStack, type LiveFilterApplyCtx, type LiveFilterBackend } from './filters'
import type { LiveSourceEffects } from './effects'
import { liveSceneRects, type LiveScene, type LiveSource } from './scene'

/** One RGBA picture for a Live source (camera/display/image frame, or a test fixture). */
export interface LivePictureFrame {
  sourceId: string
  rgba: Uint8ClampedArray | Uint8Array
  width: number
  height: number
}

export interface ComposeLiveOpts {
  /** Passed through to applyLiveFilterStack (preview-canvas vs ffmpeg/cpu must share maths). */
  backend?: LiveFilterBackend
  lutCube?: LiveFilterApplyCtx['lutCube']
  /** Clear colour behind painted sources (default opaque black). */
  clearRgba?: readonly [number, number, number, number]
  /** Per-source background + framing effects (LiveEffectsHost); absent = none. */
  effects?: LiveSourceEffects
}

export interface ComposeLiveResult {
  rgba: Uint8ClampedArray
  width: number
  height: number
  /** Honest skip reasons (missing frame, hardware loss, missing LUT, …). */
  skipped: string[]
  /** Source ids that contributed a filtered picture. */
  painted: string[]
}

function copyRgba(src: Uint8ClampedArray | Uint8Array): Uint8ClampedArray {
  return new Uint8ClampedArray(src)
}

/** Cover-fit blit with straight alpha over (nearest neighbour). Same for preview and program. */
export function blitCoverRgba(
  dest: Uint8ClampedArray,
  destW: number,
  destH: number,
  rect: PxRect,
  src: Uint8ClampedArray | Uint8Array,
  srcW: number,
  srcH: number
): void {
  if (srcW < 1 || srcH < 1 || rect.w < 1 || rect.h < 1) return
  const scale = Math.max(rect.w / srcW, rect.h / srcH)
  const drawW = srcW * scale
  const drawH = srcH * scale
  const ox = rect.x + (rect.w - drawW) / 2
  const oy = rect.y + (rect.h - drawH) / 2
  const x0 = Math.max(rect.x, Math.floor(ox))
  const y0 = Math.max(rect.y, Math.floor(oy))
  const x1 = Math.min(rect.x + rect.w, Math.ceil(ox + drawW))
  const y1 = Math.min(rect.y + rect.h, Math.ceil(oy + drawH))
  for (let y = y0; y < y1; y++) {
    if (y < 0 || y >= destH) continue
    const sy = Math.min(srcH - 1, Math.max(0, Math.floor((y - oy) / scale)))
    for (let x = x0; x < x1; x++) {
      if (x < 0 || x >= destW) continue
      const sx = Math.min(srcW - 1, Math.max(0, Math.floor((x - ox) / scale)))
      const si = (sy * srcW + sx) * 4
      const di = (y * destW + x) * 4
      const sa = (src[si + 3] ?? 0) / 255
      if (sa <= 0) continue
      if (sa >= 1) {
        dest[di] = src[si]!
        dest[di + 1] = src[si + 1]!
        dest[di + 2] = src[si + 2]!
        dest[di + 3] = 255
        continue
      }
      const da = (dest[di + 3] ?? 0) / 255
      const outA = sa + da * (1 - sa)
      if (outA <= 0) {
        dest[di] = 0
        dest[di + 1] = 0
        dest[di + 2] = 0
        dest[di + 3] = 0
        continue
      }
      dest[di] = Math.round(((src[si]! * sa) + (dest[di]! * da * (1 - sa))) / outA)
      dest[di + 1] = Math.round(((src[si + 1]! * sa) + (dest[di + 1]! * da * (1 - sa))) / outA)
      dest[di + 2] = Math.round(((src[si + 2]! * sa) + (dest[di + 2]! * da * (1 - sa))) / outA)
      dest[di + 3] = Math.round(outA * 255)
    }
  }
}

/**
 * Compose one Live program/preview frame. Preview paint and program encode both call this
 * (different `backend` labels, same stack path).
 */
export function composeLiveProgram(
  scene: LiveScene,
  sources: readonly LiveSource[],
  frames: readonly LivePictureFrame[],
  outW: number,
  outH: number,
  opts: ComposeLiveOpts = {}
): ComposeLiveResult {
  const w = Math.max(1, Math.floor(outW))
  const h = Math.max(1, Math.floor(outH))
  const rgba = new Uint8ClampedArray(w * h * 4)
  const clear = opts.clearRgba ?? ([0, 0, 0, 255] as const)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    rgba[o] = clear[0]
    rgba[o + 1] = clear[1]
    rgba[o + 2] = clear[2]
    rgba[o + 3] = clear[3]
  }

  const byId = new Map(sources.map((s) => [s.id, s]))
  const frameById = new Map(frames.map((f) => [f.sourceId, f]))
  const rects = liveSceneRects(scene, w, h)
  const skipped: string[] = []
  const painted: string[] = []
  const filterCtx: LiveFilterApplyCtx = { backend: opts.backend, lutCube: opts.lutCube }

  for (let i = 0; i < scene.sources.length; i++) {
    const sourceId = scene.sources[i]!
    const rect = rects[i]
    if (!rect) {
      skipped.push(`${sourceId}: no layout rect for this panel.`)
      continue
    }
    const source = byId.get(sourceId)
    if (!source) {
      skipped.push(`${sourceId}: missing source.`)
      continue
    }
    const frame = frameById.get(sourceId)
    if (!frame || frame.width < 1 || frame.height < 1 || frame.rgba.length < frame.width * frame.height * 4) {
      skipped.push(`${sourceId}: no picture frame.`)
      continue
    }
    const work = copyRgba(frame.rgba)
    const applied = applyLiveFilterStack(work, frame.width, frame.height, source.filters ?? [], filterCtx)
    for (const reason of applied.skipped) skipped.push(`${sourceId}: ${reason}`)
    // Background blur/remove then auto-framing: same host for preview and program.
    opts.effects?.apply(sourceId, work, frame.width, frame.height)
    blitCoverRgba(rgba, w, h, rect, work, frame.width, frame.height)
    painted.push(sourceId)
  }

  return { rgba, width: w, height: h, skipped, painted }
}

/** Re-export for callers comparing preview vs program buffers. */
export { meanAbsDiffRgba, LIVE_FILTER_TOLERANCE } from './filters'
