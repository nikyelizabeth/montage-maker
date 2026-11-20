/**
 * VOR declarations for nondestructive colour grades (1.6.19).
 * Stubs only: not in OPERATIONS yet (parity fixtures land with COLOUR-K5).
 * colourSpace is display-rgb8 to match the 1.6.19 display-referred edit space.
 * Existing look.* ops stay display-rgb8 and are unchanged.
 */

import type { ImplRef, OperationDef, ParamSpec } from './types'

const CONST = ['constant'] as const
const KF = ['constant', 'keyframes'] as const

const ratioParam = (id: string, min: number, max: number, drivers: readonly ('constant' | 'keyframes')[] = CONST): ParamSpec => ({
  id,
  unit: 'ratio',
  min,
  max,
  default: 0,
  drivers
})

const impl = (backend: ImplRef['backend'], level: ImplRef['level'], file: string, symbol: string): ImplRef => ({
  backend,
  level,
  file,
  symbol
})

const STD_TOLERANCE = { meanAbsDiff: 3 }

/**
 * Primary grade op: the ten K5 adjustments as parameters.
 * COLOUR-C1 curves/wheels live on GradeSpec and share the same CPU/LUT bake
 * (`applyFullGradeRgb01` / `bakeGradeLut`); they are not separate VOR ops yet.
 */
export const GRADE_ADJUST: OperationDef = {
  id: 'grade.adjust',
  version: 1,
  group: 'grade',
  label: 'Colour grade',
  params: [
    { id: 'exposure', unit: 'none', min: -5, max: 5, default: 0, drivers: KF },
    ratioParam('contrast', -1, 1, KF),
    ratioParam('highlights', -1, 1, KF),
    ratioParam('shadows', -1, 1, KF),
    ratioParam('whites', -1, 1, KF),
    ratioParam('blacks', -1, 1, KF),
    ratioParam('temperature', -1, 1, KF),
    ratioParam('tint', -1, 1, KF),
    ratioParam('saturation', -1, 1, KF),
    ratioParam('vibrance', -1, 1, KF)
  ],
  colourSpace: 'display-rgb8',
  alpha: 'preserve',
  time: 'none',
  determinism: 'tolerance',
  tolerance: STD_TOLERANCE,
  cost: { class: 'moderate', weight: 2 },
  live: 'reduced-quality',
  outOfCore: { class: 'per-pixel' },
  previewVariant: {
    skippable: false,
    reducedResolution: 'same',
    note: 'grade changes the picture; never skip on playback once wired'
  },
  impls: [
    // Preview/export symbols land in COLOUR-K5; CPU stub proves the contract today.
    impl('cpu', 'native', 'src/shared/colour/gradeSpec.ts', 'applyGradeRgba8IdentityOnly'),
    impl('ffmpeg', 'fallback', 'src/shared/colour/gradeSpec.ts', 'applyGradeRgba8IdentityOnly'),
    impl('preview-canvas', 'fallback', 'src/shared/colour/gradeSpec.ts', 'applyGradeRgba8IdentityOnly')
  ],
  cpuPath: 'explicit-fallback',
  parity: { id: 'grade.adjust' }
}

/** Grade ops declared for later render/preview wiring. Not merged into OPERATIONS until fixtures exist. */
export const GRADE_OPERATIONS: readonly OperationDef[] = [GRADE_ADJUST]

const BY_ID: ReadonlyMap<string, OperationDef> = new Map(GRADE_OPERATIONS.map((o) => [o.id, o]))

export const gradeOperation = (id: string): OperationDef | undefined => BY_ID.get(id)

/** Working colour space carried on grade ops (1.6.19 display-referred). */
export const gradeOpColourSpace = (): OperationDef['colourSpace'] => GRADE_ADJUST.colourSpace
