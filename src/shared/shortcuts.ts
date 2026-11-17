/**
 * Global shortcut dispatch (H2c), pure. Maps a keydown to a command id from the static registry; the renderer's
 * `useShortcuts` then runs the bound handler. Component-local keys (`local: true`) are never matched here.
 *
 * Overrides: pass an effective `CommandDef[]` (registry + keymap overlay) into `shortcutTable` / `commandForKey` /
 * `popoutCommandForKey`. There is no second dispatch table — only this path. Reserved/platform keys are refused by
 * `reservedAcceleratorReason` / `rebindProblem` before a binding is stored.
 *
 * TL-keymap-files: untrusted shortcut JSON is previewed/applied here (`previewKeymapFile`, session apply/undo/reset).
 * Five canonical file presets live in `KEYMAP_FILE_PRESETS`. Profile settings accept maps via `acceptSettingsKeymap`.
 */
import { COMMANDS, type CommandDef, type ShortcutScope } from './commands'
import type { WorkspaceMode } from './workspaceMode'
import {
  acceleratorId,
  matchesEvent,
  parseAccelerator,
  type AccPlatform,
  type Accelerator,
  type KeyEventLike
} from './accelerator'
import {
  KEYMAP_VERSION,
  emptyKeymapState,
  parseKeymapState,
  persistableKeymap,
  type KeymapOverlay,
  type KeymapState
} from './keymap'

/** Registered with a global accelerator but handled where the owner lives (TopBar F2 knows whether renaming is allowed). */
export const NOT_DISPATCHED = new Set<string>(['file.rename'])

/** The subset a pop-out window may offer once it can forward to the editor (no project edits, no dialogs). */
export const POPOUT_SHORTCUTS: readonly string[] = ['edit.undo', 'edit.redo', 'security.lockNow']

/**
 * OS / window-manager / Electron chords that must never be rebound (close, task switch, quit, system menu).
 * Compared via acceleratorId so Mod vs Ctrl/Cmd aliases collide correctly per platform text.
 */
const RESERVED_ACCELERATOR_TEXTS: Record<AccPlatform, readonly string[]> = {
  win32: ['Alt+F4', 'Alt+Tab', 'Alt+Escape', 'Alt+Space', 'Ctrl+Alt+Delete', 'Ctrl+Shift+Escape', 'Mod+Alt+Delete'],
  darwin: ['Mod+Q', 'Mod+Tab', 'Mod+`', 'Mod+Alt+Escape', 'Mod+Space', 'Ctrl+Mod+Q'],
  linux: ['Alt+F4', 'Alt+Tab', 'Alt+Escape', 'Mod+Q', 'Mod+Tab', 'Ctrl+Alt+Delete']
}

const reservedIdsByPlatform: Record<AccPlatform, ReadonlySet<string>> = {
  win32: new Set(),
  darwin: new Set(),
  linux: new Set()
}
for (const platform of Object.keys(RESERVED_ACCELERATOR_TEXTS) as AccPlatform[]) {
  const ids = new Set<string>()
  for (const text of RESERVED_ACCELERATOR_TEXTS[platform]) {
    const acc = parseAccelerator(text)
    if (acc) ids.add(acceleratorId(acc))
  }
  reservedIdsByPlatform[platform] = ids
}

export interface ShortcutEntry {
  id: string
  acc: Accelerator
  scope: ShortcutScope
}

/** A key's scope is live in this workspace; in Combined Studio the side that has focus decides (default: video). */
export function scopeActive(scope: ShortcutScope, studio: WorkspaceMode, focus: 'video' | 'music' = 'video'): boolean {
  if (scope === 'piano') return false // Only the focused piano component handles these, never global dispatch.
  if (scope === 'global') return true
  return studio === 'combined' ? scope === focus : scope === studio
}

export function shortcutTable(list: readonly CommandDef[] = COMMANDS): ShortcutEntry[] {
  const out: ShortcutEntry[] = []
  for (const c of list) {
    if (c.local || NOT_DISPATCHED.has(c.id)) continue
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text ? parseAccelerator(text) : null
      if (acc) out.push({ id: c.id, acc, scope: c.scope ?? 'global' })
    }
  }
  return out
}

const TABLE = shortcutTable()

