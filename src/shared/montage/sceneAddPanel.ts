import { OPS_VERSION, type Batch } from '../oplayer/types'
import { MAX_PANELS, type Project } from '../types'
import { recipeHash } from './generate'
import { autoPanelRect, editedLayout, rawRects } from './layoutEdit'
import { parseResolution, type PxRect } from './layouts'
import type { Arrangement, Scene } from './model'
import { structureRefusal } from './panelStructure'
import { emptyPanel } from './scenes'

/**
 * A new panel in ONE scene, drawn or placed from the Preview. Generated scenes: the recipe gets the panel first
 * (`panel.add`, same batch) and this scene gets a cell for it (its layout becomes a custom layout of this scene
 * only; other scenes keep what they have, as after any `panel.add`). Inserted scenes own their panels, so only
 * the scene changes. The new panel is empty (black) until media is dropped or chosen.
 */

const sceneOf = (p: Project, id: unknown): Scene | undefined => (p.arrangement as unknown as Arrangement).scenes.find((s) => s.id === id)

/** The recipe number the scene's new panel takes. */
function newIndex(p: Project, s: Scene): number {
  return s.card ? s.panels.length : p.render.layout - 1
}

/** Why a scene can't get a panel here, or null. `afterRecipeAdd`: the batch's `panel.add` already ran. */
export function sceneAddRefusal(p: Project, sceneId: unknown, afterRecipeAdd = true): string | null {
  const s = sceneOf(p, sceneId)
  if (!s) return 'That scene is not there.'
  if (!s.panels.length) return 'This scene has no panels. Move the playhead to a scene with panels.'
  if (s.card?.owner?.lock.includes('edit')) return 'This scene is kept fixed by the app.'
  if (s.panels.length >= MAX_PANELS) return `A scene can have at most ${MAX_PANELS} panels.`
  if (!s.card) {
    const why = structureRefusal(p)
    if (why) return why
    if (afterRecipeAdd && s.panels.some((q) => q.index === newIndex(p, s))) return 'Add the panel to the montage first.'
  }
  const [W, H] = parseResolution(p.render.resolution)
  if (rawRects(s.layout, W, H).length < s.panels.length) return 'This scene\'s layout has fewer rectangles than panels.'
  return null
}

/** Why the Preview's "+ Add panel" / "Draw panel" can't give this scene a panel (before anything is planned), or null. */
export function previewAddRefusal(p: Project, sceneId: unknown): string | null {
  const s = sceneOf(p, sceneId)
  if (s && !s.card && p.render.layout >= MAX_PANELS) return `A layout can have at most ${MAX_PANELS} panels.`
  return sceneAddRefusal(p, sceneId, false)
}

/** The batch for one new panel in a scene: `panel.add` (generated scenes) then `scene.addPanel`; `rect` in output pixels, null for a free place. One undo step. */
export function sceneAddPanelBatch(p: Project, sceneId: string, rect: PxRect | null): Batch {
  const s = sceneOf(p, sceneId)
  const [W, H] = parseResolution(p.render.resolution)
  const fresh = p.arrangement.generatedFrom === recipeHash(p)
  const args: Record<string, unknown> = { id: sceneId, ...(fresh ? { keepCurrent: true } : {}), ...(rect ? { x: rect.x / W, y: rect.y / H, w: rect.w / W, h: rect.h / H } : {}) }
  const ops = [...(s && !s.card ? [{ id: 'o1', op: 'panel.add', args: {} }] : []), { id: s && !s.card ? 'o2' : 'o1', op: 'scene.addPanel', args }]
  return { v: OPS_VERSION, label: rect ? 'Draw panel' : 'Add panel to scene', ops }
}

/**
 * Mutates `p`: appends an empty panel to the scene at `rect` (output pixels; null: a free place or half of the
 * biggest panel). Returns the new panel's recipe number. Check `sceneAddRefusal` first.
 */
export function addScenePanel(p: Project, sceneId: string, rect: PxRect | null, keepCurrent = false): number {
  const a = p.arrangement as unknown as Arrangement
  const s = a.scenes.find((x) => x.id === sceneId)!
  const [W, H] = parseResolution(p.render.resolution)
  const now = rawRects(s.layout, W, H).slice(0, s.panels.length)
  const placed = rect ? { rects: now, added: rect } : autoPanelRect(now, W, H)
  const index = newIndex(p, s)
  s.layout = editedLayout(s.layout, [...placed.rects, placed.added], W, H) as Scene['layout']
  s.panels = [...s.panels, emptyPanel(index)]
  a.edited = true
  // A deliberate per-scene edit: the arrangement was up to date before this panel, so it still is (no "Library or settings changed").
  if (keepCurrent) a.generatedFrom = recipeHash(p)
  return index
}
