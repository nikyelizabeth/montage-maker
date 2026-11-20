/**
 * COLOUR-HDR: where the nondestructive colour grade sits relative to HDR tone-map
 * (preview) and HDR output (export). Spec: docs/spec/2026-11-20-grade-spec.md,
 * docs/spec/2026-11-05-colour-policy.md §5. Policy flag: HDR_PREVIEW_ALLOWED.
 *
 * Manager default (1.6.19): tone-map HDR→SDR for preview, then apply the
 * display-referred grade. Export uses the same working path when a grade is
 * present (SDR-limited HDR export). No new HDR delivery codecs.
 *
 * MaxCLL / MaxFALL / mastering metadata stay on the existing `hdr.ts` path
 * (`hdrMetaFor` / `x265OutParams`); grades do not rewrite that SEI.
 */

import { HDR_PREVIEW_ALLOWED } from './policy'

/** One named stage in the colour × HDR pipeline (quoted by tests and help). */
export type HdrColourStage =
  | 'source-hdr'
  | 'tonemap-hdr-to-sdr'
  | 'display-referred-grade'
  | 'creative-looks'
  | 'user-lut'
  | 'sdr-to-hdr-output'
  | 'hdr-native-to-output'
  | 'sdr-preview-display'
  | 'sdr-export-tags'

/**
 * Preview order while `HDR_PREVIEW_ALLOWED` is false (today).
 * Quote: source-hdr → tonemap-hdr-to-sdr → display-referred-grade → creative-looks → user-lut → sdr-preview-display
 */
export const PREVIEW_GRADE_AFTER_TONEMAP: readonly HdrColourStage[] = [
  'source-hdr',
  'tonemap-hdr-to-sdr',
  'display-referred-grade',
  'creative-looks',
  'user-lut',
  'sdr-preview-display'
] as const

/**
 * SDR export / SDR-limited HDR export with a grade (or looks that force the SDR route).
 * Quote: source-hdr → tonemap-hdr-to-sdr → display-referred-grade → creative-looks → user-lut → sdr-to-hdr-output
 * (last stage omitted for plain SDR export — ends at sdr-export-tags instead).
 */
export const EXPORT_SDR_LIMITED_WITH_GRADE: readonly HdrColourStage[] = [
  'source-hdr',
  'tonemap-hdr-to-sdr',
  'display-referred-grade',
  'creative-looks',
  'user-lut',
  'sdr-to-hdr-output'
] as const

/** Plain SDR export (no HDR settings): same grade placement, tagged as SDR out. */
export const EXPORT_SDR_WITH_GRADE: readonly HdrColourStage[] = [
  'source-hdr',
  'tonemap-hdr-to-sdr',
  'display-referred-grade',
  'creative-looks',
  'user-lut',
  'sdr-export-tags'
] as const

/**
 * HDR-native export (no grade, no looks, black/blur bars). Grade is never applied here —
 * a non-identity grade forces the SDR-limited path above.
 * Quote: source-hdr → hdr-native-to-output
 */
export const EXPORT_HDR_NATIVE_NO_GRADE: readonly HdrColourStage[] = ['source-hdr', 'hdr-native-to-output'] as const

/** Human-readable arrow string for a stage list (tests assert exact quotes). */
export function quoteHdrColourOrder(stages: readonly HdrColourStage[]): string {
  return stages.join(' → ')
}

/** True while preview must stay tone-mapped SDR (policy). */
export function previewRequiresTonemapBeforeGrade(): boolean {
  return HDR_PREVIEW_ALLOWED === false
}

/**
 * Grade always runs after HDR→SDR tonemap in the current product policy.
 * When HDR preview is eventually allowed, this contract must be revisited (not flipped silently).
 */
export function gradeRunsAfterTonemap(): boolean {
  return previewRequiresTonemapBeforeGrade()
}

/** Canonical preview quote used by help + tests. */
export const PREVIEW_ORDER_QUOTE = quoteHdrColourOrder(PREVIEW_GRADE_AFTER_TONEMAP)

/** Canonical export (HDR with grade → SDR-limited) quote. */
export const EXPORT_HDR_WITH_GRADE_ORDER_QUOTE = quoteHdrColourOrder(EXPORT_SDR_LIMITED_WITH_GRADE)

/** Canonical HDR-native (no grade) quote. */
export const EXPORT_HDR_NATIVE_ORDER_QUOTE = quoteHdrColourOrder(EXPORT_HDR_NATIVE_NO_GRADE)
