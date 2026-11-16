/**
 * Detachable workspace panels and where their windows go (D3.4, plan `docs/spec/2026-11-01-d3-plan.md` §2).
 * Pure: no Electron, no React, so the rules are unit-tested. `main/workspaceWindows.ts` connects it to windows.
 */

/** Panels that can be shown in a window of their own. D4 added the Browser. */
export const PANELS = ['library', 'preview', 'timeline', 'properties', 'mixer', 'jobs', 'browser', 'transport', 'arrangement', 'musicMixer', 'pianoRoll', 'history', 'editIndex'] as const
export type PanelId = (typeof PANELS)[number]

export const isPanel = (v: unknown): v is PanelId => typeof v === 'string' && (PANELS as readonly string[]).includes(v)

/** Panels whose window content exists in the renderer (`ViewApp`); the others have no pop-out button yet. */
export const VIEW_READY: readonly PanelId[] = ['timeline', 'browser', 'library', 'properties', 'mixer', 'jobs', 'transport', 'musicMixer', 'pianoRoll', 'arrangement', 'history', 'editIndex']

/**
 * Large sub-sections of a panel that can be popped out on their own (D3.6). A section id is the `SectionDef.id` the panel
 * already renders (`montageSections`). Generic: a window is a panel plus an optional section of it.
 */
export const PANEL_SECTIONS: Readonly<Record<PanelId, readonly string[]>> = {
  library: ['media', 'music'],
  preview: [],
  timeline: [],
  properties: ['layout', 'clips', 'layers', 'text', 'effects', 'sound', 'lengths', 'output', 'batch', 'exportSummary', 'notes'],
  mixer: [],
  jobs: [],
  browser: [],
  transport: [],
  arrangement: [],
  musicMixer: [],
  pianoRoll: [],
  history: [],
  editIndex: []
}

/**
 * Window kinds the DAW releases will add (1.6.5+). Registered now as DISABLED entries so a saved layout can name them
 * later; until a kind is enabled it is never opened, never counted and never shown (no empty windows).
 */
export const FUTURE_KINDS = [
  'arrangement',
  'pianoRoll',
  'drumEditor',
  'audioEditor',
  'musicMixer',
  'pluginBrowser',
  'pluginEditor',
  'instruments',
  'recording',
  'automation',
  'meters',
  'musicPreview'
] as const
export type FutureKind = (typeof FUTURE_KINDS)[number]

/** Enabled future kinds. A DAW release adds its kind here together with its window content (DAW-CARRY-5: mixer, piano roll; 5b: arrangement). */
export const ENABLED_FUTURE_KINDS: readonly FutureKind[] = ['musicMixer', 'pianoRoll', 'arrangement']

export const isFutureKind = (v: unknown): v is FutureKind => typeof v === 'string' && (FUTURE_KINDS as readonly string[]).includes(v)

/** A kind that is registered but disabled, or not known at all, can't be opened: layouts naming it ignore it. */
export const isOpenableKind = (v: unknown): boolean => isPanel(v) || (isFutureKind(v) && ENABLED_FUTURE_KINDS.includes(v))

/** Keeps only the window keys that can be opened now (known panels/sections); unknown and disabled kinds are dropped safely. */
export function openableKeys(keys: unknown): WindowKey[] {
  if (!Array.isArray(keys)) return []
  const out: WindowKey[] = []
  for (const k of keys) if (typeof k === 'string' && parseKey(k) && !out.includes(k)) out.push(k)
  return out
}

/** The identity of one window: a panel (`properties`) or one section of it (`properties:sound`). */
export type WindowKey = string

export const isSection = (panel: PanelId, v: unknown): v is string => typeof v === 'string' && PANEL_SECTIONS[panel].includes(v)

export const windowKey = (panel: PanelId, section?: string): WindowKey => (section ? `${panel}:${section}` : panel)

