/**
 * Image Studio large-image budgets (IMG-large-budget). Pure; extends the shared perf `Budget.memoryMB`, no second pipeline.
 * Named numbers (also quoted in planning/reports/IMG-large-budget.md):
 *  - IMAGE_EDIT_MAX_PIXELS: largest still Image Studio opens for editing/export (100 MP). Larger pictures are refused with a
 *    clear reason; tiled depth beyond this is deferred (DEFERRED-FEATURES).
 *  - IMAGE_EDIT_BYTES_PER_PIXEL: peak RGBA working copies during a quick-edit render (decode raw + turned/cropped + graded).
 *  - IMAGE_MEMORY_SHARE: share of the budget's memoryMB one edit may use.
 *  - IMAGE_SLICE_PIXELS / IMAGE_SLICE_MAX_MS: the colour maths runs in slices of this many pixels with the event loop yielded
 *    between them, so no slice may block the main process longer than ~IMAGE_SLICE_MAX_MS on a typical CPU.
 *  - IMAGE_PREVIEW_MAX_MS / IMAGE_EXPORT_MS_PER_MP: soft time budgets, measured and reported (never silently ignored).
 */
export const IMAGE_EDIT_MAX_PIXELS = 100_000_000
export const IMAGE_EDIT_BYTES_PER_PIXEL = 12
/** IMG-filters: neighbourhood filters (blur, unsharp, distort) hold up to three transient RGBA copies (source, temp, result; measured 3 x 16 MB on 4 MP). */
export const IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL = 12
export const IMAGE_MEMORY_SHARE = 0.5
export const IMAGE_SLICE_PIXELS = 262_144
export const IMAGE_SLICE_MAX_MS = 50
export const IMAGE_PREVIEW_MAX_MS = 4_000
/** Soft export budget per megapixel: 250 ms/MP. Measured 2026-11-21 (this PC): ~185 ms/MP single-thread graded bake, +~35% for heavier grades. */
export const IMAGE_EXPORT_MS_PER_MP = 250 // measured 185 ms/MP single-thread graded bake (+~35% for heavier grades)

export type ImageBudgetCheck = { ok: true; estimatedBytes: number } | { ok: false; reason: string; estimatedBytes: number }

/** Fail-loud guard before decoding/editing: refuses pictures over the pixel cap or whose working copies exceed the memory share. */
export function checkImageBudget(width: number, height: number, memoryMB: number, edited: boolean, filtered = false): ImageBudgetCheck {
  const pixels = Math.max(0, Math.floor(width)) * Math.max(0, Math.floor(height))
  const estimatedBytes = pixels * (edited ? IMAGE_EDIT_BYTES_PER_PIXEL + (filtered ? IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL : 0) : 4)
  if (pixels > IMAGE_EDIT_MAX_PIXELS) {
    return { ok: false, estimatedBytes, reason: `This picture is ${(pixels / 1e6).toFixed(0)} megapixels; Image Studio edits pictures up to ${IMAGE_EDIT_MAX_PIXELS / 1e6} megapixels.` }
  }
  const limit = Math.max(1, memoryMB) * 1024 * 1024 * IMAGE_MEMORY_SHARE
  if (estimatedBytes > limit) {
    return { ok: false, estimatedBytes, reason: 'This picture needs more memory than the current performance setting allows. Close other work or choose a faster performance mode.' }
  }
  return { ok: true, estimatedBytes }
}

/** Soft time budget for exporting `pixels`; the measured time is compared to it and reported. */
export const exportTimeBudgetMs = (pixels: number): number => Math.max(IMAGE_PREVIEW_MAX_MS, Math.ceil((pixels / 1e6) * IMAGE_EXPORT_MS_PER_MP))

/**
 * Runs `fn` over RGBA8 `data` in pixel-aligned slices, yielding to the event loop between slices (setImmediate) so a huge still never
 * freezes the main process. Per-pixel maths only (grade/filter). Returns slice count and the slowest slice in ms.
 */
export async function runInSlices(
  data: Uint8ClampedArray | Uint8Array,
  fn: (slice: Uint8ClampedArray | Uint8Array) => void,
  slicePixels = IMAGE_SLICE_PIXELS,
  now: () => number = () => performance.now()
): Promise<{ slices: number; maxSliceMs: number }> {
  const step = Math.max(1, Math.floor(slicePixels)) * 4
  let slices = 0
  let maxSliceMs = 0
  for (let o = 0; o < data.length; o += step) {
    const t = now()
    fn(data.subarray(o, Math.min(data.length, o + step)))
    maxSliceMs = Math.max(maxSliceMs, now() - t)
    slices++
    await new Promise<void>((r) => setImmediate(r))
  }
  return { slices, maxSliceMs }
}
