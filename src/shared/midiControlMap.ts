/**
 * DAW-E8 pure MIDI control mapping: learn, duplicate/conflict refusal, unbind, validation and value interpretation.
 * No I/O. The mapping table is controller setup per profile (not project content); storage and dispatch are separate.
 * Supported inputs: channel CC (0xB0) and note-on with velocity > 0 (0x90). SysEx, pitch bend, aftertouch, program
 * change, note-off and MPE per-note expression are never mapped.
 */

export type MidiControlSource = { kind: 'cc' | 'note'; channel: number; number: number }
export type MidiTransportAction = 'play' | 'stop' | 'record' | 'loop'
export type MidiControlTarget =
  | { kind: 'trackVolume' | 'trackPan'; trackId: string }
  | { kind: 'transport'; action: MidiTransportAction }
export interface MidiControlBinding { id: string; source: MidiControlSource; target: MidiControlTarget }
export interface MidiControlMap { bindings: MidiControlBinding[] }
export interface MidiControlMessage { source: MidiControlSource; value: number }

export const MIDI_CONTROL_CAPS = { bindings: 256, idLength: 64, trackIdLength: 256 } as const
export const MIDI_TRANSPORT_ACTIONS: readonly MidiTransportAction[] = ['play', 'stop', 'record', 'loop']
const TRANSPORT_ACTIONS = new Set<string>(MIDI_TRANSPORT_ACTIONS)
const CONTROL_CHARS = /[\x00-\x1f\x7f]/

export type MidiBindResult =
  | { status: 'bound'; map: MidiControlMap; binding: MidiControlBinding }
  | { status: 'refused'; reason: string }
export type MidiLearnResult = MidiBindResult | { status: 'ignored' }

/** Action a mapped message produces; the caller routes it through the same code path as the on-screen control. */
export type MidiControlAction =
  | { kind: 'setTrack'; trackId: string; parameter: 'volume' | 'pan'; value: number }
  | { kind: 'transport'; action: MidiTransportAction }

/** Only channel CC and note-on with velocity > 0 are mappable. Channel 0-15, data bytes 0-127; anything else is ignored. */
export function parseMidiControlMessage(bytes: readonly number[]): MidiControlMessage | null {
  if (bytes.length !== 3 || !bytes.every(b => Number.isInteger(b) && b >= 0 && b <= 255)) return null
  const [status, data1, data2] = bytes
  if (status < 0x80 || data1 > 127 || data2 > 127) return null
  const channel = status & 0x0f
  const type = status & 0xf0
  if (type === 0xb0) return { source: { kind: 'cc', channel, number: data1 }, value: data2 }
  if (type === 0x90 && data2 > 0) return { source: { kind: 'note', channel, number: data1 }, value: data2 }
  return null
}

export function isValidMidiControlSource(v: unknown): v is MidiControlSource {
  if (!v || typeof v !== 'object') return false
  const s = v as MidiControlSource
  return (s.kind === 'cc' || s.kind === 'note') && Number.isInteger(s.channel) && s.channel >= 0 && s.channel <= 15 && Number.isInteger(s.number) && s.number >= 0 && s.number <= 127
}

export function isValidMidiControlTarget(v: unknown): v is MidiControlTarget {
  if (!v || typeof v !== 'object') return false
  const t = v as { kind?: unknown; trackId?: unknown; action?: unknown }
  if (t.kind === 'transport') return typeof t.action === 'string' && TRANSPORT_ACTIONS.has(t.action)
  if (t.kind !== 'trackVolume' && t.kind !== 'trackPan') return false
  return typeof t.trackId === 'string' && t.trackId.length > 0 && t.trackId.length <= MIDI_CONTROL_CAPS.trackIdLength && !CONTROL_CHARS.test(t.trackId)
}

const sourceKey = (s: MidiControlSource): string => `${s.kind}:${s.channel}:${s.number}`
const targetKey = (t: MidiControlTarget): string => t.kind === 'transport' ? `transport:${t.action}` : `${t.kind}:${t.trackId}`
/** Transport accepts CC or note; track volume and pan accept CC only. */
const acceptsSource = (target: MidiControlTarget, source: MidiControlSource): boolean => target.kind === 'transport' || source.kind === 'cc'

