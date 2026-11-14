/**
 * Workspace presets (plan 2026-11-03 section 8, req 45-46, 59). Pure: no Electron, no React, no files.
 * A preset is a name, the editor mode, how the panels are laid out and where pop-out windows go (as fractions of a display's
 * work area, so a preset made on one screen fits another). It never holds project data, paths or media names.
 * Built-ins are code, not stored. Custom presets live in `window-state.json` (profile-owned, never read or written in a decoy session).
 */
import type { ModeLayout } from './types'
import type { WorkspaceMode } from './workspaceMode'
import { parseKey, type Area, type Rect, type WindowKey } from './workspace'

export type PresetMode = 'quick' | 'advanced'

/** Where a window goes: the editor's own display, the primary one, or any display other than the editor's. */
export type PresetDisplay = 'same' | 'primary' | 'other'

export interface PresetWindow {
  key: WindowKey
  rel: { display: PresetDisplay; x: number; y: number; w: number; h: number }
  maximized?: boolean
}

export interface PresetLayout {
  sizes?: { left?: number; right?: number; bottom?: number }
  hidden?: { left?: boolean; right?: boolean; bottom?: boolean }
  sections?: Record<string, boolean>
}

export interface WorkspacePreset {
  id: string
  name: string
  mode: PresetMode
  layout: PresetLayout
  windows: PresetWindow[]
  assistant?: boolean
  mixer?: boolean
  /** Built-ins only (SH-2): the workspace this preset belongs to, and the flag that must be on before it is offered. */
  studio?: WorkspaceMode
  requires?: 'musicStudio'
}

export type PresetListResult = { ok: true; presets: WorkspacePreset[] } | { ok: false; error: string }
export type PresetApplyResult = { ok: true; mode: PresetMode; layout: PresetLayout; mixer: boolean; assistant: boolean; notes: string[] } | { ok: false; error: string }

export const MAX_CUSTOM_PRESETS = 24
export const MAX_PRESET_NAME = 40
const MAX_WINDOWS = 12
const MAX_SECTIONS = 40

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** A name as shown: single line, trimmed, at most 40 characters; empty when nothing usable is left. */
export function cleanPresetName(v: unknown): string {
  if (typeof v !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_PRESET_NAME).trim()
}

const sizeRange = { left: [240, 900], right: [260, 700], bottom: [90, 1200] } as const

function parseLayout(v: unknown): PresetLayout {
  const o = (v ?? {}) as Record<string, unknown>
  const out: PresetLayout = {}
  const s = (o['sizes'] ?? {}) as Record<string, unknown>
  const sizes: NonNullable<PresetLayout['sizes']> = {}
  for (const k of ['left', 'right', 'bottom'] as const) {
    const n = s[k]
    if (finite(n)) sizes[k] = Math.round(clamp(n, sizeRange[k][0], sizeRange[k][1]))
  }
  if (Object.keys(sizes).length) out.sizes = sizes
  const h = (o['hidden'] ?? {}) as Record<string, unknown>
  const hidden: NonNullable<PresetLayout['hidden']> = {}
  for (const k of ['left', 'right', 'bottom'] as const) if (typeof h[k] === 'boolean') hidden[k] = h[k]
  if (Object.keys(hidden).length) out.hidden = hidden
  const sec = (o['sections'] ?? {}) as Record<string, unknown>
  const sections: Record<string, boolean> = {}
  for (const id of Object.keys(sec).slice(0, MAX_SECTIONS)) {
    if (/^[a-z][a-zA-Z0-9]{0,30}$/.test(id) && typeof sec[id] === 'boolean') sections[id] = sec[id] as boolean
  }
  if (Object.keys(sections).length) out.sections = sections
  return out
}

function parseWindows(v: unknown): PresetWindow[] {
  if (!Array.isArray(v)) return []
  const out: PresetWindow[] = []
  for (const e of v) {
    const o = (e ?? {}) as Record<string, unknown>
    const r = (o['rel'] ?? {}) as Record<string, unknown>
    if (typeof o['key'] !== 'string' || !parseKey(o['key']) || out.some((w) => w.key === o['key'])) continue
    const d = r['display']
    if (d !== 'same' && d !== 'primary' && d !== 'other') continue
    if (!finite(r['x']) || !finite(r['y']) || !finite(r['w']) || !finite(r['h'])) continue
    const w = clamp(r['w'], 0.1, 1)
    const h = clamp(r['h'], 0.1, 1)
    out.push({
      key: o['key'],
      rel: { display: d, x: clamp(r['x'], 0, 1 - w), y: clamp(r['y'], 0, 1 - h), w, h },
      ...(o['maximized'] === true ? { maximized: true } : {})
    })
    if (out.length >= MAX_WINDOWS) break
  }
  return out
}

