/** Data-only controller editing/projection. Native device support is a separate gate. */
import { MIDI_DATA_CAPS, validateMidiData, type MidiClip, type MidiControl } from './midi'
import type { MusicCommand } from './model'

export type ControlEdit =
  | { type: 'add'; event: MidiControl }
  | { type: 'change'; id: string; values: Pick<MidiControl, 'tick' | 'channel'> & Partial<Pick<MidiControl, 'number' | 'value' | 'data'>> }
  | { type: 'delete'; ids: readonly string[] }
export function editMidiControls(clip: MidiClip, edit: ControlEdit): MusicCommand {
  let events: MidiControl[], label: string
  if (edit.type === 'add') { events = [...clip.events, { ...edit.event, ...(edit.event.data ? { data: [...edit.event.data] } : {}) }]; label = 'Add MIDI controller event' }
  else if (edit.type === 'change') {
    if (!clip.events.some(e => e.id === edit.id)) throw new Error('MIDI controller event changed')
    const v = edit.values, values = { tick: v.tick, channel: v.channel, ...(v.number !== undefined ? {number:v.number} : {}), ...(v.value !== undefined ? {value:v.value} : {}), ...(v.data !== undefined ? {data:[...v.data]} : {}) }
    events = clip.events.map(e => e.id === edit.id ? { ...e, ...values } : e)
    label = 'Change MIDI controller event'
  } else {
    const ids = new Set(edit.ids), existing = new Set(clip.events.map(e => e.id))
    if (!ids.size || ids.size !== edit.ids.length || [...ids].some(id => !existing.has(id))) throw new Error('MIDI controller selection changed')
    events = clip.events.filter(e => !ids.has(e.id)); label = 'Delete MIDI controller events'
  }
  const next = { ...clip, events }
  validateMidiData({ formatVersion: 1, clips: [next] })
  return { op: 'batch', label, commands: [{ op: 'midi', command: { op: 'putClip', clip: next } }] }
}
/** Sorted VIEW only. Equal ticks keep original source order, including SysEx/program changes. */
export function orderedMidiControls(clip: MidiClip): MidiControl[] { return [...clip.events].sort((a, b) => a.tick - b.tick) }
export interface ControllerLane { type: Exclude<MidiControl['type'], 'sysex'>; channel: number; number?: number }
export function controllerValueMax(type: ControllerLane['type']): number { return type === 'pitchBend' ? 16383 : 127 }
export function controllerLaneEvents(clip: MidiClip, lane: ControllerLane, startTick: number, endTick: number): MidiControl[] {
  return clip.events.filter(e => e.type === lane.type && e.channel === lane.channel && (lane.type !== 'cc' && lane.type !== 'polyPressure' || e.number === lane.number) && e.tick >= startTick && e.tick < endTick).sort((a,b) => a.tick - b.tick)
}
/** SysEx7 payload only: no F0/F7/status framing, no hex coercion or silent truncation. */
export function parseSysExPayload(text: string): number[] {
  if (text.length > MIDI_DATA_CAPS.sysexBytes * 3) throw new Error('SysEx payload exceeds 4096-byte editor budget')
  const tokens = text.trim() ? text.trim().split(/\s+/) : []
  if (tokens.length > MIDI_DATA_CAPS.sysexBytes || tokens.some(t => !/^[0-7][0-9a-f]$/i.test(t))) throw new Error('Enter SysEx payload bytes as two hex digits 00–7F, without F0/F7 framing')
  return tokens.map(t => Number.parseInt(t, 16))
}
