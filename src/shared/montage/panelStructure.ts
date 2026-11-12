import { defaultPanel, normalizePanels } from '../project'
import { DEFAULT_AUTO_LAYOUT, LEGACY_LAYOUTS, MAX_PANELS, type PanelConfig, type Project } from '../types'
import { gridForCount } from './layouts'
import { layoutWithout } from './panelDelete'
import type { Arrangement, Scene } from './model'

/**
 * Adding and removing recipe panels (plan C4). A recipe panel is a number: `MediaItem.panels`,
 * `PanelConfig[]`, the fixed layout, and, in generated scenes, `ScenePanel.index`. Everything that
 * holds such a number is listed in `PANEL_HOLDERS` and remapped here, nowhere else.
 *
 * Decisions (also in docs/spec/2026-11-02-tsm-plan.md, "Changes during build"):
 * - Inserted scenes (`Scene.card`) have their own panels (position == index) and are never touched.
 * - Scene panel ids (`p3`) stay as they are, so effect settings, saved picks and links keyed by id keep
 *   their meaning; only `ScenePanel.index` and the numbers listed below change.
 * - Adding changes the recipe: an unedited arrangement goes stale and regenerates as for any panel-count
 *   change; an edited one is left alone (its scenes simply have no rectangle for the new panel).
 * - Removing remaps an edited arrangement (the panel's clips, its texts and overlays go, mirrors of it
 *   become empty, as in `deletePanel`); scenes are marked as set by hand so their length is kept.
 * - Automatic layouts: add/remove expand or shrink the panel set (`autoLayout.maxPanels` + recipe
 *   layout) and re-run generation (settle); move/duplicate still refuse while Automatic is on. Media files are never touched.
 */

export interface PanelHolder {
  /** `Interface.field` as declared in model.ts / types.ts, or a descriptive name for other places. */
  id: string
  /** How the number is held. */
  kind: 'index' | 'index-list' | 'position' | 'view-state'
  /** What a remove / add does to it. */
  rule: string
}

/** Every holder of a recipe panel number found by the C4a audit. `test/panelStructure.test.ts` fails when model.ts/types.ts gain an unlisted one. */
export const PANEL_HOLDERS: readonly PanelHolder[] = [
  { id: 'MediaItem.panels', kind: 'index-list', rule: 'drop the removed number, shift higher ones down (Project.media and Project.layerMedia)' },
  { id: 'PanelConfig.mirrorOf', kind: 'index', rule: 'a mirror of the removed panel plays its own media; higher numbers shift down' },
  { id: 'Project.panels', kind: 'position', rule: 'the removed config goes, a new default config is appended (spare configs beyond the count shift too)' },
  { id: 'RenderSettings.layout', kind: 'index', rule: 'the panel count: -1 / +1' },
  { id: 'RenderSettings.template', kind: 'position', rule: 'custom: the rectangle goes / one is appended; grids become the near-square grid of the new count' },
  { id: 'Scene.layout', kind: 'position', rule: 'generated scenes with that panel: its rectangle goes (custom layout of the rest); inserted scenes untouched' },
  { id: 'ScenePanel.index', kind: 'index', rule: 'generated scenes: the panel goes; higher indexes shift down; ids stay' },
  { id: 'ScenePanel.mirrorOf', kind: 'index', rule: 'a mirror of the removed panel becomes an empty panel; higher numbers shift down' },
  { id: 'TextScript.panel', kind: 'index', rule: 'panel texts of generated scenes: on the removed panel they go, higher numbers shift down' },
  { id: 'Layer.panel', kind: 'index', rule: 'panel overlays of generated scenes: as texts; overlays following a removed clip go too' },
  { id: 'viewState.hiddenRows', kind: 'view-state', rule: 'view state of the editor: repaired by the caller with `remapIndexList` (not part of the project)' },
  { id: 'UiState.panel', kind: 'view-state', rule: 'selected panel in the editor: repaired by the caller with `remapIndex`' }
]

/** Maps an old panel number to its new one; null: the panel is gone. */
export type PanelMap = (i: number) => number | null

