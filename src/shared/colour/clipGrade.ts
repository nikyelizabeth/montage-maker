/**
 * Clip-level GradeSpec attachment (COLOUR-K5).
 * Extends ClipInstance / timeline Clip via declaration merging so Owns stay in colour/
 * without editing model.ts / timeline.ts inventory contracts beyond optional fields.
 *
 * Old projects: missing `grade` → identity (no picture change). Identity omitted on save.
 */

import type { Arrangement } from '../montage/model'
import type { Timeline } from '../timeline'
import { bakeGradeCube, gradeCacheKey } from './bake'
import {
  cleanGradeSpec,
  gradeForClipSave,
  identityGrade,
  isIdentityGrade,
  type GradeAdjustments,
  type GradeSpec
} from './gradeSpec'
/* COLOUR-C4: look.* Paste Attributes groups are registered by importing ./lookPaste directly
   (renderer paste store, oplayer defs). Not imported here: lookPaste imports this module. */

export type Graded = { grade?: GradeSpec }

declare module '../montage/model' {
  interface ClipInstance {
    /** Nondestructive colour grade (COLOUR-K5). Absent = identity. */
    grade?: GradeSpec
  }
}

declare module '../timeline' {
  interface Clip {
    /** Copied from ClipInstance for export/preview parity (COLOUR-K5). */
    grade?: GradeSpec
  }
}

/** Read grade from a clip-like object; missing/invalid → identity. */
export function gradeOf(raw: Graded | null | undefined): GradeSpec {
  if (!raw || raw.grade == null) return identityGrade()
  return cleanGradeSpec(raw.grade)
}

/** True when the clip carries a non-identity grade. */
export function hasGrade(raw: Graded | null | undefined): boolean {
  return !isIdentityGrade(gradeOf(raw))
}

/** Set or clear a clip grade (mutates). Identity clears the field. */
export function setClipGrade(c: Graded, grade: GradeSpec | GradeAdjustments | null | undefined): void {
  if (grade == null) {
    delete c.grade
    return
  }
  const g =
    'adjustments' in (grade as GradeSpec)
      ? cleanGradeSpec(grade)
      : cleanGradeSpec({ adjustments: grade as GradeAdjustments })
  const saved = gradeForClipSave(g)
  if (saved) c.grade = saved
  else delete c.grade
}

/**
 * Copy grades from arrangement ClipInstances onto timeline Clips (same panel/clip index).
 * Call after `sceneTimeline` so export sees grades without changing generate.ts.
 */
export function attachGradesToTimeline(a: Arrangement, sceneIndex: number, timeline: Timeline): void {
  const scene = a.scenes[sceneIndex]
  if (!scene) return
  for (const panel of scene.panels) {
    const lane = timeline.lanes.find((l) => l.panel === panel.index)
    if (!lane) continue
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((q) => q.index === panel.mirrorOf) ?? panel)
    const n = Math.min(lane.clips.length, src.clips.length)
    for (let i = 0; i < n; i++) {
      const g = gradeOf(src.clips[i])
      if (isIdentityGrade(g)) delete lane.clips[i]!.grade
      else lane.clips[i]!.grade = g
    }
  }
}

/** Segment-cache key part (empty when identity). */
export function gradeKeyPart(grade: GradeSpec | null | undefined): string {
  return gradeCacheKey(grade)
}

/** Write-ready cube text for a grade (identity still produces a noop cube if forced). */
export function gradeCubeText(grade: GradeSpec, size?: number): string {
  return bakeGradeCube(grade, size)
}
