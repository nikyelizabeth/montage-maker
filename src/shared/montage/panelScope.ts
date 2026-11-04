import { normalizePanels } from '../project'
import type { MediaItem, Project } from '../types'
import { fillPanel, insertClips, laneFit, type ClipRef } from './edit'
import type { Arrangement } from './model'
import { arrangementCurrent, keepArrangement, panelAddRefusal, panelItems } from './panelAdd'

/**
 * The three scopes of "put media in a panel" (task G6), named the same everywhere (menu, drop chooser, panel card):
 *   clip  - this clip, at the playhead: the clip's media is swapped (place and length stay)
 *   scene - this scene only: new clips in this scene's panel time range; the panel's pool is untouched
 *   panel - the whole panel: the item joins the panel's media pool, used by every scene (and by a rebuild)
 */
export type MediaScope = 'clip' | 'scene' | 'panel'

export const SCOPE_LABEL: Record<MediaScope, string> = {
  clip: 'Replace this clip',
  scene: 'Add to this scene',
  panel: 'Add to the whole panel'
}

export const SCOPE_TIP: Record<MediaScope, string> = {
  clip: 'Swaps the media of the clip at the playhead. Its place and length stay; nothing else changes.',
  scene: 'Makes new clips in this panel, in this scene only. The panel’s media pool and other scenes don’t change.',
  panel: 'Gives the item to the panel’s media pool: it is used in every scene that has this panel, for clips made from now on or when the panel is rebuilt. Clips already placed stay.'
}

/** What a drop lands on: a clip in the Preview or Timeline, or the header of a panel row. */
export type DropTarget = 'clip' | 'row'

/** The scope a drop chooser highlights first: the last choice this session, else by where it landed. */
export function defaultDropScope(target: DropTarget, remembered?: MediaScope | null): MediaScope {
  return remembered ?? (target === 'row' ? 'panel' : 'clip')
}

/** The chooser's scopes, the default first (so Enter takes it), the others in the usual order. */
export function dropChoices(target: DropTarget, remembered?: MediaScope | null): MediaScope[] {
  const first = defaultDropScope(target, remembered)
  return [first, ...(['clip', 'scene', 'panel'] as const).filter((s) => s !== first)]
}

/** Why this scope can't be used on the panel (a menu tooltip), or null. `hasClip`: the panel shows a clip at the playhead. */
export function scopeRefusal(p: Pick<Project, 'render' | 'panels'>, scope: MediaScope, panel: number, o: { inserted: boolean; locked: boolean; hasClip: boolean; mirrored?: boolean }): string | null {
  if (o.locked) return 'This scene is kept fixed by the app.'
  if (scope === 'clip') return o.hasClip ? null : 'This panel shows no clip at the playhead; use “Add to this scene”.'
  if (scope === 'scene') return o.mirrored ? 'This panel mirrors another one; add to the panel it mirrors.' : null
  if (o.inserted) return 'An inserted scene has no panel media to add to.'
  return panelAddRefusal(p, panel)
}

export interface PoolSummary {
  own: number
  shared: number
  /** 'assigned': only its own; 'auto': its own plus the shared; 'mirror': shows another panel. */
  mode: 'assigned' | 'auto' | 'mirror'
  text: string
}

/** "P2: 6 own items + shared" for the panel card and the menu. */
export function poolSummary(p: Pick<Project, 'media' | 'panels' | 'render'>, panel: number): PoolSummary {
  const n = p.render.layout
  const cfg = normalizePanels(p.panels, Math.max(n, panel + 1))[panel]
  const own = panelItems(p.media, panel).length
  const shared = p.media.filter((m) => !m.panels.some((q) => q < n)).length
  const noun = `${own} own item${own === 1 ? '' : 's'}`
  if (p.render.autoLayout?.enabled) return { own, shared: p.media.length, mode: 'auto', text: `P${panel + 1}: all ${p.media.length} items shared (automatic layout)` }
  if (cfg.source === 'mirror') return { own, shared, mode: 'mirror', text: `P${panel + 1}: mirrors P${cfg.mirrorOf + 1}` }
  if (cfg.source === 'assigned') return { own, shared, mode: 'assigned', text: `P${panel + 1}: ${noun} only` }
  return { own, shared, mode: 'auto', text: `P${panel + 1}: ${noun} + shared` }
}

/**
 * "Panel uses": switches a panel between its own media only and its own plus the shared (Auto). Pool items
 * and placed clips don't change. Returns false when it was already so (or the panel can't be set).
 */
export function setPanelPool(p: Project, panel: number, mode: 'assigned' | 'auto'): boolean {
  if (panelAddRefusal(p, panel)) return false
  const wasCurrent = arrangementCurrent(p)
  if (p.panels.length <= panel) p.panels.push(...normalizePanels([], panel + 1).slice(p.panels.length))
  if (p.panels[panel].source === mode) return false
  p.panels[panel].source = mode
  keepArrangement(p, wasCurrent)
  return true
}

/**
 * "Add to this scene": the items become new clips in the panel's time range of this scene, before the clip
 * `before` (the one at the playhead), or, with no clip there, the first item fills the panel's black end.
 * Never touches the media pool. Mutates `a`. Returns the new clips.
 */
export function addToSceneOnly(a: Arrangement, sceneId: string, panelId: string, before: string | null, items: { item: MediaItem; seconds: number }[], fps: number): ClipRef[] {
  if (!items.length) return []
  if (before) return insertClips(a, sceneId, panelId, before, items, fps)
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((q) => q.id === panelId)
  if (!scene || !panel) return []
  if (laneFit(scene, panel).short <= 1e-6) return []
  const made = fillPanel(a, sceneId, panelId, items[0].item)
  return made ? [made] : []
}

/** The scene panel that owns the clips for a (possibly mirrored) cell. */
export function laneOf(a: Arrangement, sceneId: string, panelId: string): string | null {
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((q) => q.id === panelId)
  if (!scene || !panel) return null
  if (panel.mirrorOf === null) return panel.id
  return scene.panels.find((q) => q.index === panel.mirrorOf && q.mirrorOf === null)?.id ?? null
}
