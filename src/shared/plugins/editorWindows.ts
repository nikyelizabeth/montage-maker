/**
 * DAW-E5 plugin editor windows: the pure part (docs/spec/2026-11-05-plugin-host-design.md section 15).
 *
 * An editor is a native window owned by the plugin host; main only keeps its identity, state and placement here. The
 * renderer never sees a window or plugin handle. "Docked" means parked (native window hidden, listed in the dock);
 * "detached" means the native window is shown. Placement is kept per profile in `plugineditors.json`, grouped by the
 * project record id (no names, no paths), never written for protected projects, decoy or locked sessions (caller).
 */
import { isMusicId } from '../music/check'
import { clampBounds, type Area, type Rect } from '../workspace'

/** The window kind, reserved in `FUTURE_KINDS` (workspace.ts). `windows.json` never carries it. */
export const EDITOR_KIND = 'pluginEditor' as const

export const EDITOR_CAPS = { perProject: 64, projects: 32, titleChars: 120 } as const

/** Starting size for an editor whose plugin has not reported one yet. */
export const EDITOR_DEFAULT_SIZE = { width: 640, height: 420 } as const

export type EditorChain = { kind: 'master' } | { kind: 'track'; trackId: string }
export type EditorKey = string
export type EditorState = 'detached' | 'parked'

export interface SavedEditor {
  key: EditorKey
  state: EditorState
  bounds: Rect
  displayId: number | null
}

export type EditorLayout = Map<string, SavedEditor[]>

/** `pluginEditor:master:<slotId>` or `pluginEditor:t.<trackId>:<slotId>`; null when an id is not a valid music id. */
export function editorKey(chain: EditorChain, slotId: string): EditorKey | null {
  if (!isMusicId(slotId)) return null
  if (chain.kind === 'master') return `${EDITOR_KIND}:master:${slotId}`
  return isMusicId(chain.trackId) ? `${EDITOR_KIND}:t.${chain.trackId}:${slotId}` : null
}

export function parseEditorKey(key: unknown): { chain: EditorChain; slotId: string } | null {
  if (typeof key !== 'string' || key.length > 300) return null
  const parts = key.split(':')
  if (parts.length !== 3 || parts[0] !== EDITOR_KIND) return null
  const [, c, slotId] = parts as [string, string, string]
  if (!isMusicId(slotId)) return null
  if (c === 'master') return { chain: { kind: 'master' }, slotId }
  if (c.startsWith('t.') && isMusicId(c.slice(2))) return { chain: { kind: 'track', trackId: c.slice(2) }, slotId }
  return null
}

/** Project record ids as the keyring/recents use them; anything else is not stored. */
export const isProjectRef = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v)

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e6

/** A rect from storage or from the (untrusted) host: finite, bounded, rounded; null otherwise. */
export function readRect(v: unknown): Rect | null {
  const b = (v ?? {}) as Record<string, unknown>
  if (!finite(b['x']) || !finite(b['y']) || !finite(b['width']) || !finite(b['height'])) return null
  if (b['width'] <= 0 || b['height'] <= 0) return null
  return { x: Math.round(b['x']), y: Math.round(b['y']), width: Math.round(b['width']), height: Math.round(b['height']) }
}

function readEditor(v: unknown): SavedEditor | null {
  const o = (v ?? {}) as Record<string, unknown>
  if (!parseEditorKey(o['key'])) return null
  if (o['state'] !== 'detached' && o['state'] !== 'parked') return null
  const bounds = readRect(o['bounds'])
  if (!bounds) return null
  return { key: o['key'] as string, state: o['state'], bounds, displayId: finite(o['displayId']) ? Math.round(o['displayId']) : null }
}

/** Reads `plugineditors.json`. Never throws; unknown versions, fields, keys and bad entries are dropped. */
export function parseEditorLayout(text: string | null): EditorLayout {
  const out: EditorLayout = new Map()
  if (!text) return out
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return out
  }
  const r = (raw ?? {}) as Record<string, unknown>
  if (r['version'] !== 1) return out
  const projects = r['projects']
  if (!projects || typeof projects !== 'object' || Array.isArray(projects)) return out
  for (const [id, list] of Object.entries(projects as Record<string, unknown>)) {
    if (out.size >= EDITOR_CAPS.projects) break
    if (!isProjectRef(id) || !Array.isArray(list)) continue
    const eds: SavedEditor[] = []
    for (const e of list) {
      if (eds.length >= EDITOR_CAPS.perProject) break
      const ed = readEditor(e)
      if (ed && !eds.some((x) => x.key === ed.key)) eds.push(ed)
    }
    if (eds.length) out.set(id, eds)
  }
  return out
}

export function serializeEditorLayout(layout: EditorLayout): string {
  const projects: Record<string, SavedEditor[]> = {}
  for (const [id, eds] of layout) projects[id] = eds.map((e) => ({ key: e.key, state: e.state, bounds: e.bounds, displayId: e.displayId }))
  return JSON.stringify({ version: 1, projects }, null, 2)
}

