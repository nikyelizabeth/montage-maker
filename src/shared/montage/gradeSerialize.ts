/**
 * GradeSpec serialization helpers for project JSON.
 * Old projects without a grade field open as identity (no look change).
 * Identity grades are omitted on save so untouched files stay field-free until the user grades.
 * Does not wire GradeSpec into Project yet — COLOUR-K5 owns that.
 */

import {
  GRADE_SPEC_VERSION,
  cleanGradeSpec,
  identityGrade,
  isIdentityGrade,
  type GradeSpec
} from '../colour/gradeSpec'

export { GRADE_SPEC_VERSION, cleanGradeSpec, identityGrade, isIdentityGrade, type GradeSpec }

/** Read a grade from hostile project JSON; missing/invalid → identity. */
export function parseGradeSpec(raw: unknown): GradeSpec {
  return cleanGradeSpec(raw)
}

/**
 * Value to persist on a project/clip/panel/scene.
 * Returns undefined for identity so old projects stay field-free until graded.
 */
export function gradeSpecForSave(grade: GradeSpec | null | undefined): GradeSpec | undefined {
  if (grade == null || isIdentityGrade(grade)) return undefined
  return {
    version: GRADE_SPEC_VERSION,
    workingSpace: grade.workingSpace,
    adjustments: { ...grade.adjustments }
  }
}

/**
 * Extract a grade from a project-like object that may carry `grade` (future) or nothing (today).
 * Never mutates `raw`; never invents a non-identity grade from missing data.
 */
export function gradeFromProjectFields(raw: unknown): GradeSpec {
  if (raw == null || typeof raw !== 'object') return identityGrade()
  const o = raw as Record<string, unknown>
  if (!('grade' in o)) return identityGrade()
  return parseGradeSpec(o.grade)
}