/** Reads the stored list defensively: unknown fields dropped, names cleaned, duplicates and over-cap entries removed. */
export function parsePresets(v: unknown): WorkspacePreset[] {
  if (!Array.isArray(v)) return []
  const out: WorkspacePreset[] = []
  for (const e of v) {
    const o = (e ?? {}) as Record<string, unknown>
    const name = cleanPresetName(o['name'])
    const id = typeof o['id'] === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o['id']) ? o['id'] : ''
    if (!name || !id || out.some((p) => p.id === id) || isBuiltinId(id)) continue
    out.push({
      id,
      name,
      mode: o['mode'] === 'quick' ? 'quick' : 'advanced',
      layout: parseLayout(o['layout']),
      windows: parseWindows(o['windows']),
      ...(o['assistant'] === true ? { assistant: true } : {}),
      ...(o['mixer'] === true ? { mixer: true } : {})
    })
    if (out.length >= MAX_CUSTOM_PRESETS) break
  }
  return out
}

// ---- Built-ins -----------------------------------------------------------------------------------------------------------

const full = (display: PresetDisplay): PresetWindow['rel'] => ({ display, x: 0, y: 0, w: 1, h: 1 })

export const BUILTIN_PRESETS: readonly WorkspacePreset[] = [
  // Video / Montage Studio: the app's default layout (the Editing layout under the studio's own name).
  { id: 'builtin-video-studio', name: 'Video Studio', mode: 'advanced', studio: 'video', layout: { sizes: { left: 300, right: 340, bottom: 360 }, hidden: { left: false, right: false, bottom: false } }, windows: [] },
  // DAW presets (1.6.5 and later): registered now, offered only once the flag is on. Their panels arrive with the DAW.
  { id: 'builtin-music-studio', name: 'Music Studio', mode: 'advanced', studio: 'music', requires: 'musicStudio', layout: { sizes: { left: 300, right: 340, bottom: 320 }, hidden: { left: false, right: false, bottom: false } }, windows: [] },
  // DAW-CARRY-5b: Music Studio for two monitors: the music mixer fills the other display (one display: placed automatically, with a note).
  { id: 'builtin-music-dual', name: 'Music Studio, two monitors', mode: 'advanced', studio: 'music', requires: 'musicStudio', layout: { sizes: { left: 300, right: 340, bottom: 320 }, hidden: { left: false, right: false, bottom: false } }, windows: [{ key: 'musicMixer', rel: full('other'), maximized: true }] },
  // R14: Music Video Production — library + inspector + timeline open, mixer on, picture preview on the other display when present.
  {
    id: 'builtin-combined-production',
    name: 'Music Video Production',
    mode: 'advanced',
    studio: 'combined',
    requires: 'musicStudio',
    layout: {
      sizes: { left: 380, right: 340, bottom: 320 },
      hidden: { left: false, right: false, bottom: false },
      sections: { clips: true, lengths: true, sound: true, effects: false }
    },
    windows: [{ key: 'preview', rel: full('other'), maximized: true }],
    mixer: true
  },
  { id: 'builtin-editing', name: 'Editing', mode: 'advanced', layout: { sizes: { left: 300, right: 340, bottom: 360 }, hidden: { left: false, right: false, bottom: false } }, windows: [] },
  {
    id: 'builtin-dual',
    name: 'Dual monitor',
    mode: 'advanced',
    layout: { sizes: { left: 420, right: 340, bottom: 170 }, hidden: { left: false, right: false, bottom: false } },
    windows: [{ key: 'preview', rel: full('other'), maximized: true }]
  },
  { id: 'builtin-media', name: 'Media organisation', mode: 'advanced', layout: { sizes: { left: 640 }, hidden: { left: false, right: true, bottom: true } }, windows: [] },
  { id: 'builtin-ai', name: 'AI editing', mode: 'advanced', layout: { sizes: { right: 520, bottom: 170 }, hidden: { left: false, right: false, bottom: false } }, windows: [], assistant: true },
  // Task layouts (UX-video-efficiency-b cp4): only panel sizes, visibility and which Properties sections are open (most used first).
  { id: 'builtin-trim', name: 'Trim', mode: 'advanced', layout: { sizes: { left: 300, right: 300, bottom: 360 }, hidden: { left: false, right: true, bottom: false }, sections: { clips: true, lengths: true, effects: false, sound: false } }, windows: [] },
  { id: 'builtin-effects-colour', name: 'Effects and colour', mode: 'advanced', layout: { sizes: { left: 300, right: 480, bottom: 170 }, hidden: { left: false, right: false, bottom: false }, sections: { effects: true, layers: true, text: false, clips: false } }, windows: [] },
  { id: 'builtin-review', name: 'Review', mode: 'advanced', layout: { sizes: { bottom: 120 }, hidden: { left: true, right: true, bottom: false } }, windows: [] },
  { id: 'builtin-audio', name: 'Audio mixing', mode: 'advanced', layout: { sizes: { bottom: 300 }, hidden: { left: true, right: false, bottom: false } }, windows: [], mixer: true }
]

