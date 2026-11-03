/** Pure maths for cropping one panel out of a captured composition (spec 25, "Use panel as thumbnail"). */
export interface CropRect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The pixel box to copy out of a canvas of `cw`x`ch` that shows a composition of `outW`x`outH`, for a panel
 * rectangle given in composition pixels. Scales to the canvas, clamps inside it and is never empty.
 */
export function panelCrop(rect: CropRect, outW: number, outH: number, cw: number, ch: number): CropRect {
  const k = cw / (outW || cw)
  const kh = ch / (outH || ch)
  const x = Math.min(Math.max(0, Math.round(rect.x * k)), Math.max(0, cw - 1))
  const y = Math.min(Math.max(0, Math.round(rect.y * kh)), Math.max(0, ch - 1))
  const w = Math.max(1, Math.min(cw - x, Math.round(rect.w * k)))
  const h = Math.max(1, Math.min(ch - y, Math.round(rect.h * kh)))
  return { x, y, w, h }
}
