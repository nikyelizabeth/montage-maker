/** Hardware identity only; selection is explicit and never starts recording or reconnects silently. */
export interface MidiDeviceInfo { id: string; name: string }
export interface MidiDeviceList { inputs: MidiDeviceInfo[]; outputs: MidiDeviceInfo[] }
export interface MidiSelection { inputs: string[]; outputs: string[]; [unknown: string]: unknown }
export interface MidiInputStream extends MidiDeviceInfo { selected: boolean; open: boolean; capturing: boolean; interrupted: boolean; pending: boolean; accepted: number; unsupported: number; refused: number }
export interface MidiInputState { streams: MidiInputStream[] }
export interface MidiOutputStream extends MidiDeviceInfo { handle: number; selected: boolean; open: boolean; failed: boolean; delivered: number; refused: number; panicGeneration: number; maxLatenessNs: number }
export interface MidiOutputState { streams: MidiOutputStream[]; generation: number }
export function parseMidiOutputState(raw: unknown): MidiOutputState | null {
  if (!raw || typeof raw !== 'object') return null
  const state = raw as MidiOutputState
  if (!Array.isArray(state.streams) || state.streams.length > 4096 || !Number.isSafeInteger(state.generation) || state.generation < 1) return null
  const ids = new Set<string>(), handles = new Set<number>()
  for (const s of state.streams) {
    if (!s || !validMidiDeviceId(s.id) || !text(s.name, MIDI_DEVICE_CAPS.nameLength) || ids.has(s.id) || handles.has(s.handle) || !Number.isInteger(s.handle) || s.handle < 1 || s.handle >= 4096) return null
    ids.add(s.id); handles.add(s.handle)
    for (const k of ['selected', 'open', 'failed'] as const) if (typeof s[k] !== 'boolean') return null
    for (const k of ['delivered', 'refused', 'panicGeneration', 'maxLatenessNs'] as const) if (!Number.isSafeInteger(s[k]) || s[k] < 0) return null
  }
  return state
}
export const MIDI_DEVICE_CAPS = { listed: 4096, idLength: 1024, nameLength: 256 } as const
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && !/[\x00-\x1f\x7f]/.test(v)
export const validMidiDeviceId = (v: unknown): v is string => text(v, MIDI_DEVICE_CAPS.idLength)
export function validMidiInputIds(v: unknown): v is string[] {
  if (!Array.isArray(v) || v.length > MIDI_DEVICE_CAPS.listed || new Set(v).size !== v.length) return false
  for (const id of v) if (!validMidiDeviceId(id)) return false
  return true
}
export function parseMidiInputState(raw: unknown): MidiInputState | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as MidiInputState).streams)) return null
  const streams = (raw as MidiInputState).streams
  if (streams.length > MIDI_DEVICE_CAPS.listed) return null
  const ids = new Set<string>()
  for (const stream of streams) {
    if (!stream || !validMidiDeviceId(stream.id) || !text(stream.name, MIDI_DEVICE_CAPS.nameLength) || ids.has(stream.id)) return null
    ids.add(stream.id)
    for (const flag of ['selected', 'open', 'capturing', 'interrupted', 'pending'] as const) if (typeof stream[flag] !== 'boolean') return null
    for (const counter of ['accepted', 'unsupported', 'refused'] as const) if (!Number.isSafeInteger(stream[counter]) || stream[counter] < 0) return null
  }
  return raw as MidiInputState
}
export function validateMidiDevices(raw: unknown): MidiDeviceList | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  for (const direction of ['inputs', 'outputs']) {
    const devices = value[direction]
    if (!Array.isArray(devices) || devices.length > MIDI_DEVICE_CAPS.listed) return null
    const ids = new Set<string>()
    for (const rawDevice of devices) {
      if (!rawDevice || typeof rawDevice !== 'object') return null
      const device = rawDevice as Record<string, unknown>
      if (!text(device.id, MIDI_DEVICE_CAPS.idLength) || !text(device.name, MIDI_DEVICE_CAPS.nameLength) || ids.has(device.id)) return null
      ids.add(device.id)
    }
  }
  return raw as MidiDeviceList
}
/** No fallback to another device, no removal of missing selections, and no automatic recording. */
export function resolveMidiSelection(raw: unknown, devices: MidiDeviceList): { selection: MidiSelection; missingInputs: string[]; missingOutputs: string[] } | null {
  if (!raw || typeof raw !== 'object' || !validateMidiDevices(devices)) return null
  const value = raw as Record<string, unknown>
  for (const direction of ['inputs', 'outputs']) {
    const ids = value[direction]
    if (!Array.isArray(ids) || ids.length > MIDI_DEVICE_CAPS.listed || new Set(ids).size !== ids.length) return null
    for (const id of ids) if (!text(id, MIDI_DEVICE_CAPS.idLength)) return null
  }
  const selection = { ...value, inputs: [...value.inputs as string[]], outputs: [...value.outputs as string[]] }
  return { selection, missingInputs: selection.inputs.filter(id => !devices.inputs.some(d => d.id === id)), missingOutputs: selection.outputs.filter(id => !devices.outputs.some(d => d.id === id)) }
}
