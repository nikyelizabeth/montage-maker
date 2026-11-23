/**
 * Branches UI model (BRANCH-UI): thin renderer glue over the pure BRANCH-core ops in `shared/branches`.
 * Every operation (create, switch, rename, delete, merge) is ONE `store.edit` step, so Undo/Redo restore the whole
 * project and nothing is half applied. The branches block lives inside the sealed project (BRANCH-core): branch names and
 * documents are never written anywhere else. Nothing here deletes media or touches a file.
 */
import { castDraft } from 'immer'
import { useSyncExternalStore } from 'react'
import { withRequires } from '../../../shared/montage/migrate'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import {
  MAIN_BRANCH, MAX_BRANCHES, activeBranchId, applyDoc, branchDoc, branchHistory, createBranch, deleteBranch, listBranches, recordMerge, renameBranch, switchBranch,
  usesBranches, type BranchEvent, type BranchInfo
} from '../../../shared/branches/model'
import { applyMerge, planMerge, type MergePlan, type MergeResult, type MergeSelection, type PlanItem } from '../../../shared/branches/merge'
import { collectItems, itemKey } from '../../../shared/variations/model'
import { formatClock } from '../../../shared/extract'
import type { Project } from '../../../shared/types'
import * as store from './project'

export { MAIN_BRANCH, MAX_BRANCHES }
export type { BranchEvent, BranchInfo, MergePlan, PlanItem }

export const currentProject = (): Project => store.getState().project
export const hasBranches = (p: Project = currentProject()): boolean => usesBranches(p.branches)
export const branchInfos = (p: Project = currentProject()): BranchInfo[] => listBranches(p)
export const activeBranch = (p: Project = currentProject()): BranchInfo => branchInfos(p).find((b) => b.active) ?? branchInfos(p)[0]
export const historyOf = (p: Project = currentProject()): BranchEvent[] => branchHistory(p)

