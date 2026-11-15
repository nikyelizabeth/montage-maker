/**
 * Command handler bindings (H2a). The static descriptors live in shared/commands.ts; a mounted owner (App, later a pop-out)
 * registers a handler per id here. Last registration wins; the returned function removes it only if it is still the current one.
 * The registry never edits the project itself: handlers call the existing paths (ops, IPC), which main re-checks.
 */
import { commandById } from '../../../shared/commands'

export interface CommandBinding {
  run: () => void | Promise<void>
  /** Overrides the static label (e.g. "Leave focus"). */
  label?: () => string
  checked?: () => boolean | undefined
}

const bindings = new Map<string, CommandBinding>()

export function registerCommand(id: string, binding: CommandBinding): () => void {
  if (!commandById(id)) throw new Error(`Unknown command id: ${id}`)
  bindings.set(id, binding)
  return () => {
    if (bindings.get(id) === binding) bindings.delete(id)
  }
}

export function registerCommands(map: Record<string, CommandBinding>): () => void {
  const offs = Object.entries(map).map(([id, b]) => registerCommand(id, b))
  return () => offs.forEach((off) => off())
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
  bindings.clear()
}
