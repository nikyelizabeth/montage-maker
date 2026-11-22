/**
 * Sequence navigation (TL-sequence-tabs): next/previous sequence, used by the tab strip and the
 * `timeline.nextSequence` / `timeline.prevSequence` commands (Ctrl K). Switching is not an edit.
 */
import { listSequences, type SequenceInfo } from '../../../shared/oplayer/sequences'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { registerCommands } from './commands'
import { applyProjectOps } from './ops'
import { getState, setActiveSequence } from './project'
import { isEditableOther } from './sequenceView'
import type { Project } from '../../../shared/types'

/** Sequences the editor can open: the primary one plus every extra one whose arrangement this build reads. */
export function openableSequences(project: Project): SequenceInfo[] {
  return listSequences(project).filter((s) => s.main || isEditableOther(project, s.id))
}

/** The id `step` places away from `activeId` (wraps). Pure. */
export function stepSequenceId(project: Project, activeId: string, step: 1 | -1): string {
  const list = openableSequences(project)
  if (list.length < 2) return activeId
  const at = Math.max(0, list.findIndex((s) => s.id === activeId))
  return list[(at + step + list.length) % list.length].id
}

export function cycleSequence(step: 1 | -1): void {
  const s = getState()
  setActiveSequence(stepSequenceId(s.canonical, s.activeSequence ?? MAIN_SEQUENCE_ID, step))
}

/** Adds an empty sequence (one undo step, through the `sequence.create` op) and opens it. Returns a refusal message or null. */
export function addSequence(): string | null {
  const before = getState().canonical.sequences?.length ?? 0
  const name = `Sequence ${before + 2}`
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Add sequence', ops: [{ id: 'o1', op: 'sequence.create', args: { name } }] }, 'user')
  if (!r.ok) return 'The sequence could not be added.'
  const made = getState().canonical.sequences?.at(-1)
  if (made) setActiveSequence(made.id)
  return null
}

/** Binds the Ctrl K commands; called once by the sequence tab strip. */
export function registerSequenceCommands(): () => void {
  return registerCommands({
    'timeline.nextSequence': { run: () => cycleSequence(1) },
    'timeline.prevSequence': { run: () => cycleSequence(-1) },
    'timeline.newSequence': { run: () => void addSequence() }
  })
}
