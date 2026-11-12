import { OPS_VERSION } from '../../../shared/oplayer/types'
import { addButtonState, addPanel, moveButtonState, moveMap, movePanel, panelCount, panelOpMessage, planRemove, remapIndexList, removeButtonState, removeMap, removePanel, resetAutoPanelSet } from '../../../shared/montage/panelStructure'
import { duplicatePanel, duplicateRefusal } from '../../../shared/montage/panelDuplicate'
import { restackPanel, restackWhy, type Restack } from '../../../shared/montage/panelLook'
import type { PxRect } from '../../../shared/montage/layouts'
import { addScenePanel, autoAddPanelBatch, previewAddRefusal, sceneAddPanelBatch } from '../../../shared/montage/sceneAddPanel'
import { applyProjectOps } from './ops'
import { getTimelineView, patchTimelineView } from './timelineView'
import * as store from './project'

export type PanelOpResult = { ok: true; message: string } | { ok: false; message: string }

/**
 * Adds / removes a panel as one undo step. In the editor it goes through the operation layer (`panel.add` /
 * `panel.remove`, audited); in a pop-out the same recipe is sent to the editor as an edit intent, like `renamePanel`.
 */
/** Restore Automatic min/max panel set to defaults and regenerate (one undo step). */
export function resetAutoPanelSetNow(): PanelOpResult {
  const p = store.getState().project
  if (!p.render.autoLayout?.enabled) return { ok: false, message: 'Automatic layout is off.' }
  if (store.isViewWindow()) store.edit('Reset layout', (d) => void resetAutoPanelSet(d as never))
  else store.edit('Reset layout', (d) => void resetAutoPanelSet(d as never))
  return { ok: true, message: 'Restored the default Automatic panel set (1–4). Undo takes it back.' }
}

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

export type ScenePanelResult = { ok: true; message: string; scene: string; index: number } | { ok: false; message: string }

/**
 * Preview "+ Add panel" (rect null: a free place) and "Draw panel" (rect in output pixels) for one scene, as one undo
 * step: a generated scene also adds the recipe panel (`panel.add`); an inserted scene only gets the panel. Other scenes are untouched.
 */
export function addPanelToScene(sceneId: string, rect: PxRect | null): ScenePanelResult {
  const p = store.getState().project
  // Automatic + free-place Add: reflow via panel.add (stays Automatic). Drawn rects stay Fixed/custom-only.
  if (p.render.autoLayout?.enabled && rect) {
    return { ok: false, message: 'Drawing a panel makes a custom layout. Use + Add panel to reflow the automatic layout, or switch to Fixed layout.' }
  }
  if (p.render.autoLayout?.enabled && !rect) {
    const why = previewAddRefusal(p, sceneId)
    if (why) return { ok: false, message: why }
    const batch = autoAddPanelBatch()
    if (store.isViewWindow()) store.edit(batch.label, (d) => void addPanel(d as never))
    else {
      const r = applyProjectOps(batch, 'user')
      if (!r.ok) return { ok: false, message: r.error }
    }
    const now = store.getState().project
    const s = now.arrangement.scenes.find((x) => x.id === sceneId) ?? now.arrangement.scenes[0]
    const made = s?.panels[s.panels.length - 1]
    return {
      ok: true,
      message: `Added panel ${(made?.index ?? 0) + 1}; automatic layout reflowed. Undo takes it back.`,
      scene: s?.id ?? sceneId,
      index: made?.index ?? 0
    }
  }
  const why = previewAddRefusal(p, sceneId)
  if (why) return { ok: false, message: why }
  const batch = sceneAddPanelBatch(p, sceneId, rect)
  if (store.isViewWindow()) {
    store.edit(batch.label, (d) => {
      const generated = !d.arrangement.scenes.find((s) => s.id === sceneId)?.card
      if (generated) addPanel(d as never)
      addScenePanel(d as never, sceneId, rect, batch.ops[batch.ops.length - 1].args.keepCurrent === true)
    })
  } else {
    const r = applyProjectOps(batch, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  const now = store.getState().project
  const s = now.arrangement.scenes.find((x) => x.id === sceneId)
  const made = s?.panels[s.panels.length - 1]
  return { ok: true, message: `Added panel ${(made?.index ?? 0) + 1} to this scene. Undo takes it back.`, scene: sceneId, index: made?.index ?? 0 }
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

/** Why Duplicate panel can't run for panel `k` (null: it can). */
export const duplicateWhy = (k: number): string | null => duplicateRefusal(store.getState().project, k)

const RESTACK_LABEL: Record<Restack, string> = { forward: 'Bring panel forward', backward: 'Send panel backward', front: 'Bring panel to front', back: 'Send panel to back' }

/** Why a panel of a scene can't move in the stacking order (null: it can). */
export const restackReason = (sceneId: string, panelId: string, how: Restack): string | null => restackWhy(store.getState().project, sceneId, panelId, how) ?? null

/** Moves a panel in its scene's stacking order as one undo step (the op layer, so the assistant sees it). */
export function restackNow(sceneId: string, panelId: string, how: Restack): PanelOpResult {
  const why = restackWhy(store.getState().project, sceneId, panelId, how)
  if (why) return { ok: false, message: why }
  if (store.isViewWindow()) store.edit(RESTACK_LABEL[how], (d) => void restackPanel(d as never, sceneId, panelId, how))
  else {
    const r = applyProjectOps({ v: OPS_VERSION, label: RESTACK_LABEL[how], ops: [{ id: 'o1', op: 'panel.restack', args: { scene: sceneId, panel: panelId, how } }] }, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  return { ok: true, message: `${RESTACK_LABEL[how]}. Undo takes it back.` }
}

/** Copies panel `k` to a new last panel (settings, media assignments, clips, effects) as one undo step. */
export function duplicatePanelNow(k: number): PanelOpResult {
  const p = store.getState().project
  const why = duplicateRefusal(p, k)
  if (why) return { ok: false, message: why }
  if (store.isViewWindow()) store.edit('Duplicate panel', (d) => void duplicatePanel(d as never, k))
  else {
    const r = applyProjectOps({ v: OPS_VERSION, label: 'Duplicate panel', ops: [{ id: 'o1', op: 'panel.duplicate', args: { panel: k } }] }, 'user')
    if (!r.ok) return { ok: false, message: r.error }
  }
  return { ok: true, message: `Duplicated panel ${k + 1} as panel ${panelCount(p) + 1}. Undo takes it back.` }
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