export const isBuiltinId = (id: string): boolean => BUILTIN_PRESETS.some((p) => p.id === id)

/** Built-ins offered now: "AI editing" only when the assistant is allowed; the Music and Combined presets only when the DAW flag is on. */
export const builtinPresets = (assistantAllowed: boolean, flags: { musicStudio: boolean } = { musicStudio: false }): WorkspacePreset[] =>
  BUILTIN_PRESETS.filter((p) => (assistantAllowed || !p.assistant) && (!p.requires || flags[p.requires]))

// ---- Capture and resolve -------------------------------------------------------------------------------------------------

export interface DisplayArea extends Area {
  primary?: boolean
}

export interface OpenWindowInfo {
  key: WindowKey
  bounds: Rect
  maximized: boolean
}

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

const displayHolding = (r: Rect, displays: readonly DisplayArea[]): DisplayArea | undefined => {
  let best: DisplayArea | undefined
  let bestO = -1
  for (const d of displays) {
    const o = overlap(r, d.workArea)
    if (o > bestO) {
      best = d
      bestO = o
    }
  }
  return best
}

/** Window part of a preset from the windows open now. `editorDisplay` is the display the editor window is on. */
export function captureWindows(open: readonly OpenWindowInfo[], displays: readonly DisplayArea[], editorDisplay: number): PresetWindow[] {
  const out: PresetWindow[] = []
  for (const w of open) {
    if (!parseKey(w.key)) continue
    const d = displayHolding(w.bounds, displays)
    if (!d || d.workArea.width <= 0 || d.workArea.height <= 0) continue
    const display: PresetDisplay = d.id === editorDisplay ? 'same' : d.primary ? 'primary' : 'other'
    const wa = d.workArea
    const fw = clamp(w.bounds.width / wa.width, 0.1, 1)
    const fh = clamp(w.bounds.height / wa.height, 0.1, 1)
    out.push({
      key: w.key,
      rel: { display, x: clamp((w.bounds.x - wa.x) / wa.width, 0, 1 - fw), y: clamp((w.bounds.y - wa.y) / wa.height, 0, 1 - fh), w: fw, h: fh },
      ...(w.maximized ? { maximized: true } : {})
    })
    if (out.length >= MAX_WINDOWS) break
  }
  return out
}

export interface ResolvedWindow {
  key: WindowKey
  /** null: the wanted display is not there; the window is placed by the automatic rules instead. */
  bounds: Rect | null
  maximized: boolean
}

export interface ResolvedPreset {
  layout: PresetLayout
  windows: ResolvedWindow[]
  notes: string[]
}

