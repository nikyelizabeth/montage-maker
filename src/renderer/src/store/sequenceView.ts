import type { Patch } from 'immer'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'

/**
 * Active-sequence editing view (TL-sequence-tabs, design A'). The saved project is unchanged: the primary
 * sequence is `arrangement`, the others live in `sequences`. While another sequence is active the editor works
 * on a *view* where that sequence's arrangement is presented as `arrangement`; patches made on the view are
 * rewritten back to the real location before they are recorded, so undo/redo stay valid whichever sequence
 * is active. Pure; no store state.
 */

const cache = new WeakMap<Project, Map<string, Project>>()

/** Index of sequence `id` in `project.sequences`, or -1 (also for the primary sequence). */
export function sequenceIndex(project: Pick<Project, 'sequences'>, id: string): number {
  return project.sequences?.findIndex((s) => s.id === id) ?? -1
}

/** True when `id` names an extra sequence whose arrangement this build can read. */
export function isEditableOther(project: Project, id: string): boolean {
  if (id === MAIN_SEQUENCE_ID) return false
  const a = project.sequences?.find((s) => s.id === id)?.arrangement
  return !!a && Array.isArray(a.scenes)
}

/**
 * The project as the active sequence's editor sees it. Identity for the primary sequence and for an unknown
 * id; otherwise memoised per (project, id) so React selectors get a stable object.
 */
export function editView(project: Project, activeId: string): Project {
  if (!isEditableOther(project, activeId)) return project
  let byId = cache.get(project)
  if (!byId) cache.set(project, (byId = new Map()))
  let v = byId.get(activeId)
  if (!v) {
    v = { ...project, arrangement: project.sequences!.find((s) => s.id === activeId)!.arrangement }
    byId.set(activeId, v)
  }
  return v
}

/**
 * Patches recorded on `editView(project, activeId)` -> patches for the real project. `project` is the real
 * project the patches will be applied to. Paths under `arrangement` move under `sequences/<index>/arrangement`;
 * everything else is unchanged. Identity for the primary sequence.
 */
export function rewritePatchPaths(patches: Patch[], project: Pick<Project, 'sequences'>, activeId: string): Patch[] {
  if (activeId === MAIN_SEQUENCE_ID) return patches
  const i = sequenceIndex(project, activeId)
  if (i < 0) throw new Error(`Sequence ${activeId} is not in the project`)
  return patches.map((p) => (p.path[0] === 'arrangement' ? { ...p, path: ['sequences', i, 'arrangement', ...p.path.slice(1)] } : p))
}
