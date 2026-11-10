/**
 * UQ-3 shortcut keymap persistence shape (profile settings `ui.keymap`).
 * Pure parse/clean only — presets and the live renderer store stay in the renderer.
 */
import { parseAccelerator } from './accelerator'
import { COMMANDS } from './commands'

export const KEYMAP_VERSION = 1 as const
export const KEYMAP_STORAGE_KEY = 'mm.keymap.v1'
export const MAX_OVERLAY_ENTRIES = 400
export const MAX_ALSO = 4

/** Per-command accelerator override. `shortcut: null` clears the primary; omit `also` to leave extras unchanged, `also: []` clears them. */
export interface KeymapBinding {
  shortcut?: string | null
  also?: string[]
}

export type KeymapOverlay = Record<string, KeymapBinding>

export interface KeymapState {
  version: typeof KEYMAP_VERSION
  /** Built-in preset id, or `custom` when the user has edited bindings. */
  activePresetId: string
  overlay: KeymapOverlay
}

export const emptyKeymapState = (): KeymapState => ({ version: KEYMAP_VERSION, activePresetId: 'default', overlay: {} })

/** Drop unknown command ids, bad accelerators and oversize maps. */
export function cleanOverlay(raw: unknown, knownIds: ReadonlySet<string> = new Set(COMMANDS.map((c) => c.id))): KeymapOverlay {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: KeymapOverlay = {}
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_OVERLAY_ENTRIES) break
    if (!knownIds.has(id) || !v || typeof v !== 'object' || Array.isArray(v)) continue
    const o = v as Record<string, unknown>
    const binding: KeymapBinding = {}
    if (o.shortcut === null) binding.shortcut = null
    else if (typeof o.shortcut === 'string') {
      if (!parseAccelerator(o.shortcut)) continue
      binding.shortcut = o.shortcut
    }
    if (Array.isArray(o.also)) {
      const also: string[] = []
      for (const a of o.also.slice(0, MAX_ALSO)) {
        if (typeof a === 'string' && parseAccelerator(a)) also.push(a)
      }
      binding.also = also
    }
    if (binding.shortcut !== undefined || binding.also !== undefined) out[id] = binding
  }
  return out
}

/** Returns null for corrupt / wrong-version maps (callers omit or refuse). */
export function parseKeymapState(raw: unknown): KeymapState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o.version !== KEYMAP_VERSION) return null
  const activePresetId = typeof o.activePresetId === 'string' && o.activePresetId.length <= 40 ? o.activePresetId : 'custom'
  return { version: KEYMAP_VERSION, activePresetId, overlay: cleanOverlay(o.overlay) }
}

/** JSON shape written to `ui.keymap` / export files. */
export function persistableKeymap(state: KeymapState): KeymapState {
  return {
    version: KEYMAP_VERSION,
    activePresetId: state.activePresetId,
    overlay: cleanOverlay(state.overlay)
  }
}

export function keymapIsDefault(state: KeymapState): boolean {
  return state.activePresetId === 'default' && Object.keys(state.overlay).length === 0
}

export interface KeymapHydrationPlan {
  state: KeymapState
  /** Persist into profile settings and remove legacy localStorage. */
  migrateAndPersist: boolean
  /** Settings already own the map; drop stale localStorage only. */
  clearLocalOnly: boolean
}

/**
 * Decide what to load on unlock. Decoy never reads localStorage (would leak the real map into the blank session).
 * Locked / missing settings → empty; corrupt settings maps are refused (treated as absent).
 */
export function keymapHydrationPlan(opts: {
  decoy: boolean
  settingsKeymap: unknown
  localText: string | null
}): KeymapHydrationPlan {
  if (opts.decoy) {
    return { state: emptyKeymapState(), migrateAndPersist: false, clearLocalOnly: false }
  }
  const fromSettings = parseKeymapState(opts.settingsKeymap)
  if (fromSettings) {
    return { state: fromSettings, migrateAndPersist: false, clearLocalOnly: !!opts.localText }
  }
  let fromLocal: KeymapState | null = null
  if (opts.localText) {
    try {
      fromLocal = parseKeymapState(JSON.parse(opts.localText))
    } catch {
      fromLocal = null
    }
  }
  if (fromLocal && !keymapIsDefault(fromLocal)) {
    return { state: fromLocal, migrateAndPersist: true, clearLocalOnly: true }
  }
  return { state: emptyKeymapState(), migrateAndPersist: false, clearLocalOnly: !!opts.localText && !fromLocal }
}