export const removeMap = (k: number): PanelMap => (i) => (i === k ? null : i > k ? i - 1 : i)
export const insertMap = (at: number): PanelMap => (i) => (i >= at ? i + 1 : i)

/** Panel `from` takes number `to`; the panels in between shift by one. A permutation: nothing is ever dropped. */
export const moveMap = (from: number, to: number): PanelMap => (i) => (i === from ? to : from < to ? (i > from && i <= to ? i - 1 : i) : i >= to && i < from ? i + 1 : i)

export const remapIndex =(map: PanelMap, i: number): number | null => map(i)

/** A sorted, de-duplicated list of the numbers that survive the map. */
export function remapIndexList(map: PanelMap, list: readonly number[]): number[] {
  const out = new Set<number>()
  for (const i of list) {
    const j = map(i)
    if (j !== null) out.add(j)
  }
  return [...out].sort((a, b) => a - b)
}

/** The panel count of the recipe. */
export const panelCount = (p: Pick<Project, 'render'>): number => p.render.layout

/**
 * Why move/duplicate can't change panel structure, or null.
 * Add/remove under Automatic reflow the panel set instead (see `addRefusal` / `removeRefusal`).
 */
export function structureRefusal(p: Project): string | null {
  if (p.render.autoLayout?.enabled) {
    return 'Automatic layouts choose the panels of each scene. Switch them off to move or duplicate panels.'
  }
  return null
}

/** Cap / all-open tooltip (owner UX-add-panel-in-automatic-layout). */
export const ALL_PANELS_OPEN = 'All panels are already open'

export function addRefusal(p: Project): string | null {
  return panelCount(p) >= MAX_PANELS ? ALL_PANELS_OPEN : null
}

export function removeRefusal(p: Project, k: number): string | null {
  if (!Number.isInteger(k) || k < 0 || k >= panelCount(p)) return 'That panel is not there.'
  if (panelCount(p) <= 1) return 'A montage needs at least one panel.'
  for (const s of generated(p.arrangement)) {
    if (!s.panels.some((q) => q.index === k)) continue
    if (s.card?.owner?.lock.includes('edit')) return 'A scene that has this panel is kept fixed by the app.'
  }
  const a = p.arrangement
  if ((a.texts ?? []).some((t) => t.locked && onPanel(t, a, k))) return 'A locked text is on that panel. Unlock it first.'
  return null
}

export function moveRefusal(p: Project, from: number, to: number): string | null {
  const why = structureRefusal(p)
  if (why) return why
  const n = panelCount(p)
  if (![from, to].every((k) => Number.isInteger(k) && k >= 0 && k < n)) return 'That panel is not there.'
  if (from === to) return 'The panel is already there.'
  for (const s of generated(p.arrangement)) {
    if (s.card?.owner?.lock.includes('edit') && s.panels.some((q) => q.index >= Math.min(from, to) && q.index <= Math.max(from, to))) return 'A scene that has these panels is kept fixed by the app.'
  }
  return null
}

/** Expand Automatic panel-set limits so generation uses at least `need` panels; keeps Automatic on. */
export function ensureAutoPanelSet(p: Project, need: number): void {
  const auto = p.render.autoLayout
  if (!auto?.enabled) return
  const n = Math.max(1, Math.min(MAX_PANELS, Math.round(need) || 1))
  const next = { ...auto }
  if (next.maxPanels < n) next.maxPanels = n
  // Raise the floor so scenes reflow to include the newly added panel (not only raise the ceiling).
  if (next.minPanels < n) next.minPanels = n
  if (next.minPanels > next.maxPanels) next.minPanels = next.maxPanels
  p.render.autoLayout = next
}

/** Restore Automatic min/max panel set to defaults (keeps Automatic on and other auto options). */
export function resetAutoPanelSet(p: Project): void {
  const auto = p.render.autoLayout
  if (!auto?.enabled) return
  p.render.autoLayout = {
    ...auto,
    minPanels: DEFAULT_AUTO_LAYOUT.minPanels,
    maxPanels: DEFAULT_AUTO_LAYOUT.maxPanels
  }
  // Match recipe layout to the restored set so settle regenerates.
  if (p.render.layout > DEFAULT_AUTO_LAYOUT.maxPanels) p.render.layout = DEFAULT_AUTO_LAYOUT.maxPanels
  p.arrangement.edited = false
}

