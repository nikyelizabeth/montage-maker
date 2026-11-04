import { normalizePanels } from '../project'
import { MAX_PANELS, type Project } from '../types'
import { recipeHash } from './generate'
import { panelId } from './ids'
import { autoPanelRect, editedLayout, rawRects } from './layoutEdit'
import { parseResolution, type PxRect } from './layouts'
import { newLayerId } from './layers'
import type { Arrangement, Layer, Scene, ScenePanel, TextScript } from './model'
import { newTextId } from './text'
import { addPanel, panelCount, structureRefusal } from './panelStructure'

/**
 * Duplicate panel (1.6.1, G1): panel `k` is copied to a new panel N+1 with its settings, media assignments and, in
 * every generated scene that has it, its clips, effects, flip, offset and opacity. See
 * docs/spec/2026-11-03-panel-props-plan.md, "Duplicate panel".
 * Also copied (independent, same scene): texts and overlays attached to the panel. Not copied: `link`, saved random picks.
 */

/** The copy is moved right and down by this fraction of the frame in custom layouts. */
export const DUPLICATE_OFFSET = 0.04

export function duplicateRefusal(p: Project, k: number): string | null {
  const why = structureRefusal(p)
  if (why) return why
  if (!Number.isInteger(k) || k < 0 || k >= panelCount(p)) return 'That panel is not there.'
  if (panelCount(p) >= MAX_PANELS) return `A layout can have at most ${MAX_PANELS} panels.`
  return null
}

export const duplicateName = (p: Project, k: number): string => `${p.panels[k]?.name?.trim() || `Panel ${k + 1}`} copy`

/** `r` moved by the offset and kept inside the frame. */
function offsetRect(r: PxRect, W: number, H: number): PxRect {
  const x = Math.max(0, Math.min(W - r.w, r.x + Math.round(W * DUPLICATE_OFFSET)))
  const y = Math.max(0, Math.min(H - r.h, r.y + Math.round(H * DUPLICATE_OFFSET)))
  return { ...r, x, y }
}

/** Mutates `p` (a plain project or an immer draft). Returns the new panel's number. Check `duplicateRefusal` first. */
export function duplicatePanel(p: Project, k: number): number {
  const a = p.arrangement as unknown as Arrangement
  const [W, H] = parseResolution(p.render.resolution)
  const fresh = a.generatedFrom === recipeHash(p)
  const n = addPanel(p)
  // Recipe: settings, media assignments.
  const cfgs = normalizePanels(p.panels, n + 1)
  const copy = JSON.parse(JSON.stringify(cfgs[k]))
  copy.name = duplicateName(p, k)
  cfgs[n] = copy
  p.panels = cfgs
  for (const m of [...p.media, ...(p.layerMedia ?? [])]) if (m.panels.includes(k)) m.panels = [...m.panels, n].sort((x, y) => x - y)
  const t = p.render.template
  if (t?.kind === 'custom') {
    const src = t.rects[k]
    if (src) t.rects[n] = { ...src, x: Math.min(1 - src.w, src.x + DUPLICATE_OFFSET), y: Math.min(1 - src.h, src.y + DUPLICATE_OFFSET) }
  }
  // Scenes that have the panel.
  let changed = false
  const copiedScenes = new Set<string>()
  for (const s of a.scenes) {
    if (s.card) continue
    const pos = s.panels.findIndex((q) => q.index === k)
    if (pos < 0) continue
    copiedScenes.add(s.id)
    const rects = rawRects(s.layout, W, H).slice(0, s.panels.length)
    const placed = s.layout.kind === 'custom' && rects[pos] ? { rects, added: offsetRect(rects[pos], W, H) } : autoPanelRect(rects, W, H)
    s.layout = editedLayout(s.layout, [...placed.rects, placed.added], W, H) as Scene['layout']
    s.panels = [...s.panels, copyScenePanel(s.panels[pos], n)]
    changed = true
  }
  // Texts and overlays attached to panel k (in scenes that got the copy): independent copies on the new panel.
  if (a.texts) {
    const added: TextScript[] = []
    for (const t of a.texts) {
      if (t.target !== 'panel' || t.panel !== k || !t.scene || !copiedScenes.has(t.scene)) continue
      const c: TextScript & { link?: string } = { ...JSON.parse(JSON.stringify(t)), id: newTextId([...a.texts, ...added]), panel: n }
      delete c.link
      added.push(c)
    }
    if (added.length) a.texts = [...a.texts, ...added]
  }
  if (a.layers) {
    let layers = a.layers
    for (const l of a.layers) {
      if (l.target !== 'panel' || l.panel !== k || !l.scene || !copiedScenes.has(l.scene)) continue
      const c: Layer = { ...JSON.parse(JSON.stringify(l)), id: newLayerId(layers), panel: n }
      delete c.link
      layers = [...layers, c]
    }
    if (layers !== a.layers) a.layers = layers
  }
  if (changed) a.edited = true
  if (fresh && changed) a.generatedFrom = recipeHash(p)
  return n
}

function copyScenePanel(src: ScenePanel, index: number): ScenePanel {
  const id = panelId(index)
  const c: ScenePanel = JSON.parse(JSON.stringify(src))
  delete c.link
  c.id = id
  c.index = index
  c.clips = c.clips.map((clip, i) => ({ ...clip, id: `${id}.${i + 1}` }))
  return c
}