/**
 * The command a key event runs, or null. `typing`: focus is in a text field, which keeps its own Edit keys (undo/redo).
 * `unlocked` must be true for everything: a locked or gated workspace dispatches nothing.
 * Scopes (SH-2): global keys work in every workspace; a workspace-scoped key works only in its workspace (`studio`, default video;
 * in Combined the `focus` side) and never while typing in a text field, so a bare key of a Piano Roll or the video trim cannot
 * collide with another workspace's or with typed text.
 */
export function commandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: WorkspaceMode; focus?: 'video' | 'music' },
  ids?: readonly string[],
  table: readonly ShortcutEntry[] = TABLE
): string | null {
  if (!ctx.unlocked) return null
  for (const e of table) {
    if (ids && !ids.includes(e.id)) continue
    if (!matchesEvent(e.acc, ev, platform)) continue
    if (e.scope !== 'global' && (ctx.typing || !scopeActive(e.scope, ctx.studio ?? 'video', ctx.focus))) continue
    if (ctx.typing && e.id.startsWith('edit.')) return null
    return e.id
  }
  return null
}

/**
 * Why this accelerator is reserved for the OS/window manager, or null when it may be bound.
 * Invalid text is also refused (same closed parse path as the registry).
 */
export function reservedAcceleratorReason(text: string, platform: AccPlatform): string | null {
  const acc = parseAccelerator(text)
  if (!acc) return 'That is not a valid key combination.'
  if (reservedIdsByPlatform[platform].has(acceleratorId(acc))) {
    return 'That key is reserved by the system and cannot be assigned.'
  }
  return null
}

/** Two scopes collide when they are equal or either is global (mirrors validateCommands / findConflicts). */
function scopesCollide(a: ShortcutScope, b: ShortcutScope): boolean {
  return a === b || a === 'global' || b === 'global'
}

/**
 * Why assigning `text` as the primary shortcut of `commandId` on an effective command list is refused, or null when OK.
 * Checks parseability, reserved/platform keys, then scope-aware collisions with every other binding on the list
 * (as if this command's primary were replaced by `text` and its `also` cleared for the trial).
 */
export function rebindProblem(
  text: string,
  platform: AccPlatform,
  list: readonly CommandDef[],
  commandId: string
): string | null {
  const reserved = reservedAcceleratorReason(text, platform)
  if (reserved) return reserved
  const nextAcc = parseAccelerator(text)!
  const nextId = acceleratorId(nextAcc)
  const target = list.find((c) => c.id === commandId)
  const targetScope: ShortcutScope = target?.scope ?? 'global'
  for (const c of list) {
    if (c.id === commandId) continue
    if (c.local && !c.scope) continue
    const scope = c.scope ?? 'global'
    if (!scopesCollide(scope, targetScope)) continue
    for (const other of [c.shortcut, ...(c.also ?? [])]) {
      if (!other) continue
      const acc = parseAccelerator(other)
      if (acc && acceleratorId(acc) === nextId) {
        return `That key conflicts with ${c.id}.`
      }
    }
  }
  return null
}

/**
 * Pop-out / detached window dispatch: same `commandForKey` path over the effective command list, limited to
 * `POPOUT_SHORTCUTS`. Callers pass the overlay-applied registry so remapped undo/redo/lock chords match the editor.
 */
export function popoutCommandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: WorkspaceMode; focus?: 'video' | 'music' },
  list: readonly CommandDef[]
): string | null {
  return commandForKey(ev, platform, ctx, POPOUT_SHORTCUTS, shortcutTable(list))
}

// --- TL-keymap-files: untrusted JSON + canonical preset tables (pure; no I/O) ---

/** Hard cap on pasted/imported shortcut JSON text (characters). */
export const KEYMAP_FILE_MAX_CHARS = 64 * 1024
/** Max length for any single string field walked in a keymap object tree. */
export const KEYMAP_FILE_MAX_STRING = 200
const KEYMAP_RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
/** Strict schema: these root keys are never part of a Mirage shortcut map (path / URL access). */
const KEYMAP_FORBIDDEN_ROOT = new Set(['path', 'file', 'href', 'url', 'filename', 'filepath'])
const KEYMAP_ALLOWED_ROOT = new Set(['version', 'activePresetId', 'overlay'])

export interface KeymapFilePreset {
  id: string
  name: string
  description: string
  overlay: KeymapOverlay
}

export interface KeymapFileConflict {
  accelerator: string
  commandIds: string[]
  scopes: ShortcutScope[]
}

