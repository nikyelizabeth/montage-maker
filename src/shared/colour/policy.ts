/**
 * Colour and alpha policy types (SA3). Policy: docs/spec/2026-11-05-colour-policy.md.
 * Readers: ./stageColour.ts. Grades: ./gradeSpec.ts (docs/spec/2026-11-20-grade-spec.md).
 * No render output changes until COLOUR-K5 wires preview/export.
 */

/** Working precision of a stage. 8 is the only one used today (preview and SDR export). */
export type BitDepth = 8 | 10 | 12 | 16 | 'float16' | 'float32'

/** Transfer function. SDR is the display/Rec.709 curve used today. */
export type Transfer = 'sdr' | 'pq' | 'hlg'

export type Primaries = 'rec709' | 'p3' | 'rec2020'

export type Chroma = '4:2:0' | '4:2:2' | '4:4:4'

/** Compositing space: linear light is the target; today's operations run display-referred. */
export type WorkingSpace = 'linear-light' | 'display-srgb' | 'display-rgb8'

/** Engine alpha is premultiplied; straight alpha only at file boundaries. */
export type AlphaMode = 'premultiplied' | 'straight' | 'none'

/** Each media path is described separately: a file may import at more than it can export. */
export type ColourStage = 'import' | 'edit' | 'preview' | 'playback' | 'export'

/** Capability with the three columns kept apart: a support claim needs the `tested` value. */
export interface ColourCapability<T> {
  /** What the vendor or format specification allows. */
  specification: T
  /** What detection found on this machine (null until detected). */
  detected: T | null
  /** What we measured or tested (null until tested). */
  tested: T | null
}

/** Colour description of one stage of a render, as the render plan will carry it. */
export interface StageColour {
  stage: ColourStage
  precision: BitDepth
  chroma: Chroma
  transfer: Transfer
  primaries: Primaries
  space: WorkingSpace
  alpha: AlphaMode
}

/**
 * The SDR/HDR boundary: HDR stays on the FFmpeg path until 10-bit is proven in preview and GPU.
 * While false, preview tone-maps HDR→SDR before the display-referred grade (COLOUR-HDR /
 * `hdrGradeOrder.ts`). Flip only with an explicit product policy change.
 */
export const HDR_PREVIEW_ALLOWED = false as const
