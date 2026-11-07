/** Protocol6 short MIDI messages; sample is the service's monotonic MIDI output clock. */
export const MIDI_WIRE_KINDS = ['noteOff', 'noteOn', 'cc', 'pitchBend', 'channelPressure', 'polyPressure', 'program', 'allNotesOff'] as const
export type MidiWireKind = typeof MIDI_WIRE_KINDS[number]
export interface MidiWireEvent { sample: number; track: number; eventId: number; kind: MidiWireKind; channel: number; number: number; value: number }
export const MAX_MIDI_BATCH = 128
const integer = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max
/** Refuse unsupported/SysEx/UMP wire types rather than dropping or guessing them. */
export function validMidiBatch(raw: unknown, max = MAX_MIDI_BATCH, min = 1): raw is MidiWireEvent[] {
  if (!Array.isArray(raw) || raw.length < min || raw.length > max) return false
  let previous = -1
  for (const value of raw) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    const e = value as Record<string, unknown>
    const fields = ['sample', 'track', 'eventId', 'kind', 'channel', 'number', 'value']
    if (Object.keys(e).length !== fields.length || Object.keys(e).some(k => !fields.includes(k))) return false
    if (!integer(e.sample, 0, 2 ** 40) || e.sample < previous || !integer(e.track, 1, 0xffffffff) || !integer(e.eventId, 0, 0xffffffff) || !integer(e.channel, 0, 15) || !integer(e.number, 0, 127)) return false
    if (!MIDI_WIRE_KINDS.includes(e.kind as MidiWireKind) || !integer(e.value, 0, e.kind === 'pitchBend' ? 16383 : 127)) return false
    previous = e.sample
  }
  return true
}
