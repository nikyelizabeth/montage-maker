/**
 * Where a detached panel window opens (plan `docs/spec/2026-11-03-ui-plan.md` section 6, req 27-33, 44).
 * Pure: no Electron. Deterministic: no randomness, ties go to display order and then side order. The main editor window is
 * only an input here (`parent`); this module never asks for it to move or resize.
 */
import { clampBounds, MIN_SIZE, type Area, type PanelId, type Rect } from './workspace'

export type Side = 'right' | 'left' | 'below' | 'above' | 'other'

/** Where each kind of panel prefers to go (best first). Others: any side. */
export const PANEL_PREFS: Readonly<Record<PanelId, readonly Side[]>> = {
  timeline: ['below', 'above', 'other', 'right', 'left'],
  library: ['left', 'right', 'other', 'below', 'above'],
  properties: ['right', 'left', 'other', 'below', 'above'],
  preview: ['other', 'right', 'left', 'below', 'above'],
  mixer: ['below', 'right', 'other', 'left', 'above'],
  jobs: ['below', 'right', 'other', 'left', 'above'],
  browser: ['other', 'right', 'left', 'below', 'above'],
  transport: ['below', 'above', 'other', 'right', 'left'],
  arrangement: ['below', 'above', 'other', 'right', 'left'],
  musicMixer: ['below', 'right', 'other', 'left', 'above'],
  pianoRoll: ['other', 'below', 'right', 'left', 'above'],
  history: ['right', 'left', 'other', 'below', 'above'],
  editIndex: ['right', 'left', 'other', 'below', 'above']
}

/** The size a panel would like when there is room. */
export const PANEL_SIZE: Readonly<Record<PanelId, { w: number; h: number }>> = {
  timeline: { w: 1100, h: 380 },
  library: { w: 520, h: 700 },
  properties: { w: 460, h: 700 },
  preview: { w: 960, h: 600 },
  // Room for one full song strip (name, inserts, sends, fader, dB, M/S/R, output) without scrolling; placeWindow clamps it
  // into the display work area and a size the user saved still wins (FIX-mixer-fader-alignment-overflow-review D2).
  mixer: { w: 900, h: 560 },
  jobs: { w: 560, h: 400 },
  browser: { w: 1100, h: 760 },
  transport: { w: 720, h: 160 },
  arrangement: { w: 1100, h: 420 },
  musicMixer: { w: 900, h: 600 },
  pianoRoll: { w: 1100, h: 560 },
  history: { w: 360, h: 640 },
  editIndex: { w: 560, h: 700 }
}

export interface PlaceRequest {
  panel: PanelId
  /** Preferred size (usually `PANEL_SIZE[panel]`). */
  size: { w: number; h: number }
  min: { w: number; h: number }
  /** The main editor window. */
  parent: Rect
  parentDisplay: number
  /** The parent covers at least 95 % of its work area (maximized / fullscreen). */
  parentFills: boolean
  displays: readonly Area[]
  /** Other open detached windows. */
  others: readonly Rect[]
  /** A remembered position; it wins whenever it is still valid (req 44). */
  saved?: Rect | null
  /** Automatic placement is on. Off: the plain cascade position is used. */
  auto: boolean
  /** The OS-style cascade position, used when `auto` is off. */
  cascade: Rect
}

export interface PlaceResult {
  bounds: Rect
  displayId: number
  reason: 'saved' | 'default' | 'side' | 'other-display' | 'overlap'
}

const area = (r: Rect): number => Math.max(0, r.width) * Math.max(0, r.height)

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

/** The display holding most of `r` (the first one when none does). */
export function displayOf(r: Rect, displays: readonly Area[]): number {
  let best = displays[0]
  let bestO = -1
  for (const d of displays) {
    const o = overlapArea(r, d.workArea)
    if (o > bestO) {
      best = d
      bestO = o
    }
  }
  return best?.id ?? 0
}

const centre = (r: Rect): { x: number; y: number } => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })

/** Fraction of `r` that lies on some work area. */
export function visibleFraction(r: Rect, displays: readonly Area[]): number {
  const total = area(r)
  if (!total) return 0
  let seen = 0
  for (const d of displays) seen += overlapArea(r, d.workArea)
  return Math.min(1, seen / total)
}

interface Candidate {
  rect: Rect
  displayId: number
  side: Side
}

function candidates(req: PlaceRequest): Candidate[] {
  const out: Candidate[] = []
  const { w: pw, h: ph } = req.size
  const p = req.parent
  for (const d of req.displays) {
    const W = d.workArea
    if (d.id === req.parentDisplay) {
      const right = W.x + W.width - (p.x + p.width)
      const left = p.x - W.x
      const below = W.y + W.height - (p.y + p.height)
      const above = p.y - W.y
      const fitW = Math.min(pw, W.width)
      const fitH = Math.min(ph, W.height)
      const sides: Array<[Side, Rect]> = [
        ['right', { x: p.x + p.width, y: Math.max(W.y, p.y), width: Math.min(pw, right), height: fitH }],
        ['left', { x: p.x - Math.min(pw, left), y: Math.max(W.y, p.y), width: Math.min(pw, left), height: fitH }],
        ['below', { x: Math.max(W.x, p.x), y: p.y + p.height, width: fitW, height: Math.min(ph, below) }],
        ['above', { x: Math.max(W.x, p.x), y: p.y - Math.min(ph, above), width: fitW, height: Math.min(ph, above) }]
      ]
      for (const [side, r] of sides) out.push({ rect: keepInside(r, W), displayId: d.id, side })
    } else {
      const width = Math.min(pw, W.width)
      const height = Math.min(ph, W.height)
      out.push({ rect: { x: W.x + Math.round((W.width - width) / 2), y: W.y + Math.round((W.height - height) / 2), width, height }, displayId: d.id, side: 'other' })
    }
  }
  return out
}

