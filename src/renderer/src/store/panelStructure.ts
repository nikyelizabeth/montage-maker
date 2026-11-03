import { OPS_VERSION } from '../../../shared/oplayer/types'
import { addButtonState, addPanel, moveButtonState, moveMap, movePanel, panelCount, panelOpMessage, planRemove, remapIndexList, removeButtonState, removeMap, removePanel } from '../../../shared/montage/panelStructure'
import { applyProjectOps } from './ops'
import { getTimelineView, patchTimelineView } from './timelineView'
import * as store from './project'

export type PanelOpResult = { ok: true; message: string } | { ok: false; message: string }

/**
 * Adds / removes a panel as one undo step. In the editor it goes through the operation layer (`panel.add` /
 * `panel.remove`, audited); in a pop-out the same recipe is sent to the editor as an edit intent, like `renamePanel`.
 */
export function addPanelNow(): PanelOpResult {
  const p = store.getState().project
  const s = addButtonState(p)
  if (!s.enabled) return { ok: false, message: s.title }
  if (store.isViewWindow()) store.edit('Add panel', (d) => void addPanel(d as never))
  else {
    const r = applyProjectOps({ v: OPS_VERSION, label: 'Add panel', ops: [{ id: 'o1', op: 'panel.add', args: {} }] }, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  return { ok: true, message: panelOpMessage('add', panelCount(p) + 1) }
}

/** Moves panel `k` one place (dir -1: toward panel 1) as one undo step; hidden rows follow the renumbering. */
export function movePanelNow(k: number, dir: -1 | 1): PanelOpResult {
  const p = store.getState().project
  const s = moveButtonState(p, k, dir)
  if (!s.enabled) return { ok: false, message: s.title }
  const to = k + dir
  if (store.isViewWindow()) store.edit('Move panel', (d) => void movePanel(d as never, k, to))
  else {
    const r = applyProjectOps({ v: OPS_VERSION, label: 'Move panel', ops: [{ id: 'o1', op: 'panel.move', args: { panel: k, to } }] }, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  const hidden = getTimelineView().hiddenRows
  if (hidden.length) patchTimelineView({ hiddenRows: remapIndexList(moveMap(k, to), hidden) })
  return { ok: true, message: `Panel ${k + 1} is now panel ${to + 1}. Undo takes it back.` }
}

export function removePanelNow(k: number): PanelOpResult {
  const p = store.getState().project
  const s = removeButtonState(p, k)
  if (!s.enabled) return { ok: false, message: s.title }
  const plan = planRemove(p, k)
  if (store.isViewWindow()) store.edit('Remove panel', (d) => void removePanel(d as never, k))
  else {
    const r = applyProjectOps({ v: OPS_VERSION, label: 'Remove panel', ops: [{ id: 'o1', op: 'panel.remove', args: { panel: k } }] }, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  // View state keyed by row index follows the renumbering (hidden rows after the removed one move up).
  const hidden = getTimelineView().hiddenRows
  if (hidden.length) patchTimelineView({ hiddenRows: remapIndexList(removeMap(k), hidden) })
  return { ok: true, message: panelOpMessage('remove', 0, plan) }
}