/** Applies a preset to the displays present now. A missing display never fails the preset: that window falls back to automatic placement. */
export function resolvePreset(preset: WorkspacePreset, displays: readonly DisplayArea[], editorDisplay: number): ResolvedPreset {
  const notes: string[] = []
  const windows: ResolvedWindow[] = []
  const primary = displays.find((d) => d.primary) ?? displays[0]
  const editor = displays.find((d) => d.id === editorDisplay) ?? primary
  let missing = false
  for (const w of preset.windows) {
    let d: DisplayArea | undefined
    if (w.rel.display === 'same') d = editor
    else if (w.rel.display === 'primary') d = primary
    else d = displays.find((x) => x.id !== editor?.id)
    if (!d) {
      missing = true
      windows.push({ key: w.key, bounds: null, maximized: false })
      continue
    }
    const wa = d.workArea
    windows.push({
      key: w.key,
      bounds: { x: Math.round(wa.x + w.rel.x * wa.width), y: Math.round(wa.y + w.rel.y * wa.height), width: Math.round(w.rel.w * wa.width), height: Math.round(w.rel.h * wa.height) },
      maximized: w.maximized === true
    })
  }
  if (missing) notes.push('A display this layout used is not connected; those windows were placed automatically.')
  return { layout: preset.layout, windows, notes }
}

/** The layout part of a preset from the editor's per-mode layout. */
export function layoutOf(m: ModeLayout): PresetLayout {
  return { sizes: { left: m.left, right: m.right, bottom: m.bottom }, hidden: { ...m.hidden }, sections: { ...m.sections } }
}

/** A preset's layout laid over the current one; what the preset does not mention stays as it is. */
export function applyLayout(base: ModeLayout, l: PresetLayout): ModeLayout {
  return {
    sections: { ...base.sections, ...(l.sections ?? {}) },
    left: l.sizes?.left ?? base.left,
    right: l.sizes?.right ?? base.right,
    bottom: l.sizes?.bottom ?? base.bottom,
    hidden: { left: l.hidden?.left ?? base.hidden.left, right: l.hidden?.right ?? base.hidden.right, bottom: l.hidden?.bottom ?? base.hidden.bottom }
  }
}

// ---- List editing (all pure; the caller stores the result) ---------------------------------------------------------------

export function newPresetId(existing: readonly WorkspacePreset[], rand: () => number = Math.random): string {
  for (;;) {
    const id = `p${Math.floor(rand() * 0xffffffff).toString(36)}${existing.length.toString(36)}`
    if (!existing.some((p) => p.id === id)) return id
  }
}

/** A name not used by a built-in or another custom preset: "Name", "Name 2", ... within the 40-character limit. */
export function uniqueName(name: string, existing: readonly WorkspacePreset[], exceptId?: string): string {
  const base = cleanPresetName(name)
  if (!base) return ''
  const taken = new Set([...BUILTIN_PRESETS, ...existing.filter((p) => p.id !== exceptId)].map((p) => p.name.toLowerCase()))
  if (!taken.has(base.toLowerCase())) return base
  for (let n = 2; n < 1000; n++) {
    const suffix = ` ${n}`
    const candidate = base.slice(0, MAX_PRESET_NAME - suffix.length).trim() + suffix
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
  return ''
}

/** Adds a custom preset; refuses (null) past the cap or for an empty name. */
export function addPreset(list: readonly WorkspacePreset[], p: Omit<WorkspacePreset, 'id' | 'name'>, name: string, id: string): WorkspacePreset[] | null {
  if (list.length >= MAX_CUSTOM_PRESETS) return null
  const n = uniqueName(name, list)
  if (!n) return null
  const next = parsePresets([...list, { ...p, id, name: n }])
  return next.length === list.length + 1 ? next : null
}

export function renamePreset(list: readonly WorkspacePreset[], id: string, name: string): WorkspacePreset[] | null {
  if (!list.some((p) => p.id === id)) return null
  const n = uniqueName(name, list, id)
  return n ? list.map((p) => (p.id === id ? { ...p, name: n } : p)) : null
}

export const deletePreset = (list: readonly WorkspacePreset[], id: string): WorkspacePreset[] => list.filter((p) => p.id !== id)

/** Built-ins (code) then custom ones; the id decides which a command targets. */
export function findPreset(id: string, custom: readonly WorkspacePreset[], assistantAllowed: boolean, flags?: { musicStudio: boolean }): WorkspacePreset | undefined {
  return builtinPresets(assistantAllowed, flags).find((p) => p.id === id) ?? custom.find((p) => p.id === id)
}
