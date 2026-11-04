import { linkedPanels } from '../../../shared/montage/effects'
import type { Arrangement } from '../../../shared/montage/model'
import { deletePanel as deletePanelIn, type DeletePlan, type DeleteScope } from '../../../shared/montage/panelDelete'
import { cleanOpacity } from '../../../shared/montage/panelOpacity'
import { parseResolution } from '../../../shared/montage/layouts'
import type { PanelConfig } from '../../../shared/types'
import { copyEdges, edgesPatch, setEdges } from '../../../shared/montage/panelEdges'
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

/** Deletes a panel from this scene (or every scene using its layout) as one undo step; returns what went. */
export function deleteScenePanel(sceneId: string, panelId: string, scope: DeleteScope, panelNo: number): DeletePlan | null {
  const [W, H] = parseResolution(store.getState().project.render.resolution)
  let done: DeletePlan | null = null
  store.edit(scope === 'scene' ? `Delete panel ${panelNo}` : `Delete panel ${panelNo} from every scene with this layout`, (d) => {
    done = deletePanelIn(d.arrangement as unknown as Arrangement, sceneId, panelId, scope, W, H)
  })
  return done
}