/**
 * Mutates `p`: panel `from` becomes number `to` (settings, media assignment, mirrors, clips, texts and overlays go with it).
 * The layout's slots stay where they are, so the panel moves to the place number `to` has. Check `moveRefusal` first.
 * Returns the number of scenes that were renumbered.
 */
export function movePanel(p: Project, from: number, to: number): number {
  const map = moveMap(from, to)
  const n = panelCount(p)
  const at = (i: number): number => map(i)!
  for (const m of [...p.media, ...(p.layerMedia ?? [])]) if (m.panels.length) m.panels = remapIndexList(map, m.panels)
  const cfgs = normalizePanels(p.panels, n)
  const moved = cfgs.splice(from, 1)[0]
  cfgs.splice(to, 0, moved)
  p.panels = cfgs.map((c) => remapConfig(c, map))
  const a = p.arrangement
  let scenes = 0
  for (const s of generated(a)) {
    if (!s.panels.length) continue
    scenes++
    s.panels = s.panels
      .map((q) => ({ ...q, index: at(q.index), mirrorOf: q.mirrorOf === null ? null : at(q.mirrorOf) }))
      .sort((x, y) => x.index - y.index)
    s.fixed = true
  }
  const sceneIds = sceneSet(a)
  for (const t of a.texts ?? []) if (t.target === 'panel' && t.scene && sceneIds.has(t.scene) && t.panel !== undefined) t.panel = at(t.panel)
  for (const l of a.layers ?? []) if (l.target === 'panel' && l.scene && sceneIds.has(l.scene) && l.panel !== undefined) l.panel = at(l.panel)
  return scenes
}

const generated = (a: Arrangement): Scene[] => a.scenes.filter((s) => !s.card)

type Targeted = { target: string; scene?: string; panel?: number }
const sceneSet = (a: Arrangement): Set<string> => new Set(generated(a).map((s) => s.id))
const onPanel = (x: Targeted, a: Arrangement, k: number): boolean => x.target === 'panel' && !!x.scene && sceneSet(a).has(x.scene) && (x.panel ?? 0) === k

export interface RemovePlan {
  /** Scenes that have the panel. */
  scenes: number
  /** Clips with media that go. */
  clips: number
  texts: number
  overlays: number
  /** Mirror panels (recipe and scenes) that showed it and now play their own media. */
  mirrors: number
  /** Media items that were assigned to it (they stay in the project and become shared). */
  assigned: number
}

/** What removing panel `k` would do; nothing is changed. */
export function planRemove(p: Project, k: number): RemovePlan {
  const a = p.arrangement
  const plan: RemovePlan = { scenes: 0, clips: 0, texts: 0, overlays: 0, mirrors: 0, assigned: 0 }
  const clipIds = new Set<string>()
  for (const s of generated(a)) {
    const panel = s.panels.find((q) => q.index === k)
    if (!panel) continue
    plan.scenes++
    if (panel.mirrorOf === null) {
      for (const c of panel.clips) {
        clipIds.add(c.id)
        if (c.sourceId) plan.clips++
      }
    }
    plan.mirrors += s.panels.filter((q) => q.mirrorOf === k).length
  }
  plan.mirrors += p.panels.filter((c, i) => i !== k && c.source === 'mirror' && c.mirrorOf === k).length
  plan.texts = (a.texts ?? []).filter((t) => onPanel(t, a, k)).length
  plan.overlays = (a.layers ?? []).filter((l) => onPanel(l, a, k) || (l.target === 'clip' && !!l.clip && clipIds.has(l.clip))).length
  plan.assigned = p.media.filter((m) => m.panels.includes(k)).length
  return plan
}

const NOMINAL_W = 1920
const NOMINAL_H = 1080