/** Adds a binding. Refuses a duplicate id, a source already mapped, a target already mapped, or a full table. Never mutates `map`. */
export function addMidiControlBinding(map: MidiControlMap, binding: MidiControlBinding): MidiBindResult {
  if (!isValidMidiControlSource(binding.source) || !isValidMidiControlTarget(binding.target)) return { status: 'refused', reason: 'That controller input or target is not supported.' }
  if (typeof binding.id !== 'string' || binding.id.length === 0 || binding.id.length > MIDI_CONTROL_CAPS.idLength) return { status: 'refused', reason: 'Binding id is invalid.' }
  if (!acceptsSource(binding.target, binding.source)) return { status: 'refused', reason: 'That target needs a control-change (CC) message.' }
  if (map.bindings.length >= MIDI_CONTROL_CAPS.bindings) return { status: 'refused', reason: 'The controller mapping table is full.' }
  if (map.bindings.some(b => b.id === binding.id)) return { status: 'refused', reason: 'That binding already exists.' }
  if (map.bindings.some(b => sourceKey(b.source) === sourceKey(binding.source))) return { status: 'refused', reason: 'That controller input is already bound. Unbind it first.' }
  if (map.bindings.some(b => targetKey(b.target) === targetKey(binding.target))) return { status: 'refused', reason: 'That target already has a controller. Unbind it first.' }
  // Only known keys are kept, nested fields included.
  const { kind, channel, number } = binding.source
  const t = binding.target
  const target: MidiControlTarget = t.kind === 'transport' ? { kind: 'transport', action: t.action } : { kind: t.kind, trackId: t.trackId }
  const stored: MidiControlBinding = { id: binding.id, source: { kind, channel, number }, target }
  return { status: 'bound', map: { bindings: [...map.bindings, stored] }, binding: stored }
}

/** Learn mode: the next usable message binds to the chosen target. Unusable or non-matching messages are ignored. */
export function learnMidiControl(map: MidiControlMap, target: MidiControlTarget, bytes: readonly number[], id: string): MidiLearnResult {
  // Record has no working controller path yet: it is never newly bound (a stored binding is kept, see validateMidiControlMap).
  if (target.kind === 'transport' && target.action === 'record') return { status: 'refused', reason: 'Record cannot be mapped to a controller yet.' }
  const message = parseMidiControlMessage(bytes)
  if (!message || !acceptsSource(target, message.source)) return { status: 'ignored' }
  return addMidiControlBinding(map, { id, source: message.source, target })
}

/** Transport actions the learn dialog offers: record is hidden until it works (a stored record binding is kept, listed as unavailable). */
export const MIDI_LEARNABLE_TRANSPORT_ACTIONS: readonly MidiTransportAction[] = MIDI_TRANSPORT_ACTIONS.filter(a => a !== 'record')

/** Bindings the dialog lists outside its target rows: stored record bindings, and track bindings whose track is not in the open project. Never deleted. */
export function midiControlExtraBindings(map: MidiControlMap, trackIds: readonly string[]): { unavailable: MidiControlBinding[]; orphans: MidiControlBinding[] } {
  const known = new Set(trackIds)
  return {
    unavailable: map.bindings.filter(b => b.target.kind === 'transport' && b.target.action === 'record'),
    orphans: map.bindings.filter(b => b.target.kind !== 'transport' && !known.has(b.target.trackId))
  }
}

/** Unknown ids leave the table unchanged. */
export function removeMidiControlBinding(map: MidiControlMap, id: string): MidiControlMap {
  return { bindings: map.bindings.filter(b => b.id !== id) }
}

export function clearMidiControls(): MidiControlMap {
  return { bindings: [] }
}

/** Maps one incoming message to the action it performs, or null when no binding matches. Transport presses: note-on or CC >= 64. */
export function midiControlAction(map: MidiControlMap, bytes: readonly number[]): MidiControlAction | null {
  const message = parseMidiControlMessage(bytes)
  if (!message) return null
  const binding = map.bindings.find(b => sourceKey(b.source) === sourceKey(message.source))
  if (!binding) return null
  const target = binding.target
  if (target.kind === 'transport') return message.source.kind === 'note' || message.value >= 64 ? { kind: 'transport', action: target.action } : null
  if (message.source.kind !== 'cc') return null
  if (target.kind === 'trackVolume') return { kind: 'setTrack', trackId: target.trackId, parameter: 'volume', value: message.value / 127 }
  // Piecewise so the centre detent (CC 64) is exactly 0: 0 -> -1, 64 -> 0, 127 -> +1.
  const pan = message.value <= 64 ? (message.value - 64) / 64 : (message.value - 64) / 63
  return { kind: 'setTrack', trackId: target.trackId, parameter: 'pan', value: pan }
}

/** Validates a stored mapping table (profile data). Returns a fresh normalised copy or null; unknown fields are dropped. */
export function validateMidiControlMap(raw: unknown): MidiControlMap | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as MidiControlMap).bindings)) return null
  const list = (raw as MidiControlMap).bindings
  if (list.length > MIDI_CONTROL_CAPS.bindings) return null
  let map: MidiControlMap = clearMidiControls()
  for (const item of list) {
    if (!item || typeof item !== 'object') return null
    const b = item as MidiControlBinding
    if (!isValidMidiControlSource(b.source) || !isValidMidiControlTarget(b.target)) return null
    const result = addMidiControlBinding(map, { id: b.id, source: b.source, target: b.target })
    if (result.status !== 'bound') return null
    map = result.map
  }
  return map
}
