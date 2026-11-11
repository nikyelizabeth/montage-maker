// Picker -> profile window hand-off (FIX-seamless-picker-to-keypad-handoff). Pure, no Electron imports, so it is testable.
// The picker and each profile stay separate processes; what travels is only where the picker window is (bounds and
// maximized/fullscreen state), so the profile process can open its lock screen exactly there, hidden until painted.
// Never anything about the profile: no name, no secret.

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Where the picker window is: its normal (restored) bounds plus its state. */
export interface WindowPlacement extends Rect {
  maximized: boolean
  fullscreen: boolean
}

/** The editor's minimum size (createWindow minWidth/minHeight): the picker opens at least this big so the profile window can match it. */
export const EDITOR_MIN = { width: 1100, height: 700 } as const

/** How long the picker keeps its window up waiting for the profile window to be painted before it closes anyway. */
export const HANDOFF_SHOWN_TIMEOUT_MS = 20_000

/** How long the profile process waits for the picker's placement before it opens its window the usual way. */
export const HANDOFF_PLACEMENT_WAIT_MS = 4_000

const COORD = 100_000
const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi

/** Strict check of a placement read from the hand-off pipe: unknown shapes are refused, never partially trusted. */
export function parsePlacement(o: unknown): WindowPlacement | null {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null
  const p = o as Record<string, unknown>
  if (Object.keys(p).some((k) => !['x', 'y', 'width', 'height', 'maximized', 'fullscreen'].includes(k))) return null
  if (!isInt(p['x'], -COORD, COORD) || !isInt(p['y'], -COORD, COORD)) return null
  if (!isInt(p['width'], 100, COORD) || !isInt(p['height'], 100, COORD)) return null
  if (typeof p['maximized'] !== 'boolean' || typeof p['fullscreen'] !== 'boolean') return null
  return { x: p['x'], y: p['y'], width: p['width'], height: p['height'], maximized: p['maximized'], fullscreen: p['fullscreen'] }
}

const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** Fits `r` inside `area` (size first, then position), so nothing ends up behind a taskbar or off-screen. */
export function fitInto(r: Rect, area: Rect): Rect {
  const width = Math.min(r.width, area.width)
  const height = Math.min(r.height, area.height)
  const x = Math.min(Math.max(r.x, area.x), area.x + area.width - width)
  const y = Math.min(Math.max(r.y, area.y), area.y + area.height - height)
  return { x, y, width, height }
}

/** The picker window's first bounds: the editor's minimum size, centred in the work area (smaller only when the work area is). */
export function pickerWindowBounds(workArea: Rect): Rect {
  const width = Math.min(EDITOR_MIN.width, workArea.width)
  const height = Math.min(EDITOR_MIN.height, workArea.height)
  return { x: workArea.x + Math.round((workArea.width - width) / 2), y: workArea.y + Math.round((workArea.height - height) / 2), width, height }
}

/**
 * The profile window's start from the picker's placement: same normal bounds (kept inside the work area they are mostly on),
 * same maximized/fullscreen state. Null when the bounds are on no display any more (the window then opens the usual way).
 */
export function profileWindowStart(p: WindowPlacement, workAreas: readonly Rect[]): (Rect & { maximize: boolean; fullscreen: boolean }) | null {
  let best: Rect | null = null
  let bestArea = 0
  for (const a of workAreas) {
    const o = overlap(p, a)
    if (o > bestArea) {
      bestArea = o
      best = a
    }
  }
  if (!best) return null
  return { ...fitInto(p, best), maximize: p.maximized && !p.fullscreen, fullscreen: p.fullscreen }
}

/** Where a window is: its restored bounds and its state (what the next window takes over). */
export function placementOf(w: { isMaximized(): boolean; isFullScreen(): boolean; getBounds(): Rect; getNormalBounds(): Rect }): WindowPlacement {
  const maximized = w.isMaximized()
  const fullscreen = w.isFullScreen()
  const b = maximized || fullscreen ? w.getNormalBounds() : w.getBounds()
  return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height), maximized, fullscreen }
}

/**
 * Script run in the (still hidden) profile window after its first paint: resolves once the first real screen is in the page
 * (the lock screen's stage when locked, any app content otherwise) plus two frames' time to paint it, or after `maxMs`.
 * Timers, not requestAnimationFrame: a hidden window may not run animation frames. Reads the DOM only; returns nothing.
 */
export function firstScreenDrawnScript(locked: boolean, maxMs = 5000): string {
  const sel = JSON.stringify(locked ? '[data-login-stage]' : '#root > *')
  return `new Promise((done) => { const t0 = Date.now(); const tick = () => { if (document.querySelector(${sel}) || Date.now() - t0 > ${Math.max(0, Math.floor(maxMs))}) { setTimeout(() => done(true), 34); return } setTimeout(tick, 20) }; tick() })`
}

/** Bounds (and state) of two windows match: the profile window took the picker's place (±tolerance px for frame rounding). */
export function samePlace(a: Rect, b: Rect, tolerance = 1): boolean {
  return Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance && Math.abs(a.width - b.width) <= tolerance && Math.abs(a.height - b.height) <= tolerance
}