export type KeymapFilePreview =
  | { ok: true; state: KeymapState; conflicts: KeymapFileConflict[] }
  | { ok: false; error: string }

/** Snapshot for atomic import apply / undo / reset (in-memory only; persistence stays in settings). */
export interface KeymapFileSession {
  current: KeymapState
  /** Prior map restored by undo; null when nothing to undo. */
  undo: KeymapState | null
}

/**
 * Canonical five mapping tables (neutral UI names). Inspired-by product families are documentation-only —
 * never shown in the UI (trademark rule). Overlays only touch ids that exist in COMMANDS.
 */
export const KEYMAP_FILE_PRESETS: readonly KeymapFilePreset[] = [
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
    id: 'page-timeline',
    name: 'Page timeline',
    description: 'Page-style cut keys: blade on B, selected blade on Mod+B, redo on Mod+Shift+Z, extract on Shift+Delete.',
    overlay: {
      'timeline.bladeTool': { shortcut: 'B' },
      'timeline.bladeSelected': { shortcut: 'Mod+B' },
      'timeline.bladeAll': { shortcut: 'Mod+Shift+K' },
      'edit.redo': { shortcut: 'Mod+Shift+Z', also: [] },
      'timeline.rippleDelete': { shortcut: 'Shift+Delete' },
      'browser.bookmarksBar': { shortcut: 'Mod+Alt+B' }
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
  }
]

const filePresetById = new Map(KEYMAP_FILE_PRESETS.map((p) => [p.id, p]))

export function keymapFilePreset(id: string): KeymapFilePreset | undefined {
  return filePresetById.get(id)
}

export function stateFromFilePreset(presetId: string): KeymapState {
  const p = keymapFilePreset(presetId) ?? keymapFilePreset('default')!
  return { version: KEYMAP_VERSION, activePresetId: p.id, overlay: { ...p.overlay } }
}

function applyKeymapOverlay(list: readonly CommandDef[], overlay: KeymapOverlay): CommandDef[] {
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

/** Scope-aware conflicts on an effective command list (mirrors the editor store finder). */
export function keymapFileConflicts(list: readonly CommandDef[]): KeymapFileConflict[] {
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
  const out: KeymapFileConflict[] = []
  for (const [, rows] of keys) {
    const ids = new Set<string>()
    const scopes = new Set<ShortcutScope>()
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i]!
        const b = rows[j]!
        if (scopesCollide(a.scope, b.scope)) {
          ids.add(a.id)
          ids.add(b.id)
          scopes.add(a.scope)
          scopes.add(b.scope)
        }
      }
    }
    if (ids.size) out.push({ accelerator: rows[0]!.text, commandIds: [...ids], scopes: [...scopes] })
  }
  return out
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function stringTooLong(v: unknown): boolean {
  return typeof v === 'string' && v.length > KEYMAP_FILE_MAX_STRING
}

function bindingSchemaProblem(binding: unknown): string | null {
  if (binding == null || typeof binding !== 'object' || Array.isArray(binding)) {
    return 'This is not a Montage Mirage shortcut map (version 1).'
  }
  for (const bk of Object.keys(binding as object)) {
    if (KEYMAP_RESERVED_KEYS.has(bk)) return 'The file contains a reserved object key and was refused.'
    if (bk !== 'shortcut' && bk !== 'also') return 'This is not a Montage Mirage shortcut map (version 1).'
    const bv = (binding as Record<string, unknown>)[bk]
    if (stringTooLong(bv)) return 'A string in the shortcut map is too long.'
    if (bk === 'shortcut' && bv !== null && typeof bv !== 'string') {
      return 'This is not a Montage Mirage shortcut map (version 1).'
    }
    if (bk === 'also') {
      if (!Array.isArray(bv)) return 'This is not a Montage Mirage shortcut map (version 1).'
      for (const item of bv) {
        if (stringTooLong(item)) return 'A string in the shortcut map is too long.'
        if (typeof item !== 'string') return 'The shortcut map must not contain nested objects in also[].'
      }
    }
  }
  return null
}

