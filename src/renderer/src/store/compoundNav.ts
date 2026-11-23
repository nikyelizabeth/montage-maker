/**
 * Compound clips, editor side (TL-compound-b): group / ungroup the selected clips, open a compound clip as its
 * own sequence, and return to the parent with the compound clip selected (the "Parent" crumb). Group and ungroup
 * are the `compound.group|ungroup` ops (one undo step; lane locks are refused there). Opening and returning
 * only switch the active sequence: not an edit.
 */
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import { refKey, type ClipRef } from '../../../shared/montage/edit'
import { listSequences, sequenceArrangement, sequenceReferrers } from '../../../shared/oplayer/sequences'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { registerCommands } from './commands'
import { getNotifications, pushToastNotification } from './notifications'
import { applyProjectOps } from './ops'
import { getState, setActiveSequence } from './project'
import { selectedRefs, setSelection } from './selection'

/** The host clip (in the active sequence) when exactly one clip is selected and it is a compound clip. */
export function selectedCompound(project: Project, refs: ClipRef[]): ClipRef | null {
  if (refs.length !== 1) return null
  const r = refs[0]
  const clip = project.arrangement.scenes.find((s) => s.id === r.scene)?.panels.find((p) => p.id === r.panel)?.clips.find((c) => c.id === r.clip)
  return clip?.sequenceRef ? r : null
}

/** Where compound clip `seqId` sits: the first sequence that plays it, with the clip's address. Pure. */
export function findHost(project: Project, seqId: string): { sequence: string; ref: ClipRef } | null {
  const from = sequenceReferrers(project, seqId)[0]
  if (!from) return null
  const [sequence, clip] = from.split(':')
  const a = sequenceArrangement(project, sequence)
  for (const s of a?.scenes ?? []) for (const p of s.panels) if (p.clips.some((c) => c.id === clip)) return { sequence, ref: { scene: s.id, panel: p.id, clip } }
  return null
}

const run = (label: string, op: string, args: Record<string, unknown>): string | null => {
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op, args }] }, 'user')
  return r.ok ? null : `${label}: not done. ${r.error}`
}

/** Shows a refusal message (if any) as a toast; every compound entry point (menu, Ctrl K, crumb) goes through it. */
export function sayRefusal(msg: string | null): void {
  if (msg) pushToastNotification(msg)
}

/** Groups the selected clips of one lane. Returns a refusal message or null. */
export function groupSelected(): string | null {
  const refs = selectedRefs()
  if (refs.length < 2) return 'Select two or more clips next to each other in one lane to group them.'
  const { scene, panel } = refs[0]
  if (refs.some((r) => r.scene !== scene || r.panel !== panel)) return 'Group clips that are in the same lane.'
  const err = run('Group into compound clip', 'compound.group', { scene, panel, clips: refs.map((r) => r.clip) })
  if (err) return err
  const host = getState().project.arrangement.scenes.find((s) => s.id === scene)?.panels.find((p) => p.id === panel)?.clips.find((c) => c.sequenceRef && !refs.some((r) => r.clip === c.id))
  if (host) {
    const k = refKey({ scene, panel, clip: host.id })
    setSelection([k], k)
  }
  return null
}

/** Ungroups the selected compound clip. Returns a refusal message or null. */
export function ungroupSelected(): string | null {
  const host = selectedCompound(getState().project, selectedRefs())
  if (!host) return 'Select one compound clip to ungroup it.'
  return run('Ungroup compound clip', 'compound.ungroup', { scene: host.scene, panel: host.panel, clip: host.clip })
}

/** Opens the selected compound clip's sequence in the timeline. Returns a refusal message or null. */
export function openSelectedCompound(): string | null {
  const s = getState()
  const host = selectedCompound(s.project, selectedRefs())
  if (!host) return 'Select one compound clip to open it.'
  const id = s.project.arrangement.scenes.find((x) => x.id === host.scene)?.panels.find((p) => p.id === host.panel)?.clips.find((c) => c.id === host.clip)?.sequenceRef
  if (!id || !sequenceArrangement(s.canonical, id)) return 'The sequence inside this compound clip is missing or damaged.'
  setActiveSequence(id)
  return null
}

/** True when the active sequence is a compound clip's inside (it has a parent to return to). */
export function hasParent(project: Project, activeId: string): boolean {
  return activeId !== MAIN_SEQUENCE_ID && findHost(project, activeId) !== null
}

/** Leaves the open compound clip: shows the sequence it sits in and selects the compound clip. Returns a message or null. */
export function returnToParent(): string | null {
  const s = getState()
  const active = s.activeSequence ?? MAIN_SEQUENCE_ID
  if (active === MAIN_SEQUENCE_ID) return 'This is the main sequence.'
  const host = findHost(s.canonical, active)
  if (!host) return 'No sequence plays this one, so there is no parent to return to.'
  setActiveSequence(host.sequence)
  const k = refKey(host.ref)
  setSelection([k], k)
  return null
}

/** Parent chain of the active sequence for the breadcrumb: outermost first, ending with the active one. */
export function crumbs(project: Project, activeId: string): { id: string; name: string }[] {
  const names = new Map(listSequences(project).map((q) => [q.id, q.name]))
  const out: { id: string; name: string }[] = []
  let id = activeId
  for (let i = 0; i < 32; i++) {
    out.unshift({ id, name: names.get(id) ?? id })
    if (id === MAIN_SEQUENCE_ID) break
    const h = findHost(project, id)
    if (!h) break
    id = h.sequence
  }
  return out
}

const COMPOUND_RUNNERS = {
  'timeline.groupCompound': () => sayRefusal(groupSelected()),
  'timeline.ungroupCompound': () => sayRefusal(ungroupSelected()),
  'timeline.openCompound': () => sayRefusal(openSelectedCompound()),
  'timeline.parentSequence': () => sayRefusal(returnToParent())
}

/** Binds the Ctrl K commands; called once by the sequence tab strip. */
export function registerCompoundCommands(): () => void {
  return registerCommands(Object.fromEntries(Object.entries(COMPOUND_RUNNERS).map(([id, fn]) => [id, { run: fn }])))
}

/** In-app check hook (same pattern as `__mmSel`): run a compound command's handler and read the toast texts it produced. */
if (typeof window !== 'undefined') {
  (window as unknown as { __mmCompound?: unknown }).__mmCompound = {
    run: (id: keyof typeof COMPOUND_RUNNERS) => COMPOUND_RUNNERS[id](),
    toasts: () => getNotifications().items.map((n) => `${n.title ?? ''} ${n.body ?? ''}`.trim())
  }
}