/** The layout with one project's editors replaced (most recent last; oldest projects dropped over the cap). */
export function withProjectEditors(layout: EditorLayout, projectId: string, editors: readonly SavedEditor[]): EditorLayout {
  if (!isProjectRef(projectId)) return new Map(layout)
  const next: EditorLayout = new Map(layout)
  next.delete(projectId)
  if (editors.length) next.set(projectId, editors.slice(0, EDITOR_CAPS.perProject).map((e) => ({ ...e, bounds: { ...e.bounds } })))
  while (next.size > EDITOR_CAPS.projects) next.delete(next.keys().next().value as string)
  return next
}

/**
 * The saved editors of one project that may come back: the slot must exist in the open project and be able to host
 * (`hostable`, e.g. not missing/corrupt/newer). Bounds are fitted to the displays there are now, preferring the saved one.
 */
export function restorableEditors(saved: readonly SavedEditor[], hostable: (chain: EditorChain, slotId: string) => boolean, areas: readonly Area[]): SavedEditor[] {
  const out: SavedEditor[] = []
  for (const e of saved) {
    const k = parseEditorKey(e.key)
    if (!k || !hostable(k.chain, k.slotId)) continue
    out.push({ ...e, bounds: clampBounds(e.bounds, areas, e.displayId) })
  }
  return out
}

// eslint-disable-next-line no-control-regex
const UNSAFE_TITLE = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g

/**
 * The native window title. Names appear only when the project is known to be unprotected and the session is neither a
 * decoy nor locked; otherwise the generic title. Control/bidi characters removed, length capped.
 */
export function editorTitle(o: { pluginName: string; trackName: string | null; protectedProject: boolean | null; decoy: boolean; locked: boolean }): string {
  const generic = 'Plugin editor'
  if (o.protectedProject !== false || o.decoy || o.locked) return generic
  const clean = (s: string): string => s.replace(UNSAFE_TITLE, '').replace(/\s+/g, ' ').trim()
  const plugin = clean(o.pluginName)
  if (!plugin) return generic
  const track = o.trackName ? clean(o.trackName) : ''
  const t = track ? `${plugin} - ${track}` : plugin
  return t.length > EDITOR_CAPS.titleChars ? `${t.slice(0, EDITOR_CAPS.titleChars - 1)}…` : t
}

/** The editors of the open project, in memory. One entry per key, capped; never touches the disk. */
export class EditorWindows {
  private readonly map = new Map<EditorKey, SavedEditor>()

  get size(): number {
    return this.map.size
  }

  get(key: EditorKey): SavedEditor | undefined {
    const e = this.map.get(key)
    return e && { ...e, bounds: { ...e.bounds } }
  }

  /** Shows (detaches) an editor. Idempotent per key: an open one is shown again at its own bounds. False when refused. */
  open(key: EditorKey, bounds: Rect, displayId: number | null, areas: readonly Area[]): SavedEditor | null {
    if (!parseEditorKey(key)) return null
    const had = this.map.get(key)
    if (!had && this.map.size >= EDITOR_CAPS.perProject) return null
    const base = had ?? { key, state: 'detached' as const, bounds, displayId }
    const e: SavedEditor = { ...base, state: 'detached', bounds: clampBounds(base.bounds, areas, base.displayId) }
    this.map.set(key, e)
    return { ...e }
  }

  /** Docks (parks) an open editor: the window is hidden, the plugin keeps running. */
  park(key: EditorKey): boolean {
    const e = this.map.get(key)
    if (!e) return false
    e.state = 'parked'
    return true
  }

  /** Removes the editor (window closed). The plugin is not unloaded. */
  close(key: EditorKey): boolean {
    return this.map.delete(key)
  }

  /** A rect reported by the host (untrusted): checked, then fitted to the displays. False when ignored. */
  hostMoved(key: EditorKey, rect: unknown, displayId: unknown, areas: readonly Area[]): boolean {
    const e = this.map.get(key)
    const r = readRect(rect)
    if (!e || !r) return false
    e.displayId = finite(displayId) ? Math.round(displayId) : e.displayId
    e.bounds = clampBounds(r, areas, e.displayId)
    return true
  }

  /** Display added/removed/changed: every entry (parked ones too) is fitted again. Returns the keys that moved. */
  refit(areas: readonly Area[]): EditorKey[] {
    const moved: EditorKey[] = []
    for (const e of this.map.values()) {
      const b = clampBounds(e.bounds, areas, e.displayId)
      if (b.x !== e.bounds.x || b.y !== e.bounds.y || b.width !== e.bounds.width || b.height !== e.bounds.height) {
        e.bounds = b
        moved.push(e.key)
      }
    }
    return moved
  }

  /** Drops entries whose slot no longer exists (slot removed). Returns the dropped keys. */
  dropMissing(exists: (chain: EditorChain, slotId: string) => boolean): EditorKey[] {
    const dropped: EditorKey[] = []
    for (const key of [...this.map.keys()]) {
      const k = parseEditorKey(key)
      if (!k || !exists(k.chain, k.slotId)) {
        this.map.delete(key)
        dropped.push(key)
      }
    }
    return dropped
  }

  /** Copies, for saving. */
  snapshot(): SavedEditor[] {
    return [...this.map.values()].map((e) => ({ ...e, bounds: { ...e.bounds } }))
  }

  /** Lock, logout, project close: forget everything (nothing is written from here). Returns the keys that were open. */
  clear(): EditorKey[] {
    const keys = [...this.map.keys()]
    this.map.clear()
    return keys
  }
}