/** Plain sentences for a confirmation. */
export function describeRemove(plan: RemovePlan, k: number): string[] {
  const n = (c: number, one: string): string => `${c.toLocaleString()} ${one}${c === 1 ? '' : 's'}`
  const out = [`Panel ${k + 1} goes; the panels after it move up one number.`]
  const parts = [plan.clips ? n(plan.clips, 'clip') : '', plan.texts ? n(plan.texts, 'text') : '', plan.overlays ? n(plan.overlays, 'overlay') : ''].filter(Boolean)
  if (parts.length) out.push(`Going with it: ${parts.join(', ')} on that panel.`)
  if (plan.mirrors) out.push(`${n(plan.mirrors, 'mirror panel')} showing it now ${plan.mirrors === 1 ? 'plays' : 'play'} its own media.`)
  if (plan.assigned) out.push(`${n(plan.assigned, 'file')} assigned to it stay in the project and become shared.`)
  out.push('Media files and Library items are not touched. Undo brings it all back.')
  return out
}

/** Mutates `p` (a plain project or an immer draft): panel `k` is removed everywhere in `PANEL_HOLDERS`. Check `removeRefusal` first. */
export function removePanel(p: Project, k: number): RemovePlan {
  const plan = planRemove(p, k)
  const map = removeMap(k)
  const n = panelCount(p)
  // Recipe.
  for (const m of [...p.media, ...(p.layerMedia ?? [])]) if (m.panels.length) m.panels = remapIndexList(map, m.panels)
  const cfgs = normalizePanels(p.panels, n)
  cfgs.splice(k, 1)
  p.panels = cfgs.map((c) => remapConfig(c, map))
  p.render.layout = n - 1
  p.render.template = recipeTemplate(p, n - 1, (t) => {
    const rects = t.kind === 'custom' ? t.rects : null
    return rects ? { kind: 'custom', rects: rects.filter((_, j) => j !== k).map((r) => ({ ...r })) } : null
  })
  // Arrangement.
  const a = p.arrangement
  const clipIds = new Set<string>()
  for (const s of generated(a)) {
    const pos = s.panels.findIndex((q) => q.index === k)
    if (pos >= 0) {
      for (const c of s.panels[pos].clips) clipIds.add(c.id)
      s.layout = s.panels.length === 1 ? { kind: 'custom', rects: [] } : layoutWithout(s.layout, pos, NOMINAL_W, NOMINAL_H)
      s.fixed = true
    }
    s.panels = s.panels
      .filter((q) => q.index !== k)
      .map((q) => {
        const mirror = q.mirrorOf === null ? null : map(q.mirrorOf)
        const emptied = q.mirrorOf !== null && mirror === null
        const base = emptied ? { ...q, clips: [], length: 0, itemCount: 0, passLength: 0 } : q
        return { ...base, index: map(q.index)!, mirrorOf: mirror }
      })
  }
  const sceneIds = sceneSet(a)
  const goneT = (x: Targeted): boolean => onPanel(x, a, k)
  if (a.texts) {
    a.texts = a.texts.filter((t) => !goneT(t))
    for (const t of a.texts) if (t.target === 'panel' && t.scene && sceneIds.has(t.scene) && t.panel !== undefined) t.panel = map(t.panel)!
    if (!a.texts.length) delete a.texts
  }
  if (a.layers) {
    a.layers = a.layers.filter((l) => !goneT(l) && !(l.target === 'clip' && !!l.clip && clipIds.has(l.clip)))
    for (const l of a.layers) if (l.target === 'panel' && l.scene && sceneIds.has(l.scene) && l.panel !== undefined) l.panel = map(l.panel)!
    if (!a.layers.length) delete a.layers
  }
  // Automatic: clear hand-edits so settle reflows scenes to fill the space (stays Automatic).
  if (p.render.autoLayout?.enabled) a.edited = false
  return plan
}

