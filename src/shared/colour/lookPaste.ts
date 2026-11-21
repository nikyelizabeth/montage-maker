/**
 * COLOUR-C4: colour/look attribute groups for Paste Attributes.
 * Registers into the existing pasteAttributes registry — never a parallel clipboard.
 * Side-effect import from clipGrade so groups exist wherever colour loads.
 */

import { registerAttrGroup, type AttrGroupDef } from '../montage/pasteAttributes'
import { gradeOf, hasGrade, setClipGrade, type Graded } from './clipGrade'
import { clipHasUserLut, setClipUserLut, userLutOf, type WithUserLut } from './clipUserLut'
import { identityCurves, isIdentityCurves, type GradeCurves } from './gradeCurves'
import {
  gradeForClipSave,
  identityGrade,
  isIdentityAdjustments,
  isIdentityGrade,
  type GradeAdjustments,
  type GradeSpec
} from './gradeSpec'
import { identityWheels, isIdentityWheels, type GradeWheels } from './gradeWheels'

type LookItem = Graded & WithUserLut & Record<string, unknown>

const clone = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))

function mergeGrade(
  dst: LookItem,
  patch: {
    adjustments?: GradeAdjustments
    curves?: GradeCurves | null
    wheels?: GradeWheels | null
  }
): void {
  const base = gradeOf(dst)
  const next: GradeSpec = {
    version: base.version,
    workingSpace: base.workingSpace,
    adjustments: patch.adjustments ? { ...patch.adjustments } : { ...base.adjustments },
    curves: patch.curves === null ? identityCurves() : patch.curves ? clone(patch.curves) : base.curves ? clone(base.curves) : identityCurves(),
    wheels: patch.wheels === null ? identityWheels() : patch.wheels ? clone(patch.wheels) : base.wheels ? clone(base.wheels) : identityWheels()
  }
  setClipGrade(dst, next)
}

function putEffects(src: LookItem, dst: LookItem): void {
  if (src.effects === undefined) delete dst.effects
  else dst.effects = clone(src.effects)
}

const LOOK_GROUPS: AttrGroupDef[] = [
  {
    id: 'look.correction',
    label: 'Colour correction',
    hint: 'Exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation and vibrance',
    kinds: ['clip'],
    present: (s) => hasGrade(s as Graded) && !isIdentityAdjustments(gradeOf(s as Graded).adjustments),
    copy: (s, d) => {
      mergeGrade(d as LookItem, { adjustments: gradeOf(s as Graded).adjustments })
      return false
    }
  },
  {
    id: 'look.curves',
    label: 'Curves',
    hint: 'RGB and per-channel tone curves from the colour grade',
    kinds: ['clip'],
    present: (s) => {
      const g = gradeOf(s as Graded)
      return !!(g.curves && !isIdentityCurves(g.curves))
    },
    copy: (s, d) => {
      const curves = gradeOf(s as Graded).curves
      mergeGrade(d as LookItem, { curves: curves && !isIdentityCurves(curves) ? curves : null })
      return false
    }
  },
  {
    id: 'look.wheels',
    label: 'Colour wheels',
    hint: 'Lift / gamma / gain wheels from the colour grade',
    kinds: ['clip'],
    present: (s) => {
      const g = gradeOf(s as Graded)
      return !!(g.wheels && !isIdentityWheels(g.wheels))
    },
    copy: (s, d) => {
      const wheels = gradeOf(s as Graded).wheels
      mergeGrade(d as LookItem, { wheels: wheels && !isIdentityWheels(wheels) ? wheels : null })
      return false
    }
  },
  {
    id: 'look.lut',
    label: 'LUT',
    hint: 'Library or built-in user LUT (id, intensity and order vs colour)',
    kinds: ['clip'],
    present: (s) => clipHasUserLut(s as WithUserLut),
    copy: (s, d) => {
      setClipUserLut(d as WithUserLut, userLutOf(s as WithUserLut))
      return false
    }
  }
]

/** Ids of colour/look checklist groups (effects stays the built-in filters group). */
export const LOOK_ATTR_GROUP_IDS = LOOK_GROUPS.map((g) => g.id) as readonly string[]

/** Register once; safe to call again (returns false for duplicates). */
export function registerLookAttrGroups(): void {
  for (const g of LOOK_GROUPS) registerAttrGroup(g)
}

registerLookAttrGroups()

/** Snapshot look parts from a clip-like item for a named preset (no media paths). */
export function snapshotLookParts(src: LookItem): {
  grade?: GradeSpec
  userLut?: ReturnType<typeof userLutOf>
  effects?: unknown
} {
  const out: { grade?: GradeSpec; userLut?: ReturnType<typeof userLutOf>; effects?: unknown } = {}
  const g = gradeOf(src)
  if (!isIdentityGrade(g)) {
    const saved = gradeForClipSave(g)
    if (saved) out.grade = saved
  }
  const lut = userLutOf(src)
  if (lut.id) out.userLut = { ...lut }
  if (src.effects !== undefined) out.effects = clone(src.effects)
  return out
}

/** Apply selected look parts onto a clip (mutates). Used by look-preset apply. */
export function applyLookParts(
  dst: LookItem,
  parts: {
    correction?: boolean
    curves?: boolean
    wheels?: boolean
    lut?: boolean
    effects?: boolean
  },
  src: {
    grade?: GradeSpec
    userLut?: ReturnType<typeof userLutOf>
    effects?: unknown
  }
): void {
  const g = src.grade ? gradeOf({ grade: src.grade }) : identityGrade()
  if (parts.correction || parts.curves || parts.wheels) {
    mergeGrade(dst, {
      adjustments: parts.correction ? g.adjustments : undefined,
      curves: parts.curves ? (g.curves && !isIdentityCurves(g.curves) ? g.curves : null) : undefined,
      wheels: parts.wheels ? (g.wheels && !isIdentityWheels(g.wheels) ? g.wheels : null) : undefined
    })
  }
  if (parts.lut) setClipUserLut(dst, src.userLut ?? null)
  if (parts.effects) {
    if (src.effects === undefined) delete dst.effects
    else dst.effects = clone(src.effects)
  }
}

/** Re-export putEffects for tests that assert effects stay on the existing group. */
export { putEffects }
