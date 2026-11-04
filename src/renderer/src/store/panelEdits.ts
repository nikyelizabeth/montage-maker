import { linkedPanels } from '../../../shared/montage/effects'
import type { Arrangement } from '../../../shared/montage/model'
import { deletePanel as deletePanelIn, type DeletePlan, type DeleteScope } from '../../../shared/montage/panelDelete'
import { cleanOpacity } from '../../../shared/montage/panelOpacity'
import { parseResolution } from '../../../shared/montage/layouts'
import type { PanelConfig } from '../../../shared/types'
import { copyEdges, edgesPatch, setEdges } from '../../../shared/montage/panelEdges'
import { castDraft, current } from 'immer'
import { addExtraMedia } from '../../../shared/montage/background'
import { bgPatch, copyPanelBg, setPanelBg } from '../../../shared/montage/panelBackground'
import { pickBackgroundFiles } from './backgrounds'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from './ops'
import * as store from './project'

/**
 * Panel opacity and deleting a panel from a scene (T30). Opacity belongs to the panel in its scene
 * and is shared by panels linked with it (`link`), as their effects are. Each action is one undo
 * step; a slider drag merges into one step through its coalesce key.
 */

/** Sets the opacity (0..1) of a scene's panel and its linked panels; `mute` also mutes or unmutes that panel number's sound (mixer). */
export function setPanelOpacity(sceneId: string, panelId: string, opacity: number, opts: { label?: string; coalesce?: string; sticky?: boolean; mute?: boolean } = {}): void {
  const value = cleanOpacity(opacity)
  const pct = Math.round((value ?? 1) * 100)
  store.edit(
    opts.label ?? `Panel opacity ${pct}%`,
    (d) => {
      const a = d.arrangement as unknown as Arrangement
      const linked = linkedPanels(a, sceneId, panelId)
      for (const { panel } of linked) {
        if (value === undefined) delete panel.opacity
        else panel.opacity = value
      }
      if (linked.length) a.edited = true
      const index = linked.find((l) => l.scene.id === sceneId)?.panel.index
      if (opts.mute !== undefined && index !== undefined && d.panels[index]) {
        const cfg = d.panels[index] as PanelConfig
        if (opts.mute) cfg.mute = true
        else delete cfg.mute
      }
    },
    opts.coalesce ? { coalesce: opts.coalesce, sticky: !!opts.sticky } : {}
  )
}

/**
 * Border, rounded corners and shadow of a scene panel (G3) through the op layer (`panel.setEdges`), one undo
 * step; edits that share a `group` (a slider or colour drag) merge into one. `args` are the op's fields.
 */
export function setPanelEdges(sceneId: string, panelId: string, args: Record<string, unknown>, label: string, group?: string): string | null {
  if (store.isViewWindow()) {
    store.edit(label, (d) => {
      const panel = (d.arrangement as unknown as Arrangement).scenes.find((s) => s.id === sceneId)?.panels.find((p) => p.id === panelId)
      if (!panel) return
      setEdges(panel, edgesPatch(panel, args))
      ;(d.arrangement as unknown as Arrangement).edited = true
    })
    return null
  }
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op: 'panel.setEdges', args: { scene: sceneId, panel: panelId, ...args } }] }, 'user', undefined, group)
  return r.ok ? null : r.error
}

/** Gives the other panels of this scene (or of every scene) this panel's border, corners and shadow as one undo step. */
export function copyPanelEdges(sceneId: string, panelId: string, to: 'scene' | 'project'): string | null {
  const label = to === 'scene' ? 'Apply panel border to all panels of the scene' : 'Apply panel border to all panels'
  if (store.isViewWindow()) {
    store.edit(label, (d) => void copyEdges(d.arrangement as unknown as Arrangement, sceneId, panelId, to))
    return null
  }
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op: 'panel.copyEdges', args: { scene: sceneId, panel: panelId, to } }] }, 'user')
  return r.ok ? null : r.error
}

/**
 * The background behind a scene panel's picture (G4) through the op layer (`panel.setBackground`), one undo step; edits
 * that share a `group` (a colour or opacity drag) merge into one. `args` are the op's fields.
 */
export function setPanelBackground(sceneId: string, panelId: string, args: Record<string, unknown>, label: string, group?: string): string | null {
  if (store.isViewWindow()) {
    store.edit(label, (d) => {
      const panel = (d.arrangement as unknown as Arrangement).scenes.find((s) => s.id === sceneId)?.panels.find((p) => p.id === panelId)
      if (!panel) return
      setPanelBg(panel, bgPatch(panel, args))
      ;(d.arrangement as unknown as Arrangement).edited = true
    })
    return null
  }
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op: 'panel.setBackground', args: { scene: sceneId, panel: panelId, ...args } }] }, 'user', undefined, group)
  return r.ok ? null : r.error
}

/** Gives the other panels of this scene (or of every scene) this panel's background as one undo step. */
export function copyPanelBackground(sceneId: string, panelId: string, to: 'scene' | 'project'): string | null {
  const label = to === 'scene' ? 'Apply panel background to all panels of the scene' : 'Apply panel background to all panels'
  if (store.isViewWindow()) {
    store.edit(label, (d) => void copyPanelBg(d.arrangement as unknown as Arrangement, sceneId, panelId, to))
    return null
  }
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op: 'panel.copyBackground', args: { scene: sceneId, panel: panelId, to } }] }, 'user')
  return r.ok ? null : r.error
}

/** Asks for a picture, GIF or video and makes it the panel's background; the file joins the project's extra media in the same undo step. */
export async function pickPanelBackgroundFile(sceneId: string, panelId: string): Promise<string | null> {
  const { items, failed } = await pickBackgroundFiles(false)
  if (!items.length) return failed.length ? `Couldn't read ${failed[0]}.` : null
  store.edit('Panel background file', (d) => {
    const panel = (d.arrangement as unknown as Arrangement).scenes.find((s) => s.id === sceneId)?.panels.find((p) => p.id === panelId)
    if (!panel) return
    const added = addExtraMedia(current(d).layerMedia ?? [], items)
    d.layerMedia = castDraft(added.list)
    setPanelBg(panel, bgPatch(panel, { kind: 'media', media: added.ids[0] }))
    ;(d.arrangement as unknown as Arrangement).edited = true
  })
  return null
}

/** Deletes a panel from this scene (or every scene using its layout) as one undo step; returns what went. */
export function deleteScenePanel(sceneId: string, panelId: string, scope: DeleteScope, panelNo: number): DeletePlan | null {
  const [W, H] = parseResolution(store.getState().project.render.resolution)
  let done: DeletePlan | null = null
  store.edit(scope === 'scene' ? `Delete panel ${panelNo}` : `Delete panel ${panelNo} from every scene with this layout`, (d) => {
    done = deletePanelIn(d.arrangement as unknown as Arrangement, sceneId, panelId, scope, W, H)
  })
  return done
}
