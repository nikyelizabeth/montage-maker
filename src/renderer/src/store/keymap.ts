/**
 * UQ-3 shortcut presets + editor model.
 * Overlays the static COMMANDS registry; never a second command list.
 * Persistence: profile settings `ui.keymap` (encrypted with the profile). Legacy `mm.keymap.v1`
 * localStorage is migrated once on real unlock; decoy sessions never read it.
 */
import { acceleratorId, formatAccelerator, parseAccelerator, type AccPlatform, type KeyEventLike } from '../../../shared/accelerator'
import { COMMANDS, type CommandDef, type ShortcutScope } from '../../../shared/commands'
import {
  KEYMAP_STORAGE_KEY,
  KEYMAP_VERSION,
  cleanOverlay,
  emptyKeymapState,
  keymapHydrationPlan,
  parseKeymapState,
  persistableKeymap,
  type KeymapBinding,
  type KeymapOverlay,
  type KeymapState
} from '../../../shared/keymap'
import { commandForKey, shortcutTable, type ShortcutEntry } from '../../../shared/shortcuts'

export {
  KEYMAP_STORAGE_KEY,
  KEYMAP_VERSION,
  MAX_ALSO,
  MAX_OVERLAY_ENTRIES,
  cleanOverlay,
  emptyKeymapState,
  keymapHydrationPlan,
  parseKeymapState,
  persistableKeymap,
  type KeymapBinding,
  type KeymapOverlay,
  type KeymapState
} from '../../../shared/keymap'

export interface KeymapPreset {
  id: string
  name: string
  description: string
  overlay: KeymapOverlay
}

export interface KeymapConflict {
  accelerator: string
  commandIds: string[]
  scopes: ShortcutScope[]
}

export type KeymapImportResult = { ok: true; state: KeymapState } | { ok: false; error: string }

/**
 * Built-in presets use neutral names (Codex decision: no trademarked product names without legal review).
 * Overlays are modelled on common editor layouts but only touch commands that exist in COMMANDS.
 */
export const KEYMAP_PRESETS: readonly KeymapPreset[] = [
  {
    id: 'default',
    name: 'Default (Mirage)',
    description: 'The built-in Montage Mirage shortcuts.',
    overlay: {}
  },
  {
    id: 'video-nle',
    name: 'Video NLE',
    description: 'Timeline-first layout: blade on C, redo on Ctrl+Shift+Z, command search on Ctrl+F.',
    overlay: {
      'edit.redo': { shortcut: 'Mod+Shift+Z', also: [] },
      'timeline.bladeTool': { shortcut: 'C' },
      'timeline.bladeSelected': { shortcut: 'Mod+K' },
      'timeline.rippleDelete': { shortcut: 'Shift+Delete' },
      'timeline.split': { shortcut: 'S' },
      'timeline.insert': { shortcut: ',' },
      'timeline.overwrite': { shortcut: '.' },
      'timeline.replace': { shortcut: 'F11' },
      'timeline.fitToFill': { shortcut: 'Shift+F11' },
      'search.open': { shortcut: 'Mod+F' }
    }
  },
  {
    id: 'color-timeline',
    name: 'Color timeline',
    description: 'Blade on B, split on Mod+B; Focus mode stays on Shift+F (default).',
    overlay: {
      'timeline.bladeTool': { shortcut: 'B' },
      'timeline.bladeSelected': { shortcut: 'Mod+B' },
      'timeline.bladeAll': { shortcut: 'Mod+Shift+B' },
      'browser.bookmarksBar': { shortcut: 'Mod+Alt+B' }
    }
  },
  {
    id: 'pro-audio',
    name: 'Pro audio',
    description: 'Music transport emphasis: metronome on Mod+M, loop on Mod+Shift+L, tuner on Mod+T.',
    overlay: {
      'music.metronomeToggle': { shortcut: 'Mod+M' },
      'music.loopToggle': { shortcut: 'Mod+Shift+L' },
      'music.tunerToggle': { shortcut: 'Mod+T' },
      'music.playStop': { shortcut: 'Space' }
    }
  },
  {
    id: 'music-production',
    name: 'Music production',
    description: 'Arrangement and MIDI: metronome on K, duplicate on Mod+Shift+D, loop on Mod+Shift+L.',
    overlay: {
      'music.metronomeToggle': { shortcut: 'K' },
      'music.duplicateClip': { shortcut: 'Mod+Shift+D' },
      'music.splitClip': { shortcut: 'Mod+E' },
      'music.loopToggle': { shortcut: 'Mod+Shift+L' },
      'timeline.addKeyframe': { shortcut: 'Mod+Alt+K' }
    }
  },
  {
    id: 'session-loop',
    name: 'Session loop',
    description: 'Loop-centric music keys: loop on L, play on Enter, metronome on C.',
    overlay: {
      'music.loopToggle': { shortcut: 'L' },
      'music.playStop': { shortcut: 'Enter' },
      'music.metronomeToggle': { shortcut: 'C' },
      'music.locateBack': { shortcut: 'Mod+Left' },
      'music.locateForward': { shortcut: 'Mod+Right' }
    }
  }
]

