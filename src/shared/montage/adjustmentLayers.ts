/**
 * Adjustment layers (LAY-adjustment / SF-3).
 *
 * A registered overlay with `adjustment: true` applies the shared GradeSpec bake (COLOUR-K5)
 * to everything already drawn beneath it within its time range, box and vector mask —
 * nondestructively. No parallel colour engine; clip grades and looks stay as they are.
 *
 * Evaluation order (preview + FFmpeg): background → panels (with clip grades) → frameLook →
 * overlays bottom→top. An adjustment reads the buffer beneath and writes the graded mix back;
 * overlays above it are drawn later and stay ungraded. Overlapping adjustments chain in stack order.
 *
 * Capability: CPU / offline RGBA (canvas getImageData + FFmpeg lut3d). Real-time GPU compositor
 * is not required; if the preview canvas is tainted, the adjustment is skipped for that frame
 * (honest fallback — export still applies).
 */
import { applyGradeRgba8 } from '../colour/bake'
import {
  cleanGradeSpec,
  gradeForClipSave,
  identityGrade,
  isIdentityGrade,
  type GradeAdjustments,
  type GradeSpec
} from '../colour/gradeSpec'
import type { Arrangement, Layer } from './model'
import { masksActive, stackCoverageAt, type VectorMask } from './maskOps'

/** Project `requires` when any overlay is an adjustment layer. */
export const ADJUSTMENT_LAYER_FEATURE = 'adjustment-layers'

declare module './model' {
  interface Layer {
    /**
     * When true, this overlay grades the picture beneath (no media / shape / preset).
     * Absent = ordinary media/shape/preset overlay (old projects unchanged).
     */
    adjustment?: true
    /**
     * GradeSpec for adjustment layers (COLOUR-K5 bake). Absent / identity = no colour change
     * (opacity + mask alone still mix). Never a second colour engine.
     */
    grade?: GradeSpec
  }
}

/** True when this layer is an adjustment (below-only grade), not a media overlay. */
export function isAdjustmentLayer(l: Pick<Layer, 'adjustment'> | null | undefined): boolean {
  return l?.adjustment === true
}

/** Read grade; missing/invalid → identity. */
export function adjustmentGradeOf(l: Pick<Layer, 'grade'> | null | undefined): GradeSpec {
  if (!l || l.grade == null) return identityGrade()
  return cleanGradeSpec(l.grade)
}

/** True when the layer would change the picture under it (non-identity grade or masked/soft opacity). */
export function adjustmentActive(l: Layer | null | undefined): boolean {
  if (!isAdjustmentLayer(l)) return false
  const op = l!.opacity ?? 1
  if (op <= 0) return false
  if (!isIdentityGrade(adjustmentGradeOf(l)) || masksActive(l!.masks) || op < 1) return true
  // Identity grade + full opacity + no mask still "occupies" the stack but is a no-op visually.
  return false
}

/** Set or clear the grade on an adjustment layer. Identity clears the field. */
export function setAdjustmentGrade(l: Layer, grade: GradeSpec | GradeAdjustments | null | undefined): void {
  if (!isAdjustmentLayer(l)) return
  if (grade == null) {
    delete l.grade
    return
  }
  const g =
    'adjustments' in (grade as GradeSpec)
      ? cleanGradeSpec(grade as GradeSpec)
      : cleanGradeSpec({ adjustments: grade as GradeAdjustments })
  const saved = gradeForClipSave(g)
  if (saved) l.grade = saved
  else delete l.grade
}

/**
 * Apply an adjustment to an RGBA8 region already containing the picture beneath the layer box.
 * Writes `out = lerp(under, grade(under), opacity * maskCoverage)` in place (or into `out`).
 * Alpha channel is left unchanged (compositing uses RGB replace of the box).
 */
export function applyAdjustmentRgba8(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  grade: GradeSpec,
  opacity = 1,
  masks?: VectorMask[] | null,
  out?: Uint8ClampedArray | Uint8Array
): Uint8ClampedArray | Uint8Array {
  const dest = out ?? rgba
  const op = Math.max(0, Math.min(1, opacity))
  const g = cleanGradeSpec(grade)
  const n = w * h
  if (n <= 0 || op <= 0) {
    if (dest !== rgba) dest.set(rgba)
    return dest
  }
  // Grade into a scratch buffer so we can lerp with the original under.
  const graded = new Uint8ClampedArray(rgba.length)
  applyGradeRgba8(rgba, g, 1, graded)
  const useMask = masksActive(masks)
  for (let y = 0; y < h; y++) {
    const ny = (y + 0.5) / h
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const keep = useMask ? op * stackCoverageAt((x + 0.5) / w, ny, masks!) : op
      if (keep <= 0) {
        if (dest !== rgba) {
          dest[i] = rgba[i]!
          dest[i + 1] = rgba[i + 1]!
          dest[i + 2] = rgba[i + 2]!
          dest[i + 3] = rgba[i + 3]!
        }
        continue
      }
      if (keep >= 1) {
        dest[i] = graded[i]!
        dest[i + 1] = graded[i + 1]!
        dest[i + 2] = graded[i + 2]!
        dest[i + 3] = rgba[i + 3]!
        continue
      }
      dest[i] = Math.round(rgba[i]! * (1 - keep) + graded[i]! * keep)
      dest[i + 1] = Math.round(rgba[i + 1]! * (1 - keep) + graded[i + 1]! * keep)
      dest[i + 2] = Math.round(rgba[i + 2]! * (1 - keep) + graded[i + 2]! * keep)
      dest[i + 3] = rgba[i + 3]!
    }
  }
  return dest
}

/** Any overlay stamped as an adjustment layer (including identity grade). */
export function arrangementUsesAdjustmentLayers(a: Arrangement): boolean {
  return !!a.layers?.some((l) => isAdjustmentLayer(l))
}

/** Default new adjustment: full-frame, 5 s from playhead caller, mild exposure so it is visible. */
export function defaultAdjustmentLayer(
  id: string,
  timing: Pick<Layer, 'start' | 'duration' | 'target' | 'scene' | 'panel' | 'clip'>
): Layer {
  return {
    id,
    name: 'Adjustment',
    adjustment: true,
    grade: cleanGradeSpec({ adjustments: { ...identityGrade().adjustments, exposure: 0.4 } }),
    ...timing,
    x: 0,
    y: 0,
    w: 1,
    h: 1
  }
}
