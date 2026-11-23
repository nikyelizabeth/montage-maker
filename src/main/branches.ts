/**
 * Branch persistence (BRANCH-core). No new store, no new crypto: the branches block rides inside the SAME project
 * file, written by the caller-supplied sealed atomic writer (the existing `writeProjectFile` / `sealProject` path).
 * Existing snapshot APIs are used only for the SAFETY copies taken before an operation (`defaultSafety`); branch heads
 * never live in the snapshot folder and no branch name is written to a snapshot label.
 *
 * Every operation is: unlocked check -> pure edit in memory -> safety copy -> ONE atomic write. A kill, lock or write
 * failure before the write leaves the file unchanged (the inputs are never mutated either). Each result carries
 * `undo`, the project as it was, so the caller can make the whole operation one undo step.
 */
import { applyMerge, planMerge, type MergePlan, type MergeResult, type MergeSelection } from '../shared/branches/merge'
import { applyDoc, branchDoc, createBranch, deleteBranch, recordMerge, renameBranch, switchBranch, activeBranchId, type BranchDoc } from '../shared/branches/model'
import { withRequires } from '../shared/montage/migrate'
import type { Project } from '../shared/types'
import type { ProjectWriter } from './variations'

export interface BranchDeps {
  /** Writes `value` as the whole project file (atomic + sealed for protected projects). */
  write: ProjectWriter
  /** Takes the before-operation snapshot + rolling backup. A failure aborts the operation (nothing is written). */
  safety?: (file: string) => Promise<void>
  /** False when the profile/project lock is gone: the in-memory result is discarded and nothing is written. */
  unlocked?: () => boolean
  now?: () => number
}

export interface BranchOutcome {
  project: Project
  /** The project as it was before the operation (one undo step restores it). */
  undo: Project
}

const LOCKED = 'The project is locked, so nothing was changed.'

/** Rolling backup + before-operation snapshot through the existing storage APIs (loaded lazily: storage needs Electron). */
export async function defaultSafety(file: string, keep = 20): Promise<void> {
  const s = await import('./storage')
  await s.rollingBackupProject(file)
  await s.snapshotProject(file, 'before-operation', keep)
}

async function commit(file: string, before: Project, next: Project, deps: BranchDeps): Promise<BranchOutcome> {
  if (deps.unlocked && !deps.unlocked()) throw new Error(LOCKED)
  if (deps.safety) await deps.safety(file)
  // Re-check after the (slow) safety copy: a lock during it must not be followed by a write.
  if (deps.unlocked && !deps.unlocked()) throw new Error(LOCKED)
  const stamped = withRequires(next) as Project
  await deps.write(file, stamped)
  return { project: stamped, undo: before }
}

const nowOf = (d: BranchDeps): number => (d.now ?? Date.now)()
const refuse = (what: string): never => {
  throw new Error(what)
}

export async function createBranchFile(file: string, project: Project, spec: { id: string; name: string }, deps: BranchDeps): Promise<BranchOutcome> {
  const next = createBranch(project, { ...spec, now: nowOf(deps) }) ?? refuse('That branch could not be created (empty or duplicate name, or too many branches).')
  return commit(file, project, next, deps)
}

export async function switchBranchFile(file: string, project: Project, id: string, deps: BranchDeps): Promise<BranchOutcome> {
  const next = switchBranch(project, id, nowOf(deps)) ?? refuse('That branch cannot be switched to.')
  return commit(file, project, next, deps)
}

export async function renameBranchFile(file: string, project: Project, id: string, name: string, deps: BranchDeps): Promise<BranchOutcome> {
  const next = renameBranch(project, id, name, nowOf(deps)) ?? refuse('That branch could not be renamed.')
  return commit(file, project, next, deps)
}

/** `main` and the active branch are refused; media, sources and keys are never touched. */
export async function deleteBranchFile(file: string, project: Project, id: string, deps: BranchDeps): Promise<BranchOutcome> {
  const next = deleteBranch(project, id, nowOf(deps)) ?? refuse('That branch cannot be deleted (main and the active branch stay).')
  return commit(file, project, next, deps)
}

const sourceIdsOf = (p: Project): Set<string> => new Set([...p.media, ...(p.layerMedia ?? []), ...p.audio].map((m) => m.id))

function parts(project: Project, from: string): { base: BranchDoc; ours: BranchDoc; theirs: BranchDoc } {
  const theirs = branchDoc(project, from) ?? refuse('That branch has nothing to merge.')
  const base = project.branches?.branches.find((b) => b.id === from)?.base ?? refuse('That branch has no fork point to merge from.')
  return { base: base as BranchDoc, ours: branchDoc(project, activeBranchId(project)) as BranchDoc, theirs: theirs as BranchDoc }
}

/** Plan only (no write): what merging `from` into the active branch would do. */
export function planBranchMerge(project: Project, from: string): MergePlan {
  if (from === activeBranchId(project)) refuse('A branch cannot be merged into itself.')
  const { base, ours, theirs } = parts(project, from)
  return planMerge(base, ours, theirs, { sourceIds: sourceIdsOf(project) })
}

/**
 * Applies the selected changes of `from` into the active branch: one atomic write, one undo step. Unselected, refused
 * and unresolved items are left as they are and reported in `result`.
 */
export async function mergeBranchFile(
  file: string,
  project: Project,
  from: string,
  sel: MergeSelection,
  deps: BranchDeps
): Promise<BranchOutcome & { result: MergeResult }> {
  if (from === activeBranchId(project)) refuse('A branch cannot be merged into itself.')
  const { base, ours, theirs } = parts(project, from)
  const sourceIds = sourceIdsOf(project)
  const plan = planMerge(base, ours, theirs, { sourceIds })
  const result = applyMerge(ours, theirs, plan, sel, { sourceIds })
  if (!result.applied.length) refuse('Nothing was selected that can be applied.')
  const merged = recordMerge(applyDoc(project, result.doc), activeBranchId(project), from, nowOf(deps))
  const out = await commit(file, project, merged, deps)
  return { ...out, result }
}
