import type { Lane } from '../timeline'
import type { Arrangement, ScenePanel } from './model'

/**
 * Panel border, rounded corners and shadow (G3). Per panel in its scene (like `opacity`), px at output
 * size, all optional: a panel without them is drawn exactly as before, so older projects render the same.
 *
 * - border: drawn inside the panel's rectangle (the layout maths does not change), over the picture.
 * - radius: the picture and its border are clipped to a rounded rectangle (clamped to half the short side).
 * - shadow: a blurred copy of the rounded rectangle, offset by (dx, dy), drawn behind the panel. `blur` is
 *   the box-blur radius the export uses (two box passes); the Preview blurs with the matching Gaussian.
 *
 * Preview (`compositor.ts`) and export (`main/panelEdgesGraph.ts`) both read these values through the lane's
 * `edges`, and both use the signed-distance coverage below (`roundedCoverage` is the reference for the
 * export's `geq` expressions).
 */

export type PanelBorder = NonNullable<ScenePanel['border']>
export type PanelShadow = NonNullable<ScenePanel['shadow']>
export type PanelEdges = NonNullable<Lane['edges']>

export const MAX_BORDER = 200
export const MAX_RADIUS = 2000
export const MAX_SHADOW_OFFSET = 400
export const MAX_SHADOW_BLUR = 100

export const DEFAULT_BORDER: PanelBorder = { w: 6, color: '#ffffff' }
export const DEFAULT_SHADOW: PanelShadow = { dx: 8, dy: 8, blur: 10, color: '#000000', a: 0.5 }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const clampInt = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)))

/** '#rrggbb' (lower case) or undefined. */
export function cleanColor(v: unknown): string | undefined {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined
}

/** Opacity of a border or shadow: undefined when fully solid (or junk), else clamped to 0..1. */
function cleanAlpha(v: unknown): number | undefined {
  if (!isNum(v)) return undefined
  const a = Math.max(0, Math.min(1, v))
  return a >= 1 ? undefined : a
}

export function cleanBorder(v: unknown): PanelBorder | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  if (!isNum(o.w)) return undefined
  const w = clampInt(o.w, 0, MAX_BORDER)
  if (w <= 0) return undefined
  const a = cleanAlpha(o.a)
  return { w, color: cleanColor(o.color) ?? '#ffffff', ...(a === undefined ? {} : { a }) }
}

export function cleanRadius(v: unknown): number | undefined {
  if (!isNum(v)) return undefined
  const r = clampInt(v, 0, MAX_RADIUS)
  return r > 0 ? r : undefined
}

export function cleanShadow(v: unknown): PanelShadow | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const a = cleanAlpha(o.a)
  return {
    dx: isNum(o.dx) ? clampInt(o.dx, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET) : 0,
    dy: isNum(o.dy) ? clampInt(o.dy, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET) : 0,
    blur: isNum(o.blur) ? clampInt(o.blur, 0, MAX_SHADOW_BLUR) : 0,
    color: cleanColor(o.color) ?? '#000000',
    ...(a === undefined ? {} : { a })
  }
}

/** A panel's edges read safely (unset or junk fields dropped). */
export function edgesOf(p: Pick<ScenePanel, 'border' | 'radius' | 'shadow'> | undefined): PanelEdges {
  const border = cleanBorder(p?.border)
  const radius = cleanRadius(p?.radius)
  const shadow = cleanShadow(p?.shadow)
  return { ...(border ? { border } : {}), ...(radius ? { radius } : {}), ...(shadow ? { shadow } : {}) }
}

/** The lane's edges field (set only when the panel has any). */
export function laneEdges(p: Pick<ScenePanel, 'border' | 'radius' | 'shadow'>): { edges?: PanelEdges } {
  const e = edgesOf(p)
  return e.border || e.radius || e.shadow ? { edges: e } : {}
}

/** True when any lane has a border, rounded corners or shadow (the plain xstack graph cannot be used). */
export const hasEdges = (lanes: Pick<Lane, 'edges'>[]): boolean => lanes.some((l) => l.edges !== undefined)

/** The corner radius actually used in a w x h cell: at most half the short side. */
export const effRadius = (radius: number | undefined, w: number, h: number): number => Math.max(0, Math.min(Math.round(radius ?? 0), Math.floor(Math.min(w, h) / 2)))

/** The border width actually used: at most half the short side. */
export const effBorderWidth = (border: PanelBorder | undefined, w: number, h: number): number => (border ? Math.max(0, Math.min(border.w, Math.floor(Math.min(w, h) / 2))) : 0)

/** Alpha 0..1 of a border or shadow (1 when unset). */
export const edgeAlpha = (x: { a?: number } | undefined): number => (x?.a === undefined ? 1 : Math.max(0, Math.min(1, x.a)))

/** The shadow's blur radius as the export applies it, and how far the blur reaches around the shape. */
export const shadowMargin = (s: PanelShadow): number => 2 * s.blur + 2

/**
 * Signed distance of pixel (x, y) (integer pixel; its centre is used) from a rounded rectangle of
 * w x h with corner radius r, inset by `inset` on every side. Negative inside.
 */