/** `properties:sound` -> {panel, section}; anything that is not a known panel/section pair is null. */
export function parseKey(key: unknown): { panel: PanelId; section?: string } | null {
  if (typeof key !== 'string') return null
  const i = key.indexOf(':')
  const panel = i < 0 ? key : key.slice(0, i)
  if (!isPanel(panel)) return null
  if (i < 0) return { panel }
  const section = key.slice(i + 1)
  return isSection(panel, section) ? { panel, section } : null
}

/**
 * Whether opening `key` is allowed given the windows already open. A section of a panel that is open as a whole is
 * refused (it is already in that window); opening a whole panel is allowed and `absorbed` lists the section windows
 * that then close, since their content is part of the panel window.
 */
export function openRule(open: readonly WindowKey[], key: WindowKey): { allowed: boolean; focus?: WindowKey; absorbed: WindowKey[] } {
  if (open.includes(key)) return { allowed: false, focus: key, absorbed: [] }
  const k = parseKey(key)
  if (!k) return { allowed: false, absorbed: [] }
  if (k.section) return open.includes(k.panel) ? { allowed: false, focus: k.panel, absorbed: [] } : { allowed: true, absorbed: [] }
  return { allowed: true, absorbed: open.filter((o) => parseKey(o)?.panel === k.panel && o !== key) }
}

export const PANEL_TITLES: Readonly<Record<PanelId, string>> = {
  library: 'Media and music',
  preview: 'Preview',
  timeline: 'Timeline',
  properties: 'Properties',
  mixer: 'Mixer',
  jobs: 'Jobs',
  browser: 'Browser',
  transport: 'Transport',
  arrangement: 'Arrangement',
  musicMixer: 'Music mixer',
  pianoRoll: 'Piano roll',
  history: 'History',
  editIndex: 'Edit index'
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
  /** One section of the panel (D3.6); absent for the whole panel. */
  section?: string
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
  return JSON.stringify({ version: 1, windows: windows.map((w) => ({ panel: w.panel, ...(w.section ? { section: w.section } : {}), bounds: w.bounds, maximized: w.maximized, displayId: w.displayId })) }, null, 2)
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
    if (!isPanel(o['panel'])) continue
    const section = isSection(o['panel'], o['section']) ? o['section'] : undefined
    if (o['section'] !== undefined && !section) continue
    if (out.some((w) => w.panel === o['panel'] && w.section === section)) continue
    if (!finite(b['x']) || !finite(b['y']) || !finite(b['width']) || !finite(b['height'])) continue
    out.push({
      panel: o['panel'],
      ...(section ? { section } : {}),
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

/** The windows open now and their bounds; one entry per panel or section, in memory (the file is written on clean exit). */
export class OpenPanels {
  private readonly saved = new Map<WindowKey, SavedWindow>()

  has(key: WindowKey): boolean {
    return this.saved.has(key)
  }

  /** False when that panel/section already has a window. */
  open(w: SavedWindow): boolean {
    const key = windowKey(w.panel, w.section)
    if (this.saved.has(key)) return false
    this.saved.set(key, w)
    return true
  }

  update(key: WindowKey, patch: Partial<Omit<SavedWindow, 'panel' | 'section'>>): void {
    const w = this.saved.get(key)
    if (w) this.saved.set(key, { ...w, ...patch })
  }

  close(key: WindowKey): void {
    this.saved.delete(key)
  }

  clear(): void {
    this.saved.clear()
  }

  /** Detached windows in the panel list's order, each panel before its sections (what the editor's placeholders show). */
  detached(): WindowKey[] {
    const out: WindowKey[] = []
    for (const p of PANELS) {
      if (this.saved.has(p)) out.push(p)
      for (const s of PANEL_SECTIONS[p]) if (this.saved.has(windowKey(p, s))) out.push(windowKey(p, s))
    }
    return out
  }

  windows(): SavedWindow[] {
    return this.detached().map((k) => this.saved.get(k)!)
  }
}
