/** Whether anything is playing (preview, Split / Trim player), so background preparation can wait. */
const playing = new Set<object>()

export function reportPlaying(source: object, on: boolean): void {
  const before = playing.size > 0
  if (on) playing.add(source)
  else playing.delete(source)
  const after = playing.size > 0
  if (before !== after) void window.api.library.setPlaying(after).catch(() => {})
}

/** True while any preview / Split-Trim / player source reported playing (UQ-8 DND). */
export function isAnythingPlaying(): boolean {
  return playing.size > 0
}
