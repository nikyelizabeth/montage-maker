import type { Lane } from '../timeline'
import type { BgItem } from './background'
import type { Arrangement, ScenePanel } from './model'
import { cleanColor } from './panelEdges'

/**
 * Per-panel background (G4): what shows behind one panel's picture in one scene (the bars of a Fit picture, an empty
 * panel). Per scene panel like `opacity`; unset = the montage background shows through exactly as before, so older
 * projects render the same.
 *
 * - `color`: a solid '#rrggbb'.  - `media`: a picture, GIF or video of the project's extra media (`Project.layerMedia`,
 *   shared with overlays and montage backgrounds), covering the panel (a video loops, muted).
 * - `a`: opacity 0..1 (unset = 1): the background is laid over the scene's base colour at this opacity.
 *
 * The export makes the background a cached segment the size of the panel (the montage-background machinery of
 * `main/bgSegments.ts`) and pads the panel's picture with it, as a show-through background does; the Preview paints the
 * same under the picture. Protected media are handled as any media: no copies on disk outside the job's private folder.
 */

export type PanelBg = NonNullable<ScenePanel['bg']>

/** The default for a new colour background. */
export const DEFAULT_BG_COLOR = '#2a2a6a'

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** A background read safely: junk dropped; a media id wins over a colour. */
export function cleanBg(v: unknown): PanelBg | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const a = isNum(o.a) ? Math.max(0, Math.min(1, o.a)) : 1
  const alpha = a >= 1 ? {} : { a }
  if (typeof o.media === 'string' && o.media) return { media: o.media, ...alpha }
  const color = cleanColor(o.color)
  return color ? { color, ...alpha } : undefined
}

export const bgOf = (p: Pick<ScenePanel, 'bg'> | undefined): PanelBg | undefined => cleanBg(p?.bg)

/** The lane's bg field (set only when the panel has a background). */
export function laneBg(p: Pick<ScenePanel, 'bg'>): { bg?: PanelBg } {
  const b = cleanBg(p.bg)
  return b ? { bg: b } : {}
}

/** True when any lane has a panel background (the plain xstack graph cannot be used). */
export const hasPanelBg = (lanes: Pick<Lane, 'bg'>[]): boolean => lanes.some((l) => l.bg !== undefined)

/** Opacity 0..1 of a background (1 when unset). */
export const bgAlpha = (b: PanelBg): number => (b.a === undefined ? 1 : Math.max(0, Math.min(1, b.a)))

/** Cleans backgrounds read from a file. Returns the same arrangement when nothing changed. */
export function normalizePanelBgs(a: Arrangement): Arrangement {
  let changed = false
  const scenes = a.scenes.map((s) => {
    if (!s.panels.some((p) => 'bg' in p)) return s
    const panels = s.panels.map((p) => {
      if (!('bg' in p)) return p
      const b = cleanBg(p.bg)
      if (JSON.stringify(b) === JSON.stringify(p.bg)) return p
      changed = true
      const { bg: _bg, ...rest } = p
      return b ? { ...rest, bg: b } : rest
    })
    return { ...s, panels }
  })
  return changed ? { ...a, scenes } : a
}

/** Sets (or, with null, clears) the background of a scene panel. Mutates `panel`. */
export function setPanelBg(panel: ScenePanel, bg: PanelBg | null): void {
  const b = bg ? cleanBg(bg) : undefined
  if (b) panel.bg = b
  else delete panel.bg
}

/**
 * The background a `panel.setBackground` request asks for, resolved against the panel's current one: `kind` none/color/
 * media; `color` and `media` set the source (a colour keeps the current colour, else the default); `opacity` alone
 * changes the opacity of the current background.
 */
export function bgPatch(panel: ScenePanel, a: Record<string, unknown>): PanelBg | null {
  const cur = bgOf(panel)
  const kind = (a.kind as string | undefined) ?? (a.media !== undefined ? 'media' : a.color !== undefined ? 'color' : cur ? ('media' in cur ? 'media' : 'color') : 'color')
  if (kind === 'none') return null
  const alpha = (a.opacity as number | undefined) ?? cur?.a
  const tail = alpha === undefined || alpha >= 1 ? {} : { a: alpha }
  if (kind === 'media') {
    const media = (a.media as string | undefined) ?? (cur && 'media' in cur ? cur.media : undefined)
    return media ? { media, ...tail } : cur ? { ...cur, ...tail } : null
  }
  const color = cleanColor(a.color) ?? (cur && 'color' in cur ? cur.color : DEFAULT_BG_COLOR)
  return { color, ...tail }
}

/** Gives the other panels of the scene (or of every scene) the background of `panelId`. Returns how many changed. Mutates `a`. */
export function copyPanelBg(a: Arrangement, sceneId: string, panelId: string, to: 'scene' | 'project'): number {
  const src = a.scenes.find((s) => s.id === sceneId)?.panels.find((p) => p.id === panelId)
  if (!src) return 0
  const b = bgOf(src)
  let n = 0
  for (const s of a.scenes) {
    if (to === 'scene' && s.id !== sceneId) continue
    if (s.card?.owner?.lock.includes('edit')) continue
    for (const p of s.panels) {
      if (p === src) continue
      const before = JSON.stringify(bgOf(p))
      setPanelBg(p, b ?? null)
      if (JSON.stringify(bgOf(p)) !== before) n++
    }
  }
  if (n) a.edited = true
  return n
}

/**
 * The montage-background item a panel background is drawn as, for a scene of output frames [f0, f1): a colour, or a file
 * covering the panel (a video loops from its start), so Preview and export share `bgVideoTime` and `bgSourceTime`.
 */
export function panelBgItem(sceneId: string, panelId: string, b: PanelBg, f0: number, f1: number): BgItem {
  return {
    unit: `pb:${sceneId}:${panelId}`,
    scope: sceneId,
    f0,
    f1,
    u0: f0,
    source: b.media ? { kind: 'media', sourceId: b.media } : { kind: 'color', color: b.color ?? DEFAULT_BG_COLOR },
    inPoint: 0,
    fit: 'fill',
    focusX: 0.5,
    focusY: 0.5,
    end: 'loop',
    look: [],
    overlays: []
  }
}
