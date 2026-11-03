import type { Project } from '../types'
import { linkedPanels, setScope, type EffectCategory } from './effects'
import { baseOf } from './layoutEdit'
import type { Arrangement, Scene, ScenePanel } from './model'
import { cleanOpacity, isHidden, opacityOf } from './panelOpacity'
import { cannotDelete } from './panelDelete'
import { panelLabel } from './panelName'

/**
 * What the right-click menu of a panel offers, as plain data (the menu in the Preview and the Timeline both
 * build from it). Items that don't apply stay in the menu, disabled, with the reason as their tooltip.
 */

/** Opacity presets offered in the menu (percent); other values come from the panel card's slider. */
export const OPACITY_PRESETS = [100, 75, 50, 25, 0] as const

/** Effect categories a panel can own (project and scene scopes have more). */
export const PANEL_EFFECT_CATEGORIES: EffectCategory[] = ['filter', 'transition', 'overlay', 'background', 'frame']

export interface PanelMenuState {
  sceneId: string
  panelId: string
  /** Panel number in the recipe (0-based). */
  index: number
  /** "Panel 3 - Interviews". */
  label: string
  /** The panel's own name ('' when it has none). */
  name: string
  /** Scene opacity 0..1. */
  opacity: number
  hidden: boolean
  /** Effect categories this panel overrides in this scene, in menu order. */
  effects: EffectCategory[]
  /** Whether the scene's layout is a custom one made from a built-in (the Reset target), a plain custom one, or generated. */
  layout: 'generated' | 'edited' | 'custom'
  /** null: allowed. Otherwise why not (tooltip). */
  resize: string | null
  delete: string | null
  rename: string | null
  media: string | null
  /** The scene is an inserted one (it owns its panels). */
  inserted: boolean
}

/** The menu's facts for a scene panel, or null when the panel isn't there (a stale menu). */
export function panelMenuState(p: Project, sceneId: string, panelId: string, editable = true): PanelMenuState | null {
  const a = p.arrangement as unknown as Arrangement
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((x) => x.id === panelId)
  if (!scene || !panel) return null
  const locked = !!scene.card?.owner?.lock.includes('edit')
  const why = !editable ? 'Editing is done in the main window' : locked ? 'This scene is kept fixed by the app.' : null
  return {
    sceneId,
    panelId,
    index: panel.index,
    label: panelLabel(panel.index, p.panels[panel.index]),
    name: p.panels[panel.index]?.name ?? '',
    opacity: opacityOf(panel),
    hidden: isHidden(panel),
    effects: PANEL_EFFECT_CATEGORIES.filter((c) => !!panel.effects?.[c]),
    layout: scene.layout.kind !== 'custom' ? 'generated' : baseOf(scene.layout) ? 'edited' : 'custom',
    resize: why,
    delete: why ?? cannotDelete(scene, panelId),
    rename: editable ? null : 'Editing is done in the main window',
    media: why,
    inserted: !!scene.card
  }
}

/**
 * Removes a panel's own effect settings in its scene (and in the panels linked with it): one category, or all of
 * them. Mutates `a`. Returns how many panels changed.
 */
export function clearPanelEffects(a: Arrangement, sceneId: string, panelId: string, category?: EffectCategory): number {
  let n = 0
  for (const { panel } of linkedPanels(a, sceneId, panelId)) {
    if (!panel.effects) continue
    n++
    if (category) setScope(panel as ScenePanel, category, null)
    else delete panel.effects
  }
  if (n) a.edited = true
  return n
}

/** Sets a panel's opacity to a menu preset (percent), as the panel card does; undefined when it is already that. */
export function presetOpacity(panel: ScenePanel, percent: number): number | undefined {
  const v = cleanOpacity(percent / 100) ?? 1
  return Math.abs(opacityOf(panel) - v) < 1e-6 ? undefined : v
}

/** The scene panel for an index in a scene (the first cell with that recipe number), or undefined. */
export function scenePanelByIndex(scene: Scene | undefined, index: number): ScenePanel | undefined {
  return scene?.panels.find((q) => q.index === index)
}
