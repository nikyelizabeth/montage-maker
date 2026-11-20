/**
 * Render-graph hooks for grade vs HDR tonemap (COLOUR-HDR).
 * Matches `src/main/render.ts` colour FX order after `sdrPrefix` / `toSdr`:
 * default grade → looks → user LUT; `lut-then-grade` swaps grade ↔ user LUT.
 * Tonemap always precedes this suffix while preview stays SDR (`HDR_PREVIEW_ALLOWED`).
 */

import {
  EXPORT_HDR_WITH_GRADE_ORDER_QUOTE,
  EXPORT_HDR_NATIVE_ORDER_QUOTE,
  PREVIEW_ORDER_QUOTE,
  gradeRunsAfterTonemap,
  type HdrColourStage
} from '../colour/hdrGradeOrder'

export type ColourFxOrder = 'grade-then-lut' | 'lut-then-grade'

/**
 * Join the colour FX pieces that sit **after** HDR→SDR (or an empty SDR prefix).
 * Empty strings are skipped. Looks always follow the grade slot in both orders
 * (user LUT may precede or follow the grade; looks stay after the grade stage).
 */
export function colourFxAfterTonemap(
  gradeFx: string,
  lookFx: string,
  lutFx: string,
  order: ColourFxOrder = 'grade-then-lut'
): string {
  if (order === 'lut-then-grade') return lutFx + gradeFx + lookFx
  return gradeFx + lookFx + lutFx
}

/** Stages that must appear before `colourFxAfterTonemap` on an HDR source. */
export function stagesBeforeColourFx(hasHdrSource: boolean): HdrColourStage[] {
  if (!hasHdrSource) return []
  return gradeRunsAfterTonemap() ? ['source-hdr', 'tonemap-hdr-to-sdr'] : ['source-hdr']
}

/** Documented quotes for preview / HDR export paths (tests assert these strings). */
export const HDR_COLOUR_PIPELINE_QUOTES = {
  preview: PREVIEW_ORDER_QUOTE,
  exportHdrWithGrade: EXPORT_HDR_WITH_GRADE_ORDER_QUOTE,
  exportHdrNative: EXPORT_HDR_NATIVE_ORDER_QUOTE
} as const