const presetById = new Map(KEYMAP_PRESETS.map((p) => [p.id, p]))

export function builtinPreset(id: string): KeymapPreset | undefined {
  return presetById.get(id)
}

export function applyOverlay(list: readonly CommandDef[] = COMMANDS, overlay: KeymapOverlay = {}): CommandDef[] {
  if (!Object.keys(overlay).length) return [...list]
  return list.map((c) => {
    const b = overlay[c.id]
    if (!b) return c
    const next: CommandDef = { ...c }
    if (b.shortcut === null) delete next.shortcut
    else if (typeof b.shortcut === 'string') next.shortcut = b.shortcut
    if (b.also !== undefined) {
      if (b.also.length) next.also = [...b.also]
      else delete next.also
    }
    return next
  })
}

/** Shortcut table including component-local commands (for focused timeline/arrangement matching). */
export function shortcutTableIncludingLocal(list: readonly CommandDef[]): ShortcutEntry[] {
  const out: ShortcutEntry[] = []
  for (const c of list) {
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text ? parseAccelerator(text) : null
      if (acc) out.push({ id: c.id, acc, scope: c.scope ?? 'global' })
    }
  }
  return out
}

/**
 * Conflicts for the effective list: same accelerator id within a colliding scope pair
 * (mirrors validateCommands rules; used by the editor UI and tests).
 */
export function findConflicts(list: readonly CommandDef[]): KeymapConflict[] {
  const keys = new Map<string, { id: string; scope: ShortcutScope; text: string }[]>()
  for (const c of list) {
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      if (text === undefined) continue
      const acc = parseAccelerator(text)
      if (!acc) continue
      if (c.local && !c.scope) continue
      const scope = c.scope ?? 'global'
      const k = acceleratorId(acc)
      const seen = keys.get(k) ?? []
      keys.set(k, [...seen, { id: c.id, scope, text }])
    }
  }
  const out: KeymapConflict[] = []
  for (const [, rows] of keys) {
    const ids = new Set<string>()
    const scopes = new Set<ShortcutScope>()
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i]
        const b = rows[j]
        if (a.scope === b.scope || a.scope === 'global' || b.scope === 'global') {
          ids.add(a.id)
          ids.add(b.id)
          scopes.add(a.scope)
          scopes.add(b.scope)
        }
      }
    }
    if (ids.size) out.push({ accelerator: rows[0].text, commandIds: [...ids], scopes: [...scopes] })
  }
  return out
}

export function stateFromPreset(presetId: string): KeymapState {
  const p = builtinPreset(presetId) ?? builtinPreset('default')!
  return { version: KEYMAP_VERSION, activePresetId: p.id, overlay: { ...p.overlay } }
}

/** Apply a user edit; marks the map as `custom` when it no longer matches a built-in overlay. */
export function setBinding(state: KeymapState, commandId: string, binding: KeymapBinding | null): KeymapState {
  const overlay = { ...state.overlay }
  if (binding === null) delete overlay[commandId]
  else overlay[commandId] = binding
  const match = KEYMAP_PRESETS.find((p) => sameOverlay(p.overlay, overlay))
  return { version: KEYMAP_VERSION, activePresetId: match?.id ?? 'custom', overlay }
}

