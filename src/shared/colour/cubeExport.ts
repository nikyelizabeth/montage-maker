/**
 * User-facing grade → `.cube` exporter (COLOUR-SF12).
 * Separate from J2K DCI XYZ helpers (`jpeg2000.ts` / `jpeg2000Export.ts`).
 *
 * Bakes GradeSpec (+ optional active user LUT) into one Iridas 3D cube with
 * colour-space metadata comments. Looks (`ffLook`) are not included.
 *
 * Composition (default): lattice RGB → colour grade → user LUT (intensity blend).
 * `lut-then-grade` swaps grade ↔ user LUT. Working space: GradeSpec.workingSpace
 * (1.6.19: display-srgb / Rec.709 SDR).
 */

import { applyGradeRgb01, scaleAdjustments } from './gradeMath'
import { cleanGradeSpec, identityGrade, isIdentityGrade, type GradeSpec } from './gradeSpec'
import { CUBE_MAX_SIZE, type ParsedCube } from './cubeParse'
import { applyUserLutRgb01, DEFAULT_LUT_ORDER, type LutOrder } from './userLut'
import type { WorkingSpace } from './policy'

/** Allowed export lattice sizes (task + Resolve/Adobe common sizes). */
export const EXPORT_LUT_SIZES = [17, 33, 65] as const
export type ExportLutSize = (typeof EXPORT_LUT_SIZES)[number]

export const DEFAULT_EXPORT_LUT_SIZE: ExportLutSize = 33

export interface ExportLutOptions {
  /** Lattice edge; clamped to 17 / 33 / 65. */
  size?: number
  title?: string
  /** Parsed Library / built-in cube when “include active user LUT” is on. */
  userLut?: ParsedCube | null
  /** 0..1 intensity for the user LUT blend. */
  userLutIntensity?: number
  /** Same order as clip `userLut.order`. */
  order?: LutOrder
  /** Override metadata working-space tag (defaults to grade.workingSpace). */
  workingSpace?: WorkingSpace
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Snap to the nearest allowed export size (17 / 33 / 65). */
export function clampExportLutSize(size: number | undefined): ExportLutSize {
  const n = typeof size === 'number' && Number.isFinite(size) ? Math.round(size) : DEFAULT_EXPORT_LUT_SIZE
  let best: ExportLutSize = DEFAULT_EXPORT_LUT_SIZE
  let bestDist = Infinity
  for (const s of EXPORT_LUT_SIZES) {
    const d = Math.abs(s - n)
    if (d < bestDist) {
      best = s
      bestDist = d
    }
  }
  return best
}

function metaLines(opts: {
  workingSpace: WorkingSpace
  order: LutOrder
  includeUserLut: boolean
  gradeIdentity: boolean
}): string[] {
  const composition = opts.includeUserLut
    ? opts.order === 'lut-then-grade'
      ? 'user-lut then colour-grade (looks omitted)'
      : 'colour-grade then user-lut (looks omitted)'
    : 'colour-grade only (looks omitted)'
  return [
    `# Montage Mirage export LUT (COLOUR-SF12)`,
    `# COLOUR_SPACE ${opts.workingSpace}`,
    `# PRIMARIES rec709`,
    `# TRANSFER sdr`,
    `# COMPOSITION ${composition}`,
    `# GRADE ${opts.gradeIdentity ? 'identity' : 'adjusted'}`,
    `# Not a J2K/DCI XYZ cinema cube.`
  ]
}

/**
 * Bake grade (+ optional user LUT) into Iridas `.cube` text with metadata.
 * Domain is 0..1 display-referred; blue-major lattice order.
 */
export function exportGradeAsCube(grade: GradeSpec | null | undefined, opts: ExportLutOptions = {}): string {
  const g = cleanGradeSpec(grade ?? identityGrade())
  const size = clampExportLutSize(opts.size)
  if (size > CUBE_MAX_SIZE) throw new Error(`Export LUT size ${size} exceeds max ${CUBE_MAX_SIZE}`)
  const order: LutOrder = opts.order === 'lut-then-grade' ? 'lut-then-grade' : DEFAULT_LUT_ORDER
  const userLut = opts.userLut ?? null
  const lutIntensity = clamp01(typeof opts.userLutIntensity === 'number' ? opts.userLutIntensity : 1)
  const includeUserLut = Boolean(userLut && lutIntensity > 0)
  const workingSpace: WorkingSpace = opts.workingSpace ?? g.workingSpace
  const title = (opts.title ?? 'Montage Mirage grade').replace(/"/g, '').trim() || 'Montage Mirage grade'
  const adj = scaleAdjustments(g.adjustments, 1)
  const gradeId = isIdentityGrade(g)

  const max = size - 1
  const lines: string[] = [
    ...metaLines({ workingSpace, order, includeUserLut, gradeIdentity: gradeId }),
    `TITLE "${title}"`,
    `DOMAIN_MIN 0 0 0`,
    `DOMAIN_MAX 1 1 1`,
    `LUT_3D_SIZE ${size}`
  ]

  const applyGrade = (r: number, gv: number, b: number): [number, number, number] =>
    gradeId ? [r, gv, b] : applyGradeRgb01(r, gv, b, adj)

  const applyLut = (r: number, gv: number, b: number): [number, number, number] =>
    includeUserLut && userLut ? applyUserLutRgb01(r, gv, b, userLut, lutIntensity) : [r, gv, b]

  for (let bi = 0; bi < size; bi++) {
    const b = bi / max
    for (let gi = 0; gi < size; gi++) {
      const gv = gi / max
      for (let ri = 0; ri < size; ri++) {
        const r = ri / max
        let ro: number
        let go: number
        let bo: number
        if (order === 'lut-then-grade') {
          ;[ro, go, bo] = applyLut(r, gv, b)
          ;[ro, go, bo] = applyGrade(ro, go, bo)
        } else {
          ;[ro, go, bo] = applyGrade(r, gv, b)
          ;[ro, go, bo] = applyLut(ro, go, bo)
        }
        lines.push(`${clamp01(ro).toFixed(6)} ${clamp01(go).toFixed(6)} ${clamp01(bo).toFixed(6)}`)
      }
    }
  }
  return lines.join('\n') + '\n'
}

/** Identity export cube (size snapped) — round-trip fixture for tests / re-import. */
export function identityExportCube(size: number = DEFAULT_EXPORT_LUT_SIZE): string {
  return exportGradeAsCube(identityGrade(), { size, title: 'Montage Mirage identity' })
}