/** Refuse prototype-pollution keys, path-like root fields, oversized strings, and unknown root keys. */
function keymapFileSchemaProblem(raw: unknown): string | null {
  if (!isPlainObject(raw)) return 'This is not a Montage Mirage shortcut map (version 1).'
  for (const key of Object.keys(raw)) {
    if (KEYMAP_RESERVED_KEYS.has(key)) return 'The file contains a reserved object key and was refused.'
    if (KEYMAP_FORBIDDEN_ROOT.has(key)) return 'The file must not include path or URL fields.'
    if (!KEYMAP_ALLOWED_ROOT.has(key)) return 'This is not a Montage Mirage shortcut map (version 1).'
    const val = raw[key]
    if (stringTooLong(val)) return 'A string in the shortcut map is too long.'
    if (key === 'version' && typeof val !== 'number') {
      return 'This is not a Montage Mirage shortcut map (version 1).'
    }
    if (key === 'activePresetId' && typeof val !== 'string') {
      return 'This is not a Montage Mirage shortcut map (version 1).'
    }
    if (key === 'overlay') {
      if (!isPlainObject(val)) return 'This is not a Montage Mirage shortcut map (version 1).'
      for (const [cmdId, binding] of Object.entries(val)) {
        if (KEYMAP_RESERVED_KEYS.has(cmdId)) return 'The file contains a reserved object key and was refused.'
        if (stringTooLong(cmdId)) return 'A string in the shortcut map is too long.'
        const bad = bindingSchemaProblem(binding)
        if (bad) return bad
      }
    }
  }
  return null
}

/**
 * Parse and conflict-preview untrusted shortcut JSON without applying it.
 * Caps size; strict version/schema; no path fields; no prototype keys; no executable values.
 */
export function previewKeymapFile(text: string): KeymapFilePreview {
  if (typeof text !== 'string' || text.length === 0 || text.length > KEYMAP_FILE_MAX_CHARS) {
    return { ok: false, error: 'The file is empty or too large.' }
  }
  let raw: unknown
  try {
    raw = JSON.parse(text) as unknown
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' }
  }
  const schema = keymapFileSchemaProblem(raw)
  if (schema) return { ok: false, error: schema }
  const state = parseKeymapState(raw)
  if (!state) return { ok: false, error: 'This is not a Montage Mirage shortcut map (version 1).' }
  const conflicts = keymapFileConflicts(applyKeymapOverlay(COMMANDS, state.overlay))
  return { ok: true, state, conflicts }
}

/** Pretty JSON for clipboard / file export (bindings only; never writes disk itself). */
export function exportKeymapFile(state: KeymapState): string {
  return `${JSON.stringify(persistableKeymap(state), null, 2)}\n`
}

export function createKeymapFileSession(initial: KeymapState = emptyKeymapState()): KeymapFileSession {
  return { current: persistableKeymap(initial), undo: null }
}

/**
 * Atomically replace the session map with a conflict-free preview. Refuses when conflicts remain
 * (caller shows the preview first). Stores the previous map for one-step undo.
 */
export function applyKeymapFile(
  session: KeymapFileSession,
  preview: Extract<KeymapFilePreview, { ok: true }>
): { ok: true; session: KeymapFileSession } | { ok: false; error: string } {
  if (preview.conflicts.length) {
    const c = preview.conflicts[0]!
    return {
      ok: false,
      error: `Import refused: ${preview.conflicts.length} conflict${preview.conflicts.length === 1 ? '' : 's'} (e.g. ${c.accelerator} on ${c.commandIds.join(', ')}).`
    }
  }
  return {
    ok: true,
    session: { current: persistableKeymap(preview.state), undo: persistableKeymap(session.current) }
  }
}

/** Restore the map from before the last successful apply (or no-op). */
export function undoKeymapFile(session: KeymapFileSession): KeymapFileSession {
  if (!session.undo) return session
  return { current: persistableKeymap(session.undo), undo: null }
}

/** Reset to the Montage default preset; previous current is kept for undo. */
export function resetKeymapFile(session: KeymapFileSession): KeymapFileSession {
  return {
    current: stateFromFilePreset('default'),
    undo: persistableKeymap(session.current)
  }
}

/**
 * Accept a keymap blob from profile settings (already decrypted by storage).
 * Same schema/prototype refuses as file import; corrupt → null (caller omits → Mirage default).
 */
export function acceptSettingsKeymap(raw: unknown): KeymapState | null {
  if (raw == null) return null
  if (typeof raw === 'string') {
    const preview = previewKeymapFile(raw)
    return preview.ok ? preview.state : null
  }
  if (!isPlainObject(raw)) return null
  if (keymapFileSchemaProblem(raw)) return null
  return parseKeymapState(raw)
}
