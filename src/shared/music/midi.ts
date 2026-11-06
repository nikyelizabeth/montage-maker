/** DAW-D0: persisted MIDI only. No devices, scheduler, instrument or UI is enabled here. */
import { isInt, isMusicId, isObj } from './check'
import { MAX_TICKS } from './timebase'
import { MIDI_CAPS, type MidiEvent } from './midiVisual'

export const MIDI_FORMAT_VERSION = 1
/** Resource guards, not advertised device/track limits. */
export const MIDI_DATA_CAPS = { clips: 20_000, notes: 50_000, events: 100_000, sysexBytes: 4096, totalSysexBytes: 1_048_576 } as const
export interface MidiNote {
  id: string; tick: number; duration: number; channel: number; pitch: number; velocity: number; releaseVelocity?: number
  [unknown: string]: unknown
}
export interface MidiControl {
  id: string; tick: number; channel: number
  type: 'cc' | 'pitchBend' | 'channelPressure' | 'polyPressure' | 'program' | 'sysex'
  number?: number; value?: number; data?: number[]
  [unknown: string]: unknown
}
export interface MidiClip {
  id: string; trackId: string; startTick: number; lengthTicks: number; notes: MidiNote[]; events: MidiControl[]
  [unknown: string]: unknown
}
export interface MidiData { formatVersion: number; clips: MidiClip[]; [unknown: string]: unknown }
export const emptyMidiData = (): MidiData => ({ formatVersion: MIDI_FORMAT_VERSION, clips: [] })
const whole = (v: unknown, max: number): v is number => isInt(v) && v >= 0 && v <= max
const tick = (v: unknown): v is number => whole(v, MAX_TICKS)
function requireMidi(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message) }

/** Validate without normalizing or dropping any unknown field. Future versions are refused intact. */
export function validateMidiData(raw: unknown, trackIds?: ReadonlySet<string>): MidiData {
  requireMidi(isObj(raw), 'MIDI data must be an object')
  requireMidi(raw.formatVersion === MIDI_FORMAT_VERSION, `MIDI format ${String(raw.formatVersion)} is unsupported; format ${MIDI_FORMAT_VERSION} is required. Data is kept unchanged.`)
  requireMidi(Array.isArray(raw.clips) && raw.clips.length <= MIDI_DATA_CAPS.clips, 'MIDI clips missing or over resource cap')
  const ids = new Set<string>()
  let notes = 0, events = 0, sysexBytes = 0
  for (const c of raw.clips) {
    requireMidi(isObj(c) && isMusicId(c.id) && !ids.has(c.id), 'Invalid or duplicate MIDI clip id')
    ids.add(c.id)
    requireMidi(isMusicId(c.trackId) && (!trackIds || trackIds.has(c.trackId)), 'MIDI clip must reference an existing MIDI/instrument/drum track')
    requireMidi(tick(c.startTick) && tick(c.lengthTicks) && c.lengthTicks > 0 && c.startTick + c.lengthTicks <= MAX_TICKS, 'MIDI clip tick range invalid')
    requireMidi(Array.isArray(c.notes) && Array.isArray(c.events), 'MIDI notes/events must be lists')
    notes += c.notes.length; events += c.events.length
    requireMidi(notes <= MIDI_DATA_CAPS.notes && events <= MIDI_DATA_CAPS.events, 'MIDI event resource cap exceeded')
    const local = new Set<string>()
    for (const n of c.notes) {
      requireMidi(isObj(n) && isMusicId(n.id) && !local.has(n.id), 'Invalid or duplicate MIDI note/event id')
      local.add(n.id)
      requireMidi(tick(n.tick) && tick(n.duration) && n.duration > 0 && n.tick + n.duration <= c.lengthTicks, 'MIDI note tick range invalid')
      requireMidi(whole(n.channel, 15) && whole(n.pitch, 127) && whole(n.velocity, 127) && n.velocity > 0 && (n.releaseVelocity === undefined || whole(n.releaseVelocity, 127)), 'MIDI note channel/pitch/velocity invalid')
    }
    for (const e of c.events) {
      requireMidi(isObj(e) && isMusicId(e.id) && !local.has(e.id), 'Invalid or duplicate MIDI note/event id')
      local.add(e.id)
      requireMidi(tick(e.tick) && e.tick <= c.lengthTicks && whole(e.channel, 15), 'MIDI control tick/channel invalid')
      switch (e.type) {
        case 'cc': case 'polyPressure': requireMidi(whole(e.number, 127) && whole(e.value, 127), 'MIDI controller invalid'); break
        case 'pitchBend': requireMidi(whole(e.value, 16383), 'MIDI pitch bend invalid'); break
        case 'channelPressure': case 'program': requireMidi(whole(e.value, 127), 'MIDI controller value invalid'); break
        case 'sysex':
          requireMidi(Array.isArray(e.data) && e.data.length <= MIDI_DATA_CAPS.sysexBytes, 'MIDI SysEx exceeds resource cap')
          sysexBytes += e.data.length
          requireMidi(sysexBytes <= MIDI_DATA_CAPS.totalSysexBytes, 'MIDI SysEx bytes exceed total cap')
          for (const value of e.data) requireMidi(whole(value, 127), 'MIDI SysEx byte invalid')
          break
        default: throw new Error('Unsupported MIDI control type; data is kept unchanged')
      }
    }
  }
  return raw as unknown as MidiData
}

