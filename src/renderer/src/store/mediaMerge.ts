import { mergeMedia, mergeRefusal, type MergeGroup } from '../../../shared/montage/mediaMerge'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from './ops'
import * as store from './project'

export type MergeOutcome = { ok: true; message: string } | { ok: false; message: string }

/**
 * Merges duplicate media entries as one undo step. The editor goes through the operation layer
 * (`media.mergeDuplicates`, audited); a pop-out sends the same edit to the editor. Only project entries change.
 */
export function mergeDuplicatesNow(groups: MergeGroup[]): MergeOutcome {
  const p = store.getState().project
  const todo = groups.filter((g) => g.remove.length)
  if (!todo.length) return { ok: false, message: 'Nothing to merge.' }
  for (const g of todo) {
    const why = mergeRefusal(p, g)
    if (why) return { ok: false, message: why }
  }
  const removed = todo.reduce((n, g) => n + g.remove.length, 0)
  const label = removed === 1 ? 'Merge duplicate' : 'Merge duplicates'
  if (store.isViewWindow()) {
    store.edit(label, (d) => {
      for (const g of todo) mergeMedia(d as never, g)
    })
  } else {
    const r = applyProjectOps(
      { v: OPS_VERSION, label, ops: todo.map((g, i) => ({ id: `o${i + 1}`, op: 'media.mergeDuplicates', args: { keep: g.keep, remove: g.remove } })) },
      'user'
    )
    if (!r.ok) return { ok: false, message: r.error }
  }
  return { ok: true, message: `Merged ${removed.toLocaleString()} duplicate item${removed === 1 ? '' : 's'} into ${todo.length.toLocaleString()}. The files are untouched; Undo restores the list.` }
}
