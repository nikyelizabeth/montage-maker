/**
 * Command handler bindings (H2a). The static descriptors live in shared/commands.ts; a mounted owner (App, later a pop-out)
 * registers a handler per id here. Last registration wins; the returned function removes it only if it is still the current one.
 * The registry never edits the project itself: handlers call the existing paths (ops, IPC), which main re-checks.
 *
 * Shortcut chords are not stored here: they come from the command registry + keymap overlay (`effectiveCommands` /
 * `popoutCommandForKey` in shared/shortcuts). A pop-out that registers handlers for `POPOUT_SHORTCUTS` must dispatch
 * through that same effective table so remapped undo/redo/lock keys match the editor.
 *
 * Binding changes bump a version so menus that omit unbound rows (resolveMenu) can re-resolve after a late mount
 * (e.g. MediaPlayer registering player.* after the Player page opens — REACH-22).
 */
import { commandById } from '../../../shared/commands'

export interface CommandBinding {
  run: () => void | Promise<void>
  /** Overrides the static label (e.g. "Leave focus"). */
  label?: () => string
  checked?: () => boolean | undefined
}

const bindings = new Map<string, CommandBinding>()
const listeners = new Set<() => void>()
let version = 0
/** Nested registerCommands batches into one notify. */
let batchDepth = 0
let batchDirty = false

function notify(): void {
  if (batchDepth > 0) {
    batchDirty = true
    return
  }
  version += 1
  for (const l of listeners) l()
}

function beginBatch(): void {
  batchDepth += 1
}

function endBatch(): void {
  batchDepth = Math.max(0, batchDepth - 1)
  if (batchDepth === 0 && batchDirty) {
    batchDirty = false
    version += 1
    for (const l of listeners) l()
  }
}

/** Subscribe to binding map changes (register / unregister / clear). For useSyncExternalStore. */
export function subscribeBindings(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange)
  return () => {
    listeners.delete(onStoreChange)
  }
}

/** Snapshot for useSyncExternalStore; changes whenever any binding is added or removed. */
export function getBindingsVersion(): number {
  return version
}

export function registerCommand(id: string, binding: CommandBinding): () => void {
  if (!commandById(id)) throw new Error(`Unknown command id: ${id}`)
  bindings.set(id, binding)
  notify()
  return () => {
    if (bindings.get(id) === binding) {
      bindings.delete(id)
      notify()
    }
  }
}

export function registerCommands(map: Record<string, CommandBinding>): () => void {
  beginBatch()
  const offs = Object.entries(map).map(([id, b]) => registerCommand(id, b))
  endBatch()
  return () => {
    beginBatch()
    offs.forEach((off) => off())
    endBatch()
  }
}

export function getBinding(id: string): CommandBinding | undefined {
  return bindings.get(id)
}

export function hasBinding(id: string): boolean {
  return bindings.has(id)
}

/** Ctrl K reason when a visible command has no mounted handler (E8b R1 option A). */
export function unboundCommandWhy(id: string): string {
  if (id === 'music.bandSetup') return 'Open an audio input and the Mixer first'
  if (id === 'music.recordSource') return 'Set up a recording strip in the Mixer first'
  if (id === 'music.lowLatencyRecord') return 'Set up a recording strip in the Mixer first; cannot change during a take'
  return id === 'music.controllerMapping' ? 'Open the Mixer first' : 'Not available right now'
}

/** Run a command by id. Returns false when the id is unknown or has no handler bound. */
export async function runCommand(id: string): Promise<boolean> {
  const b = bindings.get(id)
  if (!b) return false
  await b.run()
  return true
}

/** Test/lock helper: forget every binding. */
export function clearCommands(): void {
  if (bindings.size === 0) return
  bindings.clear()
  notify()
}
