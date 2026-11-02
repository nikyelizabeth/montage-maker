import { linkedPanels } from '../../../shared/montage/effects'
import type { Arrangement } from '../../../shared/montage/model'
import { deletePanel as deletePanelIn, type DeletePlan, type DeleteScope } from '../../../shared/montage/panelDelete'
import { cleanOpacity } from '../../../shared/montage/panelOpacity'
import { parseResolution } from '../../../shared/montage/layouts'
import type { PanelConfig } from '../../../shared/types'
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

/** Deletes a panel from this scene (or every scene using its layout) as one undo step; returns what went. */
export function deleteScenePanel(sceneId: string, panelId: string, scope: DeleteScope, panelNo: number): DeletePlan | null {
  const [W, H] = parseResolution(store.getState().project.render.resolution)
  let done: DeletePlan | null = null
  store.edit(scope === 'scene' ? `Delete panel ${panelNo}` : `Delete panel ${panelNo} from every scene with this layout`, (d) => {
    done = deletePanelIn(d.arrangement as unknown as Arrangement, sceneId, panelId, scope, W, H)
  })
  return done
}