function sameOverlay(a: KeymapOverlay, b: KeymapOverlay): boolean {
  const ak = Object.keys(a).sort()
  const bk = Object.keys(b).sort()
  if (ak.length !== bk.length) return false
  for (let i = 0; i < ak.length; i++) {
    if (ak[i] !== bk[i]) return false
    const x = a[ak[i]]
    const y = b[bk[i]]
    if (x.shortcut !== y.shortcut) return false
    const xa = x.also ?? null
    const ya = y.also ?? null
    if (xa === null && ya === null) continue
    if (!xa || !ya || xa.length !== ya.length) return false
    for (let j = 0; j < xa.length; j++) if (xa[j] !== ya[j]) return false
  }
  return true
}

export function exportKeymap(state: KeymapState): string {
  return `${JSON.stringify(persistableKeymap(state), null, 2)}\n`
}

export function importKeymap(text: string): KeymapImportResult {
  if (typeof text !== 'string' || text.length === 0 || text.length > 200_000) return { ok: false, error: 'The file is empty or too large.' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' }
  }
  const state = parseKeymapState(raw)
  if (!state) return { ok: false, error: 'This is not a Montage Mirage shortcut map (version 1).' }
  const conflicts = findConflicts(applyOverlay(COMMANDS, state.overlay))
  if (conflicts.length) {
    return {
      ok: false,
      error: `Import refused: ${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'} (e.g. ${conflicts[0].accelerator} on ${conflicts[0].commandIds.join(', ')}).`
    }
  }
  return { ok: true, state }
}

export function formatBinding(c: CommandDef, platform: AccPlatform): string[] {
  const keys: string[] = []
  for (const text of [c.shortcut, ...(c.also ?? [])]) {
    const acc = text ? parseAccelerator(text) : null
    if (acc) keys.push(formatAccelerator(acc, platform))
  }
  return keys
}

/** Resolve a focused local/workspace command from the effective map (timeline / arrangement). */
export function localCommandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: 'video' | 'music' | 'combined'; focus?: 'video' | 'music' },
  ids: readonly string[],
  list: readonly CommandDef[]
): string | null {
  return commandForKey(ev, platform, ctx, ids, shortcutTableIncludingLocal(list))
}

export function globalCommandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: 'video' | 'music' | 'combined'; focus?: 'video' | 'music' },
  list: readonly CommandDef[]
): string | null {
  return commandForKey(ev, platform, ctx, undefined, shortcutTable(list))
}

// ---- Live store (renderer) ---------------------------------------------------------------------------------

let live: KeymapState = emptyKeymapState()
const listeners = new Set<() => void>()
let hydrateGen = 0

/** Cross-window sync: pop-outs cannot call settings:get, so the editor publishes the live map over BroadcastChannel. */
const KEYMAP_BC = 'mm.keymap.v1'
let keymapBc: BroadcastChannel | null = null

export function getKeymapState(): KeymapState {
  return live
}

export function effectiveCommands(state: KeymapState = live): CommandDef[] {
  return applyOverlay(COMMANDS, state.overlay)
}

