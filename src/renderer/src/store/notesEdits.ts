import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import { cleanNotes } from '../../../shared/montage/notes'
import { opsContext } from './ops'
import * as store from './project'

/**
 * Project notes (ED-NOTES) are changed only by the `project.notes.set` operation, inside one `store.edit`: undo/redo
 * work and the assistant uses the same operation (with approval). Typing is coalesced into one undo step per burst.
 */
export const notesOf = (): string => store.getState().project.notes ?? ''

export function setNotes(text: string): void {
  const next = cleanNotes(text)
  if (next === notesOf()) return
  const batch: Batch = { v: 1, label: 'Edit notes', ops: [{ id: 'n0', op: 'project.notes.set', args: { text: next } }] }
  store.edit('Edit notes', (d) => applyProjectBatch(d, batch, opsContext('user')), { coalesce: 'notes' })
}
