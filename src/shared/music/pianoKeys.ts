/** Piano-roll key column helpers (pure). Pitch 60 = C4. */
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = new Set([1, 3, 6, 8, 10])

export const isBlackPitch = (pitch: number): boolean => BLACK.has(((pitch % 12) + 12) % 12)

/** Scientific note name, e.g. 60 -> "C4", 70 -> "A#4". */
export function noteName(pitch: number): string {
  const p = Math.round(pitch)
  return `${NAMES[((p % 12) + 12) % 12]}${Math.floor(p / 12) - 1}`
}

/** Text shown on a key: every white key is named; black keys carry no label (name stays in the tooltip). */
export const keyLabel = (pitch: number): string => (isBlackPitch(pitch) ? '' : noteName(pitch))

export type AuditionEvent = { kind: 'noteOn' | 'noteOff'; pitch: number; velocity: number }
export type AuditionSink = (event: AuditionEvent) => void

/** Press/release of a key as note events for the supplied sink. Invalid pitches are ignored. */
export function auditionKey(sink: AuditionSink | null, pitch: number, down: boolean, velocity = 96): AuditionEvent | null {
  if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) return null
  const event: AuditionEvent = { kind: down ? 'noteOn' : 'noteOff', pitch, velocity: down ? velocity : 0 }
  sink?.(event)
  return event
}

/** A pitch is dimmed when scale lock is on and its pitch class is outside the scale. */
export function outOfScale(pitch: number, root: number, intervals: readonly number[]): boolean {
  const rel = (((pitch - root) % 12) + 12) % 12
  return !intervals.includes(rel)
}