export function subscribeKeymap(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function emit(): void {
  for (const fn of listeners) fn()
}

function ensureKeymapBroadcast(): void {
  if (keymapBc || typeof BroadcastChannel === 'undefined') return
  try {
    keymapBc = new BroadcastChannel(KEYMAP_BC)
  } catch {
    return
  }
  keymapBc.onmessage = (ev: MessageEvent<{ type?: string; state?: unknown }>) => {
    const data = ev.data
    if (!data || typeof data !== 'object') return
    if (data.type === 'request') {
      publishKeymapState()
      return
    }
    if (data.type === 'state') {
      const parsed = parseKeymapState(data.state)
      if (!parsed) return
      // Another window's map: apply in memory only (views must not call setSettings).
      live = persistableKeymap(parsed)
      emit()
    }
  }
}

function publishKeymapState(): void {
  ensureKeymapBroadcast()
  try {
    keymapBc?.postMessage({ type: 'state', state: persistableKeymap(live) })
  } catch {
    /* BroadcastChannel unavailable */
  }
}

function readLocalText(storage: Pick<Storage, 'getItem'> | null): string | null {
  if (!storage) return null
  try {
    return storage.getItem(KEYMAP_STORAGE_KEY)
  } catch {
    return null
  }
}

function clearLocalKeymap(storage: Pick<Storage, 'removeItem'> | null): void {
  if (!storage) return
  try {
    storage.removeItem(KEYMAP_STORAGE_KEY)
  } catch {
    /* private mode */
  }
}

/** Persist into profile settings only (never localStorage — decoy/lock must not see a stale copy). */
async function persistKeymapToSettings(state: KeymapState): Promise<void> {
  try {
    const api = typeof window !== 'undefined' ? window.api : undefined
    if (!api?.getSettings || !api?.setSettings) return
    const security = api.security?.get ? await api.security.get() : null
    if (security?.decoy || security?.locked) return
    const s = await api.getSettings()
    if (!s) return
    await api.setSettings({ ...s, ui: { ...s.ui, keymap: persistableKeymap(state) } })
  } catch {
    /* locked / decoy / unavailable */
  }
}

export function setKeymapState(next: KeymapState, persist = true): void {
  live = persistableKeymap(next)
  if (persist) void persistKeymapToSettings(live)
  emit()
  publishKeymapState()
}

/** Test helper: parse legacy localStorage JSON the same way unlock migration does. */
export function loadKeymapFromStorage(storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): KeymapState {
  const text = readLocalText(storage)
  if (!text) return emptyKeymapState()
  try {
    return parseKeymapState(JSON.parse(text)) ?? emptyKeymapState()
  } catch {
    return emptyKeymapState()
  }
}

/** @deprecated Kept for unit tests of the legacy shape; production no longer writes localStorage. */
export function saveKeymapToStorage(state: KeymapState, storage: Pick<Storage, 'setItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): void {
  if (!storage) return
  try {
    storage.setItem(KEYMAP_STORAGE_KEY, JSON.stringify(persistableKeymap(state)))
  } catch {
    /* quota / private mode */
  }
}

/**
 * Call once when the editor or a pop-out mounts. Loads `ui.keymap` after unlock; migrates `mm.keymap.v1` once.
 * Decoy: empty map, localStorage untouched (so a later real unlock can still migrate).
 * Pop-outs: settings:get is refused — they request the editor's live map over BroadcastChannel instead.
 */
export function initKeymapFromStorage(): KeymapState {
  const gen = ++hydrateGen
  ensureKeymapBroadcast()
  void hydrateKeymapFromProfile(gen)
  try {
    keymapBc?.postMessage({ type: 'request' })
  } catch {
    /* BroadcastChannel unavailable */
  }
  return live
}

async function hydrateKeymapFromProfile(gen: number): Promise<void> {
  const storage = typeof localStorage !== 'undefined' ? localStorage : null
  try {
    const api = typeof window !== 'undefined' ? window.api : undefined
    const security = api?.security?.get ? await api.security.get() : null
    const decoy = !!security?.decoy
    let settings: { ui?: { keymap?: unknown } } | null = null
    let settingsUnavailable = false
    if (!decoy && api?.getSettings) {
      try {
        settings = await api.getSettings()
      } catch {
        // Pop-out / restricted window: settings:get refused — BroadcastChannel carries the map.
        settingsUnavailable = true
        settings = null
      }
    }
    if (settingsUnavailable) {
      if (gen !== hydrateGen) return
      // Do not clobber a map already received from the editor with an empty default.
      try {
        keymapBc?.postMessage({ type: 'request' })
      } catch {
        /* ignore */
      }
      return
    }
    const localText = decoy ? null : readLocalText(storage)
    const plan = keymapHydrationPlan({
      decoy,
      settingsKeymap: settings?.ui?.keymap,
      localText
    })
    if (gen !== hydrateGen) return
    live = persistableKeymap(plan.state)
    emit()
    publishKeymapState()
    if (plan.migrateAndPersist) {
      await persistKeymapToSettings(live)
      clearLocalKeymap(storage)
    } else if (plan.clearLocalOnly) {
      clearLocalKeymap(storage)
    }
  } catch {
    if (gen !== hydrateGen) return
    // Fallback: keep memory default; do not pull localStorage when security state is unknown.
    // Still listen/request so a pop-out can receive the editor's map.
    ensureKeymapBroadcast()
    try {
      keymapBc?.postMessage({ type: 'request' })
    } catch {
      /* ignore */
    }
  }
}
