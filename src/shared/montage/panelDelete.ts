import { rawRects, sameOrigin } from './layoutEdit'
import type { Arrangement, LayoutRef, Scene } from './model'

/**
 * Deleting a panel from a scene (T30). The panel's place becomes background; every other panel
 * keeps its number, place, size, clips and settings. A built-in grid becomes a custom layout of the
 * remaining rectangles for that scene (as editing the layout in the preview does). Media files and
 * Library items are never touched.
 *
 * What goes with the panel in that scene: its clips, the texts and overlays placed on it (as when an
 * inserted scene loses panels, `setScenePanels`), and overlays that follow one of its clips.
 * Mirror panels of that scene showing the deleted panel become empty panels (they keep their place;
 * add media to them or delete them too). A scene may end with no panels: it shows its background.
 * Generated scenes keep their length (they are marked as set by hand, so a later edit doesn't
 * shorten them to their remaining panels).
 */

/** This scene only, or every scene that uses the same layout (as "Apply to all" in layout editing). */
export type DeleteScope = 'scene' | 'layout'

export interface DeletePlan {
  /** Each scene the panel goes from, with the panel's number there. */
  targets: { scene: string; panel: string; index: number }[]
  /** Clips with media that go. */
  clips: number
  texts: number
  overlays: number
  /** Mirror panels that showed the deleted panel and become empty. */
  mirrors: number
  /** Scenes left without panels. */
  emptied: number
}

/** Why this scene's panel can't be deleted, or null when it can. */
export function cannotDelete(scene: Scene | undefined, panelId: string): string | null {
  if (!scene) return 'That scene is gone.'
  if (!scene.panels.some((p) => p.id === panelId)) return 'That panel is not in this scene any more.'
  return null
}

/** The other scenes that use the same layout as this one, with as many panels (generated scenes only). */
export function sharingScenes(a: Arrangement, sceneId: string): Scene[] {
  const me = a.scenes.find((s) => s.id === sceneId)
  if (!me) return []
  return a.scenes.filter((s) => s.id !== sceneId && !s.card && s.panels.length === me.panels.length && sameOrigin(s.layout, me.layout))
}

/** What deleting the panel would do (nothing is changed); null when it can't be deleted. */
export function planPanelDelete(a: Arrangement, sceneId: string, panelId: string, scope: DeleteScope): DeletePlan | null {
  const me = a.scenes.find((s) => s.id === sceneId)
  if (cannotDelete(me, panelId)) return null
  const pos = me!.panels.findIndex((p) => p.id === panelId)
  const scenes = [me!, ...(scope === 'layout' ? sharingScenes(a, sceneId) : [])]
  const plan: DeletePlan = { targets: [], clips: 0, texts: 0, overlays: 0, mirrors: 0, emptied: 0 }
  for (const s of scenes) {
    const panel = s === me ? me!.panels[pos] : s.panels[pos]
    if (!panel) continue
    plan.targets.push({ scene: s.id, panel: panel.id, index: panel.index })
    if (panel.mirrorOf === null) plan.clips += panel.clips.filter((c) => c.sourceId).length
    plan.mirrors += s.panels.filter((p) => p !== panel && p.mirrorOf === panel.index).length
    if (s.panels.length === 1) plan.emptied++
    const ids = new Set(panel.mirrorOf === null ? panel.clips.map((c) => c.id) : [])
    plan.texts += (a.texts ?? []).filter((t) => onPanel(t, s.id, panel.index)).length
    plan.overlays += (a.layers ?? []).filter((l) => onPanel(l, s.id, panel.index) || (l.target === 'clip' && !!l.clip && ids.has(l.clip))).length
  }
  return plan
}

const onPanel = (x: { target: string; scene?: string; panel?: number }, scene: string, index: number): boolean =>
  x.target === 'panel' && x.scene === scene && (x.panel ?? 0) === index

/** The scene's layout without the rectangle at `pos`: a custom layout, the other rectangles exactly where they were (at W x H). */
export function layoutWithout(layout: LayoutRef, pos: number, W: number, H: number): LayoutRef {
  if (layout.kind === 'custom') return { kind: 'custom', rects: layout.rects.filter((_, j) => j !== pos).map((r) => ({ ...r })) }
  const rects = rawRects(layout, W, H).filter((_, j) => j !== pos)
  return { kind: 'custom', rects: rects.map((r) => ({ x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H })) }
}

/** Deletes the panel (see the top of this file). Mutates `a`; returns what was done, or null when nothing was. */
export function deletePanel(a: Arrangement, sceneId: string, panelId: string, scope: DeleteScope, W: number, H: number): DeletePlan | null {
  const plan = planPanelDelete(a, sceneId, panelId, scope)
  if (!plan || !plan.targets.length) return null
  const clipIds = new Set<string>()
  for (const t of plan.targets) {
    const s = a.scenes.find((x) => x.id === t.scene)!
    const pos = s.panels.findIndex((p) => p.id === t.panel)
    const panel = s.panels[pos]
    if (panel.mirrorOf === null) for (const c of panel.clips) clipIds.add(c.id)
    s.layout = s.panels.length === 1 ? { kind: 'custom', rects: [] } : layoutWithout(s.layout, pos, W, H)
    s.panels = s.panels
      .filter((p) => p !== panel)
      .map((p) => (p.mirrorOf === panel.index ? { ...p, mirrorOf: null, clips: [], length: 0, itemCount: 0, passLength: 0 } : p))
    if (!s.card) s.fixed = true
  }
  const gone = (x: { target: string; scene?: string; panel?: number; clip?: string }): boolean =>
    plan.targets.some((t) => onPanel(x, t.scene, t.index)) || (x.target === 'clip' && !!x.clip && clipIds.has(x.clip))
  if (a.texts?.some(gone)) {
    a.texts = a.texts.filter((t) => !gone(t))
    if (!a.texts.length) delete a.texts
  }
  if (a.layers?.some(gone)) {
    a.layers = a.layers.filter((l) => !gone(l))
    if (!a.layers.length) delete a.layers
  }
  a.edited = true
  return plan
}

/** The confirmation's list of what goes (plain sentences). */
export function describeDelete(plan: DeletePlan, panelNo: number): string[] {
  const n = (k: number, one: string, many = `${one}s`): string => `${k.toLocaleString()} ${k === 1 ? one : many}`
  const where = plan.targets.length === 1 ? 'this scene' : `${plan.targets.length.toLocaleString()} scenes`
  const out = [`Panel ${panelNo} goes from ${where}; its place shows the background. The other panels stay exactly where they are.`]
  const parts = [plan.clips ? n(plan.clips, 'clip') : '', plan.texts ? n(plan.texts, 'text') : '', plan.overlays ? n(plan.overlays, 'overlay') : ''].filter(Boolean)
  if (parts.length) out.push(`Going with it: ${parts.join(', ')} on that panel there.`)
  if (plan.mirrors) out.push(`${n(plan.mirrors, 'mirror panel')} showing panel ${panelNo} there ${plan.mirrors === 1 ? 'becomes' : 'become'} empty (add media to ${plan.mirrors === 1 ? 'it' : 'them'} or delete ${plan.mirrors === 1 ? 'it' : 'them'} too).`)
  if (plan.emptied) out.push(`${plan.emptied === 1 ? 'A scene is' : `${n(plan.emptied, 'scene')} are`} left with no panels: only the background shows there.`)
  out.push('Media files and Library items are not touched. Undo brings it all back.')
  return out
}
