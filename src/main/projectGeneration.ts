/**
 * Main-owned project generation (DAW-D3 cp1a). A monotonically increasing counter that changes every time main hands a
 * different project to the renderer (open, open recent) or is told the renderer started a new/closed one.
 * A MIDI take records the value at start and fails closed when it differs. Electron-free; never persisted.
 */
let generation = 0

export function projectGeneration(): number {
  return generation
}

/** Call whenever the active project changes identity. Returns the new generation. */
export function bumpProjectGeneration(): number {
  return ++generation
}