export type MidiCommand = { op: 'putClip'; clip: MidiClip } | { op: 'removeClip'; id: string }
/** Pure snapshot command. The caller uses the existing music operation/undo boundary. */
export function applyMidiCommand(raw: MidiData | undefined, command: MidiCommand): MidiData {
  requireMidi(isObj(command) && (command.op === 'putClip' || command.op === 'removeClip'), 'Unknown MIDI command')
  const data = raw === undefined ? emptyMidiData() : validateMidiData(raw)
  let clips: MidiClip[]
  if (command.op === 'putClip') {
    const existing = data.clips.find((c) => c.id === command.clip.id)
    const replacement = { ...existing, ...command.clip }
    clips = existing ? data.clips.map((c) => c.id === replacement.id ? replacement : c) : [...data.clips, replacement]
  } else {
    requireMidi(isMusicId(command.id) && data.clips.some((c) => c.id === command.id), 'MIDI clip does not exist')
    clips = data.clips.filter((c) => c.id !== command.id)
  }
  return validateMidiData({ ...data, clips })
}

export interface IdentifiedMidiVisualEvent extends MidiEvent { id: string }
/** ARCH-2 projection, never another persisted event list. Off precedes on at shared ticks. */
export function midiVisualProjection(raw: MidiData): IdentifiedMidiVisualEvent[] {
  const data = validateMidiData(raw)
  const out: IdentifiedMidiVisualEvent[] = []
  for (const clip of data.clips) {
    for (const note of clip.notes) {
      out.push({ id: `${clip.id}:${note.id}:on`, tick: clip.startTick + note.tick, type: 'noteOn', channel: note.channel, number: note.pitch, value: note.velocity })
      out.push({ id: `${clip.id}:${note.id}:off`, tick: clip.startTick + note.tick + note.duration, type: 'noteOff', channel: note.channel, number: note.pitch, value: note.releaseVelocity ?? 0 })
    }
    for (const e of clip.events) if (e.type === 'cc') out.push({ id: `${clip.id}:${e.id}`, tick: clip.startTick + e.tick, type: 'cc', channel: e.channel, number: e.number!, value: e.value! })
    requireMidi(out.length <= MIDI_CAPS.events, 'MIDI visual projection exceeds ARCH-2 event cap')
  }
  const rank = { noteOff: 0, cc: 1, noteOn: 2 }
  return out.sort((a, b) => a.tick - b.tick || rank[a.type] - rank[b.type] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