/** Slides a rectangle so it lies inside `W` (size unchanged unless larger than `W`). */
function keepInside(r: Rect, W: Rect): Rect {
  const width = Math.min(r.width, W.width)
  const height = Math.min(r.height, W.height)
  return { x: Math.min(Math.max(r.x, W.x), W.x + W.width - width), y: Math.min(Math.max(r.y, W.y), W.y + W.height - height), width, height }
}

const round = (r: Rect): Rect => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) })

export function placeWindow(req: PlaceRequest): PlaceResult {
  const { displays } = req
  const minW = Math.max(req.min.w, MIN_SIZE.width)
  const minH = Math.max(req.min.h, MIN_SIZE.height)
  if (!displays.length) return { bounds: round(req.cascade), displayId: 0, reason: 'default' }

  // A saved position wins whenever it is still mostly visible and big enough, auto or not.
  const s = req.saved
  if (s && s.width >= minW && s.height >= minH && visibleFraction(s, displays) >= 0.6) {
    const fitted = clampBounds(s, displays, displayOf(s, displays))
    return { bounds: round(fitted), displayId: displayOf(fitted, displays), reason: 'saved' }
  }
  if (!req.auto) {
    const fitted = clampBounds(req.cascade, displays)
    return { bounds: round(fitted), displayId: displayOf(fitted, displays), reason: 'default' }
  }

  const prefArea = req.size.w * req.size.h
  const prefs = PANEL_PREFS[req.panel]
  const parentArea = area(req.parent)
  const scored: Array<{ score: number; c: Candidate; order: number }> = []
  candidates(req).forEach((c, order) => {
    const a = area(c.rect)
    // No shrinking just to avoid overlap: too small a slot is not a candidate.
    if (c.rect.width < minW || c.rect.height < minH || a < 0.6 * prefArea) return
    if (visibleFraction(c.rect, displays) < 1) return
    const usable = Math.min(1, a / prefArea)
    const overParent = parentArea ? overlapArea(c.rect, req.parent) / a : 0
    const overOthers = req.others.reduce((n, o) => n + overlapArea(c.rect, o), 0) / a
    const d = Math.hypot(centre(c.rect).x - centre(req.parent).x, centre(c.rect).y - centre(req.parent).y) / 1000
    const sameDisplay = c.displayId === req.parentDisplay
    // A parent that fills its screen gives no proximity credit to same-display slots: another display wins when one exists.
    const dist = req.parentFills && sameDisplay ? 5 : d
    const rank = prefs.indexOf(c.side)
    const sideRank = rank < 0 ? prefs.length : rank
    const score = overParent * 10 + overOthers * 6 + (1 - usable) * 4 + dist + sideRank * 2
    scored.push({ score, c, order })
  })
  if (scored.length) {
    scored.sort((a, b) => a.score - b.score || a.order - b.order)
    const best = scored[0]!.c
    return { bounds: round(best.rect), displayId: best.displayId, reason: best.side === 'other' ? 'other-display' : 'side' }
  }
  return overlapFallback(req, minW, minH)
}

/** No clean slot: the least-overlapping visible position on the parent's display, cascaded by 28 px per open window. */
function overlapFallback(req: PlaceRequest, minW: number, minH: number): PlaceResult {
  const d = req.displays.find((a) => a.id === req.parentDisplay) ?? req.displays[0]!
  const W = d.workArea
  const width = Math.max(minW, Math.min(req.size.w, W.width))
  const height = Math.max(minH, Math.min(req.size.h, W.height))
  const spots: Array<[number, number]> = [
    [W.x + W.width - width, W.y + W.height - height],
    [W.x, W.y + W.height - height],
    [W.x + W.width - width, W.y],
    [W.x, W.y],
    [W.x + Math.round((W.width - width) / 2), W.y + Math.round((W.height - height) / 2)]
  ]
  let best: Rect | null = null
  let bestScore = Infinity
  for (const [x, y] of spots) {
    const r = { x, y, width, height }
    const score = overlapArea(r, req.parent) * 2 + req.others.reduce((n, o) => n + overlapArea(r, o), 0)
    if (score < bestScore) {
      best = r
      bestScore = score
    }
  }
  const step = req.others.length * 28
  const shifted = keepInside({ ...best!, x: best!.x - step, y: best!.y - step }, W)
  return { bounds: round(shifted), displayId: d.id, reason: 'overlap' }
}

/** Panels in the order Arrange places them (big first, so the smaller ones fit around). */
export const ARRANGE_ORDER: readonly PanelId[] = ['preview', 'timeline', 'library', 'properties', 'browser', 'mixer', 'jobs', 'arrangement', 'transport', 'pianoRoll', 'musicMixer', 'history']