/** Mutates `p`: appends one default panel to the recipe. Existing scenes get no rectangle for it (see the top). Check `addRefusal` first. */
export function addPanel(p: Project): number {
  const n = panelCount(p)
  const cfgs = normalizePanels(p.panels, n)
  // A spare config beyond the count may exist from an earlier, larger layout: the new panel starts clean.
  cfgs[n] = defaultPanel()
  p.panels = cfgs
  p.render.layout = n + 1
  p.render.template = recipeTemplate(p, n + 1, (t) =>
    t.kind === 'custom' ? { kind: 'custom', rects: [...t.rects.map((r) => ({ ...r })), { x: 0.65, y: 0.65, w: 0.3, h: 0.3 }] } : null
  )
  // Automatic: grow the panel set and clear hand-edits so settle re-runs auto layout (stays Automatic).
  if (p.render.autoLayout?.enabled) {
    ensureAutoPanelSet(p, n + 1)
    p.arrangement.edited = false
  }
  return n
}

export interface PanelButtonState {
  enabled: boolean
  /** Tooltip: what the button does, or why it can't. */
  title: string
}

/** State of an "Add panel" button (Timeline, Layout, Storyboard share it). */
export function addButtonState(p: Project): PanelButtonState {
  const why = addRefusal(p)
  if (why) return { enabled: false, title: why }
  if (p.render.autoLayout?.enabled) {
    return { enabled: true, title: `Add panel ${panelCount(p) + 1} and reflow the automatic layout (undo with Ctrl+Z)` }
  }
  return { enabled: true, title: `Add panel ${panelCount(p) + 1} (undo with Ctrl+Z)` }
}

/** State of a "Remove panel" menu entry. */
export function removeButtonState(p: Project, k: number): PanelButtonState {
  const why = removeRefusal(p, k)
  return why ? { enabled: false, title: why } : { enabled: true, title: `Remove panel ${k + 1}` }
}

/** State of a "Move panel up / down" menu entry (dir -1: toward panel 1). */
export function moveButtonState(p: Project, k: number, dir: -1 | 1): PanelButtonState {
  const to = k + dir
  if (to < 0 || to >= panelCount(p)) return { enabled: false, title: dir < 0 ? 'Already the first panel.' : 'Already the last panel.' }
  const why = moveRefusal(p, k, to)
  return why ? { enabled: false, title: why } : { enabled: true, title: `Make this panel number ${to + 1}` }
}

/** The line shown after an add / remove succeeded. */
export function panelOpMessage(kind: 'add' | 'remove', count: number, plan?: RemovePlan): string {
  if (kind === 'add') return `Added panel ${count}. Undo takes it back.`
  const gone = plan ? plan.clips + plan.texts + plan.overlays : 0
  return `Removed a panel${gone ? ` and ${gone.toLocaleString()} item${gone === 1 ? '' : 's'} on it` : ''}. Undo brings it back.`
}

function remapConfig(c: PanelConfig, map: PanelMap): PanelConfig {
  if (c.source !== 'mirror') return c
  const to = map(c.mirrorOf)
  return to === null ? { ...c, source: 'auto', mirrorOf: 0 } : { ...c, mirrorOf: to }
}

/**
 * The recipe's template for `to` panels: `custom` builds it for a custom layout (null: not custom); other shapes
 * become the near-square grid of the new count, and an unset template stays unset (the original grids).
 */
function recipeTemplate(p: Project, to: number, custom: (t: Extract<NonNullable<Project['render']['template']>, { kind: 'custom' }>) => NonNullable<Project['render']['template']> | null): Project['render']['template'] {
  const t = p.render.template
  if (t?.kind === 'custom') return custom(t) ?? t
  // An unset template means one of the original grids; any other count needs a template, or loading would round it up to a full grid.
  if (!t && LEGACY_LAYOUTS.includes(to)) return t
  const g = gridForCount(to)
  if (g.kind !== 'grid' || g.cols * g.rows === to) return g
  // Not a full grid (5 panels in 3x2): a custom layout of the first `to` cells keeps the count exact after save and reopen.
  const rects = Array.from({ length: to }, (_, i) => ({ x: (i % g.cols) / g.cols, y: Math.floor(i / g.cols) / g.rows, w: 1 / g.cols, h: 1 / g.rows }))
  return { kind: 'custom', rects }
}
