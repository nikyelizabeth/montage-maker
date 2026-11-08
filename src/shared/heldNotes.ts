/** Held hardware-MIDI pitches from an `audio:midi:inputState` reply (streams[].heldNotes). Tolerant: bad input yields []. */
export function heldPitchesFromInputState(reply: unknown): number[] {
  const streams = (reply as { streams?: unknown } | null | undefined)?.streams
  if (!Array.isArray(streams)) return []
  const out = new Set<number>()
  for (const s of streams) {
    const held = (s as { heldNotes?: unknown } | null)?.heldNotes
    if (!Array.isArray(held)) continue
    for (const p of held) if (Number.isInteger(p) && p >= 0 && p <= 127) out.add(p as number)
  }
  return [...out].sort((a, b) => a - b)
}

export function samePitches(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}
