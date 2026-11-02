import { normalizePanels } from '../project'
import { buildTimeline } from '../timeline'
import type { MediaItem, Project } from '../types'
import { recipeHash } from './generate'
import { clipId } from './ids'
import type { Arrangement, ClipInstance } from './model'

/**
 * Adding files to one panel of a fixed layout at any time (task T22).
 *
 * A panel's own files are the items whose `panels` list it (the existing assignment model, no
 * format change). Adding files never reshuffles what is already placed: an arrangement that was
 * exactly what the recipe generates adopts the new recipe (`keepArrangement`), so the files join
 * the panel's pool for clips made from now on (a lengthened scene, a rebuild, a later regeneration).
 * `rebuildPanel` applies them at once to that panel only.
 */

/**
 * assigned - the panel switches to "Only media assigned to this panel"
 * prefer   - the panel stays Auto: these files always play in it, plus its share of the shared media
 */
export type PanelAddMode = 'assigned' | 'prefer'

export interface PanelAdd {
  panel: number
  /** Project items to give to the panel. */
  ids: string[]
  /** New items (Library items or files just read from disk) joining the project for this panel. */
  added: MediaItem[]
  mode: PanelAddMode
}

/** Why files can't be added to `panel` right now, or null. */
export function panelAddRefusal(p: Pick<Project, 'render' | 'panels'>, panel: number): string | null {
  const n = p.render.layout
  if (p.render.autoLayout?.enabled)
    return 'Automatic layouts share all media between their panels, so a panel can’t have files of its own. Choose a fixed layout (Layout and panels) to give a panel its own files.'
  if (panel < 0 || panel >= n) return `Panel ${panel + 1} isn’t in the current layout.`
  const cfg = normalizePanels(p.panels, n)[panel]
  if (cfg.source === 'mirror')
    return `Panel ${panel + 1} mirrors panel ${cfg.mirrorOf + 1}, so it shows that panel’s media. Add the files to panel ${cfg.mirrorOf + 1}, or set panel ${panel + 1} to play its own media first (Panel settings).`
  return null
}

/** The project items panel `panel` has of its own, in Media order (the order it plays them unless shuffled). */
export const panelItems = (media: MediaItem[], panel: number): MediaItem[] => media.filter((m) => m.panels.includes(panel))

/** True when the arrangement is exactly what the recipe generates: not edited by hand, not out of date. */
export const arrangementCurrent = (p: Project): boolean => !p.arrangement.edited && p.arrangement.generatedFrom === recipeHash(p)

/**
 * After a recipe change that must not reshuffle: a current arrangement takes the new recipe as its
 * own, so it isn't regenerated. A hand-edited one is never regenerated anyway.
 */
export function keepArrangement(p: Project, wasCurrent: boolean): void {
  if (wasCurrent) p.arrangement.generatedFrom = recipeHash(p)
}

/** Gives files to a panel (mutates `p`, a plain project or an immer draft). Returns how many items are new to it. */
export function addToPanel(p: Project, a: PanelAdd): number {
  const wasCurrent = arrangementCurrent(p)
  const have = new Set(p.media.map((m) => m.id))
  const ids = new Set(a.ids)
  let n = 0
  for (const m of p.media) {
    if (ids.has(m.id) && !m.panels.includes(a.panel)) {
      m.panels = [...m.panels, a.panel]
      n++
    }
  }
  for (const m of a.added) {
    if (have.has(m.id)) continue
    have.add(m.id)
    p.media.push({ ...m, panels: [a.panel] })
    n++
  }
  if (a.mode === 'assigned') {
    if (p.panels.length <= a.panel) p.panels.push(...normalizePanels([], a.panel + 1).slice(p.panels.length))
    if (p.panels[a.panel].source === 'auto') p.panels[a.panel].source = 'assigned'
  }
  keepArrangement(p, wasCurrent)
  return n
}

/** Takes items out of a panel's own files (the project keeps them). Nothing placed moves. */
export function removeFromPanel(p: Project, panel: number, ids: string[]): number {
  const wasCurrent = arrangementCurrent(p)
  const drop = new Set(ids)
  let n = 0
  for (const m of p.media) {
    if (drop.has(m.id) && m.panels.includes(panel)) {
      m.panels = m.panels.filter((x) => x !== panel)
      n++
    }
  }
  keepArrangement(p, wasCurrent)
  return n
}

/**
 * Moves one of a panel's files up or down its list: it swaps places in Media with the panel's
 * neighbouring file (so other panels sharing both items see the same swap). Nothing placed moves.
 */
export function movePanelItem(p: Project, panel: number, id: string, dir: -1 | 1): boolean {
  const at = p.media.flatMap((m, i) => (m.panels.includes(panel) ? [i] : []))
  const k = at.findIndex((i) => p.media[i].id === id)
  if (k < 0 || k + dir < 0 || k + dir >= at.length) return false
  const wasCurrent = arrangementCurrent(p)
  const i = at[k]
  const j = at[k + dir]
  const a = p.media[i]
  const b = p.media[j]
  p.media[i] = b
  p.media[j] = a
  keepArrangement(p, wasCurrent)
  return true
}

/**
 * The arrangement with one panel's clips made again from its files as they are now (the
 * generator's lane for it), fitted to the panel's current length. Other panels, scene timing,
 * the panel's effects and links stay. Null when there is nothing to rebuild.
 */
export function rebuildPanel(p: Project, panel: number): Arrangement | null {
  if (panelAddRefusal(p, panel)) return null
  const a = p.arrangement
  const si = a.scenes.findIndex((s) => !s.card && s.panels.some((q) => q.index === panel && q.mirrorOf === null))
  if (si < 0) return null
  const scene = a.scenes[si]
  const old = scene.panels.find((q) => q.index === panel && q.mirrorOf === null)!
  const lane = buildTimeline(p.media, p.audio, p.panels, p.render, p.seed).lanes[panel]
  const length = old.length > 0 ? old.length : scene.duration + old.offset
  const src = (lane?.clips ?? []).filter((c) => c.duration > 1e-9)
  const clips: ClipInstance[] = []
  if (!src.some((c) => c.item)) {
    if (length > 0) clips.push({ id: clipId(old.id, 0), sourceId: null, start: 0, duration: length, hold: 0, filter: 'none' })
  } else {
    let t = 0
    for (let k = 0; t < length - 1e-6 && k < 100_000; k++) {
      const c = src[k % src.length]
      const d = Math.min(c.duration, length - t)
      clips.push({ id: clipId(old.id, k), sourceId: c.item?.id ?? null, start: t, duration: d, hold: Math.max(0, Math.min(d, c.hold - (c.duration - d))), filter: 'none' })
      t += d
    }
  }
  const next = { ...old, clips, itemCount: lane?.itemCount ?? 0, passLength: lane?.passLength ?? 0 }
  return { ...a, scenes: a.scenes.map((s, i) => (i !== si ? s : { ...s, panels: s.panels.map((q) => (q === old ? next : q)) })) }
}
