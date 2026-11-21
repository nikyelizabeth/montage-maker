/**
 * LAY-pip: apply split / picture-in-picture templates to a scene.
 * Reuses sceneAddPanel + setSceneLayout + panel.setEdges — never inserts media.
 */
import {
  PIP_DEFAULT_BORDER,
  PIP_DEFAULT_SHADOW,
  pipInsetPx,
  pipSplitLayout,
  pipTemplateById,
  type PipCorner,
  type PipSize,
  type PipSplitId
} from '../../../shared/montage/layers'
import { parseResolution } from '../../../shared/montage/layouts'
import { addScenePanel, previewAddRefusal, previewDrawRefusal } from '../../../shared/montage/sceneAddPanel'
import { addPanel } from '../../../shared/montage/panelStructure'
import { setEdges } from '../../../shared/montage/panelEdges'
import type { Arrangement } from '../../../shared/montage/model'
import { setSceneLayout } from './sceneLayout'
import * as store from './project'

export type PipApplyResult = { ok: true; message: string } | { ok: false; message: string }

function applyDefaultPipEdges(panel: { border?: unknown; radius?: unknown; shadow?: unknown }): void {
  setEdges(panel as never, { border: PIP_DEFAULT_BORDER, shadow: PIP_DEFAULT_SHADOW })
}

/** Add an empty PiP inset panel (optional G3 border/shadow). One undo. Never places media. */
export function addPipPanel(
  sceneId: string,
  corner: PipCorner,
  size: PipSize = 'm',
  withEdges = true
): PipApplyResult {
  const p = store.getState().project
  const why = previewDrawRefusal(p, sceneId)
  if (why) return { ok: false, message: why }
  const [W, H] = parseResolution(p.render.resolution)
  const rect = pipInsetPx(W, H, corner, size)
  const label = `Add PiP panel (${corner.toUpperCase()} ${size.toUpperCase()})`
  store.edit(label, (d) => {
    const generated = !d.arrangement.scenes.find((s) => s.id === sceneId)?.card
    if (generated) addPanel(d as never)
    addScenePanel(d as never, sceneId, rect, true)
    if (withEdges) {
      const s = (d.arrangement as unknown as Arrangement).scenes.find((x) => x.id === sceneId)
      const panel = s?.panels[s.panels.length - 1]
      if (panel) applyDefaultPipEdges(panel)
    }
    ;(d.arrangement as unknown as Arrangement).edited = true
  })
  return { ok: true, message: `${label}. Undo takes it back.` }
}

/**
 * Apply a side-by-side / top-bottom split to the scene at the playhead.
 * Adds one empty panel when the scene has only one (no media insert). One undo when possible.
 */
export function applyPipSplit(sceneId: string, splitId: PipSplitId): PipApplyResult {
  const layout = pipSplitLayout(splitId)
  if (!layout) return { ok: false, message: 'Unknown split template.' }
  const p = store.getState().project
  const scene = p.arrangement.scenes.find((s) => s.id === sceneId)
  if (!scene || !scene.panels.length) return { ok: false, message: 'Move the playhead to a scene with panels.' }
  const need = 2
  const label = splitId === 'side-by-side' ? 'Split side by side' : 'Split top / bottom'
  if (scene.panels.length >= need) {
    setSceneLayout(sceneId, layout, label)
    return { ok: true, message: `${label}. Undo restores the previous layout.` }
  }
  const why = previewAddRefusal(p, sceneId)
  if (why) return { ok: false, message: why }
  store.edit(label, (d) => {
    const generated = !d.arrangement.scenes.find((s) => s.id === sceneId)?.card
    if (generated) addPanel(d as never)
    addScenePanel(d as never, sceneId, null, true)
    const s = (d.arrangement as unknown as Arrangement).scenes.find((x) => x.id === sceneId)
    if (s) s.layout = layout as never
    ;(d.arrangement as unknown as Arrangement).edited = true
  })
  return { ok: true, message: `${label}. Undo restores panel count and layout.` }
}

/** Apply a named PIP_TEMPLATES id (inset → add panel; split → layout). */
export function applyPipTemplate(sceneId: string, templateId: string): PipApplyResult {
  const t = pipTemplateById(templateId)
  if (!t) return { ok: false, message: 'Unknown picture-in-picture template.' }
  if (t.kind === 'split') return applyPipSplit(sceneId, t.id)
  return addPipPanel(sceneId, t.corner, t.size, true)
}