export function roundedDistance(x: number, y: number, w: number, h: number, r: number, inset = 0): number {
  const hw = w / 2 - inset
  const hh = h / 2 - inset
  const rr = Math.max(0, Math.min(r - inset, hw, hh))
  const qx = Math.abs(x + 0.5 - w / 2) - (hw - rr)
  const qy = Math.abs(y + 0.5 - h / 2) - (hh - rr)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr
}

/** Coverage 0..1 (anti-aliased) of the rounded rectangle at pixel (x, y). */
export function roundedCoverage(x: number, y: number, w: number, h: number, r: number, inset = 0): number {
  return Math.max(0, Math.min(1, 0.5 - roundedDistance(x, y, w, h, r, inset)))
}

/** Coverage of the border ring (the rounded rectangle minus the one inset by the border width). */
export function ringCoverage(x: number, y: number, w: number, h: number, r: number, bw: number): number {
  return Math.max(0, roundedCoverage(x, y, w, h, r) - roundedCoverage(x, y, w, h, r, bw))
}

type EdgeFields = { border?: unknown; radius?: unknown; shadow?: unknown }

/** Cleans edges read from a file (junk dropped, numbers clamped). Returns the same arrangement when nothing changed. */
export function normalizeEdges(a: Arrangement): Arrangement {
  let changed = false
  const scenes = a.scenes.map((s) => {
    if (!s.panels.some((p) => 'border' in p || 'radius' in p || 'shadow' in p)) return s
    const panels = s.panels.map((p) => {
      if (!('border' in p || 'radius' in p || 'shadow' in p)) return p
      const raw = p as EdgeFields
      const e = edgesOf(p)
      const same = JSON.stringify([raw.border, raw.radius, raw.shadow]) === JSON.stringify([e.border, e.radius, e.shadow])
      if (same) return p
      changed = true
      const { border: _b, radius: _r, shadow: _s, ...rest } = p
      return { ...rest, ...e }
    })
    return { ...s, panels }
  })
  return changed ? { ...a, scenes } : a
}

export interface EdgesPatch {
  border?: PanelBorder | null
  radius?: number | null
  shadow?: PanelShadow | null
}

/** Sets (or, with null, clears) the given edges of a scene panel; fields not mentioned stay. Mutates `panel`. */
export function setEdges(panel: ScenePanel, patch: EdgesPatch): void {
  if (patch.border !== undefined) {
    const b = cleanBorder(patch.border)
    if (b) panel.border = b
    else delete panel.border
  }
  if (patch.radius !== undefined) {
    const r = cleanRadius(patch.radius)
    if (r) panel.radius = r
    else delete panel.radius
  }
  if (patch.shadow !== undefined) {
    const s = cleanShadow(patch.shadow)
    if (s) panel.shadow = s
    else delete panel.shadow
  }
}

/**
 * The change a `panel.setEdges` request asks for, resolved against the panel's current edges: giving any border
 * field turns the border on (6 px white unless set), any shadow field turns the shadow on (see `DEFAULT_SHADOW`).
 */
export function edgesPatch(panel: ScenePanel, a: Record<string, unknown>): EdgesPatch {
  const cur = edgesOf(panel)
  const out: EdgesPatch = {}
  if (a.borderW !== undefined || a.borderColor !== undefined || a.borderOpacity !== undefined) {
    const b = cur.border ?? DEFAULT_BORDER
    const w = (a.borderW as number | undefined) ?? b.w
    out.border = w > 0 ? { w, color: cleanColor(a.borderColor) ?? b.color, a: (a.borderOpacity as number | undefined) ?? cur.border?.a } : null
  }
  if (a.radius !== undefined) out.radius = a.radius as number
  if (a.shadow === false) out.shadow = null
  else if (a.shadow === true || ['shadowX', 'shadowY', 'shadowBlur', 'shadowColor', 'shadowOpacity'].some((k) => a[k] !== undefined)) {
    const s = cur.shadow ?? DEFAULT_SHADOW
    out.shadow = {
      dx: (a.shadowX as number | undefined) ?? s.dx,
      dy: (a.shadowY as number | undefined) ?? s.dy,
      blur: (a.shadowBlur as number | undefined) ?? s.blur,
      color: cleanColor(a.shadowColor) ?? s.color,
      a: (a.shadowOpacity as number | undefined) ?? s.a
    }
  }
  return out
}

/** Gives every panel of the scene (or of every scene) the edges of `from`. Returns how many panels changed. Mutates `a`. */
export function copyEdges(a: Arrangement, sceneId: string, panelId: string, to: 'scene' | 'project'): number {
  const src = a.scenes.find((s) => s.id === sceneId)?.panels.find((p) => p.id === panelId)
  if (!src) return 0
  const e = edgesOf(src)
  let n = 0
  for (const s of a.scenes) {
    if (to === 'scene' && s.id !== sceneId) continue
    if (s.card?.owner?.lock.includes('edit')) continue
    for (const p of s.panels) {
      if (p === src) continue
      const before = JSON.stringify(edgesOf(p))
      setEdges(p, { border: e.border ?? null, radius: e.radius ?? null, shadow: e.shadow ?? null })
      if (JSON.stringify(edgesOf(p)) !== before) n++
    }
  }
  if (n) a.edited = true
  return n
}