let counter = 0
const newBranchId = (): string => `br-${(globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${(counter += 1)}`).slice(0, 12)}`

/** Why branches cannot be changed right now (null when they can). Branches cover the main arrangement. */
export function branchRefusal(): string | null {
  return store.getState().activeSequence !== MAIN_SEQUENCE_ID ? 'Branches cover the main arrangement. Switch back to the main sequence first.' : null
}

const sourceIdsOf = (p: Project): Set<string> => new Set([...p.media, ...(p.layerMedia ?? []), ...p.audio].map((m) => m.id))

/** Replaces the branchable parts of the draft with `next` (a project derived from the current one) as ONE undo step. */
function commit(label: string, next: Project): void {
  const stamped = withRequires(next) as Project
  store.edit(label, (d) => {
    d.arrangement = castDraft(stamped.arrangement)
    if ('audioMix' in stamped.render && stamped.render.audioMix !== undefined) d.render.audioMix = castDraft(stamped.render.audioMix)
    else delete (d.render as { audioMix?: unknown }).audioMix
    for (const k of ['music', 'variations', 'branches', 'requires'] as const) {
      if (stamped[k]) (d as unknown as Record<string, unknown>)[k] = castDraft(stamped[k])
      else delete (d as unknown as Record<string, unknown>)[k]
    }
  })
}

const run = (label: string, make: (p: Project) => Project | null, why: string): string | null => {
  const bad = branchRefusal()
  if (bad) return bad
  const next = make(currentProject())
  if (!next) return why
  commit(label, next)
  return null
}

export function createNewBranch(name: string): string | null {
  return run('Create branch', (p) => createBranch(p, { id: newBranchId(), name, now: Date.now() }), `Type a name that is not used yet (a project holds up to ${MAX_BRANCHES} branches).`)
}

export function switchToBranch(id: string): string | null {
  return run('Switch branch', (p) => switchBranch(p, id, Date.now()), 'That branch cannot be switched to.')
}

/** Cycles through the branches (Ctrl K "next branch"). */
export function nextBranch(): string | null {
  const all = branchInfos()
  if (all.length < 2) return 'Create a branch first.'
  const at = all.findIndex((b) => b.active)
  return switchToBranch(all[(at + 1) % all.length].id)
}

export function renameBranchTo(id: string, name: string): string | null {
  return run('Rename branch', (p) => renameBranch(p, id, name, Date.now()), 'Type a name that is not used yet.')
}

/** `main` and the branch being viewed stay; media and sources are never touched. */
export function removeBranch(id: string): string | null {
  return run('Delete branch', (p) => deleteBranch(p, id, Date.now()), 'That branch cannot be deleted (main and the branch you are viewing stay).')
}

/** True when `id` may be deleted from the UI. */
export const canDelete = (p: Project, id: string): boolean => id !== MAIN_BRANCH && id !== activeBranchId(p) && !!p.branches?.branches.some((b) => b.id === id)

// ---- Merge ----

function docs(p: Project, from: string) {
  const theirs = branchDoc(p, from)
  const base = p.branches?.branches.find((b) => b.id === from)?.base
  const ours = branchDoc(p, activeBranchId(p))
  return theirs && base && ours ? { theirs, base, ours } : null
}

/** Plan only (no change): what merging `from` into the viewed branch would do; null when impossible. */
export function planMergeFrom(p: Project, from: string): MergePlan | null {
  if (from === activeBranchId(p)) return null
  const d = docs(p, from)
  return d ? planMerge(d.base, d.ours, d.theirs, { sourceIds: sourceIdsOf(p) }) : null
}

export interface MergeOutcome {
  error: string | null
  result?: MergeResult
}

/** Applies the picked changes of `from` into the viewed branch: ONE undo step. Conflicts apply only when resolved to "take theirs". */
export function mergeFrom(from: string, sel: MergeSelection): MergeOutcome {
  const bad = branchRefusal()
  if (bad) return { error: bad }
  const p = currentProject()
  if (from === activeBranchId(p)) return { error: 'A branch cannot be merged into itself.' }
  const d = docs(p, from)
  if (!d) return { error: 'That branch has nothing to merge.' }
  const sourceIds = sourceIdsOf(p)
  const plan = planMerge(d.base, d.ours, d.theirs, { sourceIds })
  const result = applyMerge(d.ours, d.theirs, plan, sel, { sourceIds })
  if (!result.applied.length) return { error: 'Nothing was selected that can be applied.', result }
  commit('Merge branch', recordMerge(applyDoc(p, result.doc), activeBranchId(p), from, Date.now()))
  return { error: null, result }
}

// ---- Labels (human names, never ids) ----

/** A readable name for a plan item: clip -> "<media> · <start>", text/layer -> "<name>", other units by kind. */
export function itemLabel(p: Project, item: PlanItem, from: string): string {
  const theirs = branchDoc(p, from)
  const key = item.key
  const kind = key.slice(0, key.indexOf(':'))
  const arrangement = theirs?.arrangement ?? p.arrangement
  const ik = kind === 'clip' || kind === 'text' || kind === 'layer' ? itemKey(kind, item.id) : ''
  const found = ik ? (collectItems(arrangement).get(ik) ?? collectItems(p.arrangement).get(ik)) : undefined
  const v = (found?.value ?? {}) as Record<string, unknown>
  if (kind === 'clip') {
    const src = typeof v.sourceId === 'string' ? p.media.find((m) => m.id === v.sourceId) : undefined
    const what = src?.name || (v.generator ? 'Generated clip' : 'Clip')
    return typeof v.start === 'number' ? `${what} · ${formatClock(v.start)}` : what
  }
  if (kind === 'track') return 'Track'
  if (kind === 'mix') return 'Audio mix'
  if (kind === 'instrument') return 'Music / instrument'
  if (kind === 'structure') return 'Scene timing and markers'
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.trim() : kind === 'text' ? 'Text' : 'Overlay'
  return name
}

export const KIND_TEXT: Record<string, string> = { added: 'Added', removed: 'Removed', changed: 'Changed', moved: 'Moved' }

export function useBranches(): { project: Project; infos: BranchInfo[]; active: BranchInfo; count: number } {
  const project = useSyncExternalStore(store.subscribe, () => store.getState().project)
  const infos = branchInfos(project)
  return { project, infos, active: infos.find((b) => b.active) ?? infos[0], count: project.branches?.branches.length ?? 0 }
}

// ---- Dialog open state (not part of the project) ----
export type BranchesIntent = 'list' | 'create' | 'compare' | 'merge' | 'history'
let dialog: BranchesIntent | null = null
const dialogListeners = new Set<() => void>()
export function setBranchesDialog(intent: BranchesIntent | null): void {
  if (dialog === intent) return
  dialog = intent
  for (const l of dialogListeners) l()
}
export const branchesDialog = (): BranchesIntent | null => dialog
export function useBranchesDialog(): BranchesIntent | null {
  return useSyncExternalStore((l) => { dialogListeners.add(l); return () => { dialogListeners.delete(l) } }, () => dialog)
}
