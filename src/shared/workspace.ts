/**
 * Detachable workspace panels and where their windows go (D3.4, plan `docs/spec/2026-11-01-d3-plan.md` §2).
 * Pure: no Electron, no React, so the rules are unit-tested. `main/workspaceWindows.ts` connects it to windows.
 */

/** Panels that can be shown in a window of their own. D4 added the Browser. */
export const PANELS = ['library', 'preview', 'timeline', 'properties', 'mixer', 'jobs', 'browser'] as const
export type PanelId = (typeof PANELS)[number]

export const isPanel = (v: unknown): v is PanelId => typeof v === 'string' && (PANELS as readonly string[]).includes(v)

/** Panels whose window content exists in the renderer (`ViewApp`); the others have no pop-out button yet. */
export const VIEW_READY: readonly PanelId[] = ['timeline', 'browser']

export const PANEL_TITLES: Readonly<Record<PanelId, string>> = {
  library: 'Library',
  preview: 'Preview',
  timeline: 'Timeline',
  properties: 'Properties',
  mixer: 'Mixer',
  jobs: 'Jobs',
  browser: 'Browser'
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** One display as far as placement goes. */
export interface Area {
  id: number
  workArea: Rect
}

/** What is remembered per open workspace window. No project names or paths, ever. */
export interface SavedWindow {
  panel: PanelId
  bounds: Rect
  maximized: boolean
  displayId: number | null
}

export const MIN_SIZE = { width: 320, height: 200 } as const
export const DEFAULT_SIZE = { width: 960, height: 420 } as const

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Moves and shrinks `b` so it lies inside the work area nearest to it (by overlap, then by distance). */
export function clampBounds(b: Rect, areas: readonly Area[], preferred?: number | null): Rect {
  if (!areas.length) return b
  const overlap = (a: Rect): number => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const dist = (a: Rect): number => {
    const dx = Math.max(a.x - (b.x + b.width), 0, b.x - (a.x + a.width))
    const dy = Math.max(a.y - (b.y + b.height), 0, b.y - (a.y + a.height))
    return dx * dx + dy * dy
  }
  let best = areas[0]!
  for (const a of areas) {
    const o = overlap(a.workArea) - overlap(best.workArea)
    if (o > 0 || (o === 0 && overlap(a.workArea) === 0 && dist(a.workArea) < dist(best.workArea))) best = a
  }
  // A window that sits on no display at all (one that was unplugged) returns to the display it was on if that still exists.
  if (overlap(best.workArea) === 0 && preferred != null) best = areas.find((a) => a.id === preferred) ?? best
  const w = best.workArea
  const width = Math.min(Math.max(b.width, MIN_SIZE.width), w.width)
  const height = Math.min(Math.max(b.height, MIN_SIZE.height), w.height)
  return {
    x: Math.min(Math.max(b.x, w.x), w.x + w.width - width),
    y: Math.min(Math.max(b.y, w.y), w.y + w.height - height),
    width,
    height
  }
}

/** The file's content for the given windows (a small JSON document; nothing identifying a project). */
export function serializeLayout(windows: readonly SavedWindow[]): string {
  return JSON.stringify({ version: 1, windows: windows.map((w) => ({ panel: w.panel, bounds: w.bounds, maximized: w.maximized, displayId: w.displayId })) }, null, 2)
}

/** Reads `windows.json`; anything unexpected is dropped (one window per panel, known panels, finite numbers). */
export function parseLayout(text: string): SavedWindow[] {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return []
  }
  const list = (raw as { windows?: unknown } | null)?.windows
  if (!Array.isArray(list)) return []
  const out: SavedWindow[] = []
  for (const e of list) {
    const o = (e ?? {}) as Record<string, unknown>
    const b = (o['bounds'] ?? {}) as Record<string, unknown>
    if (!isPanel(o['panel']) || out.some((w) => w.panel === o['panel'])) continue
    if (!finite(b['x']) || !finite(b['y']) || !finite(b['width']) || !finite(b['height'])) continue
    out.push({
      panel: o['panel'],
      bounds: { x: Math.round(b['x']), y: Math.round(b['y']), width: Math.round(b['width']), height: Math.round(b['height']) },
      maximized: o['maximized'] === true,
      displayId: finite(o['displayId']) ? o['displayId'] : null
    })
  }
  return out
}

/** Session facts that decide whether layouts may be written or restored. */
export interface LayoutSession {
  /** A decoy (duress) session must look like a fresh one: it never reads or writes the real layout. */
  decoy: boolean
  locked: boolean
  projectOpen: boolean
  remember: boolean
}

/** Pop-outs come back at start only when remembered, a project is open, and the session is neither locked nor a decoy. */
export const mayRestore = (s: LayoutSession): boolean => s.remember && s.projectOpen && !s.decoy && !s.locked

/** `windows.json` is written (on a clean exit or when cleared) only outside decoy and locked sessions. */
export const mayWrite = (s: Pick<LayoutSession, 'decoy' | 'locked'>): boolean => !s.decoy && !s.locked

/** The windows open now and their bounds; one entry per panel, in memory (the file is written on clean exit). */
export class OpenPanels {
  private readonly saved = new Map<PanelId, SavedWindow>()

  has(p: PanelId): boolean {
    return this.saved.has(p)
  }

  /** False when the panel already has a window (one window per panel). */
  open(w: SavedWindow): boolean {
    if (this.saved.has(w.panel)) return false
    this.saved.set(w.panel, w)
    return true
  }

  update(p: PanelId, patch: Partial<Omit<SavedWindow, 'panel'>>): void {
    const w = this.saved.get(p)
    if (w) this.saved.set(p, { ...w, ...patch })
  }

  close(p: PanelId): void {
    this.saved.delete(p)
  }

  clear(): void {
    this.saved.clear()
  }

  /** Detached panels in the panel list's order (what the editor's placeholders show). */
  detached(): PanelId[] {
    return PANELS.filter((p) => this.saved.has(p))
  }

  windows(): SavedWindow[] {
    return this.detached().map((p) => this.saved.get(p)!)
  }
}
