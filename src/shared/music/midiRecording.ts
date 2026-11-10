/** D3 conversion checkpoint: replay immutable, sample-addressed packets from ONE monotonic pass.
 * No devices, disk, clocks, UI or recording enablement. The future durable capture controller must
 * supply verified native timestamps, pass boundaries, authority and an immutable tempo snapshot.
 * Sustain is stored as CC64; note durations describe physical key presses, not pedal-extended sound.
 */
import { isMusicId, isSample } from './check'
import { MIDI_DATA_CAPS, MIDI_FORMAT_VERSION, validateMidiData, type MidiClip, type MidiControl, type MidiNote } from './midi'
import { MAX_TICKS, TempoMap } from './timebase'
import { validMidiDeviceId } from '../midiDevices'
import { SCALES, scaleLockPitch, type LockMode, type ScaleName } from './scales'

export const MIDI_TAKE_PACKET_CAP = 150_000
export interface RecordedMidiPacket { sample: number; inputId: string; bytes: readonly number[] }
export interface MidiTakeWindow {
  clipId: string; trackId: string; startSample: number; endSample: number
  endReason: 'stop' | 'disconnect' | 'overflow' | 'recovery' | 'pass'
}
export type MidiTakeBuild = { ok: true; clip: MidiClip; unmatchedOffs: number; closedAtEnd: number; outsideWindow: number } | { ok: false; error: string }
interface Pending { packet: RecordedMidiPacket; index: number; channel: number; pitch: number; velocity: number }
interface Queue { notes: Pending[]; head: number }
const integer = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max
const requireValue = (ok: unknown, error: string): void => { if (!ok) throw new Error(error) }

/** MIDI1 full messages only, no running-status ambiguity. Unsupported system messages fail explicitly. */
export function validateRecordedMidiPacket(packet: RecordedMidiPacket): void {
  requireValue(packet && isSample(packet.sample) && validMidiDeviceId(packet.inputId) && Array.isArray(packet.bytes), 'Invalid MIDI packet identity or sample')
  const b = packet.bytes
  requireValue(b.length > 0 && integer(b[0], 255) && b[0] >= 0x80, 'MIDI packet needs a status byte')
  if (b[0] === 0xf0) {
    requireValue(b.length >= 2 && b.length <= MIDI_DATA_CAPS.sysexBytes + 2 && b[b.length - 1] === 0xf7, 'Invalid or oversized complete SysEx message')
    for (let i = 1; i < b.length - 1; i++) requireValue(integer(b[i], 127), 'Invalid SysEx data byte')
    return
  }
  requireValue(b[0] < 0xf0, 'Unsupported MIDI system message; take conversion refused without dropping it')
  requireValue(b.length === ([0xc0, 0xd0].includes(b[0] & 0xf0) ? 2 : 3), 'Invalid short MIDI message length')
  for (let i = 1; i < b.length; i++) requireValue(integer(b[i], 127), 'Invalid MIDI data byte')
}

/** Optional post-capture fold (DAW-D7c). Stored in the clip `recording` block as an optional field; the journal is never changed. */
export interface ScaleFold { key: number; scale: ScaleName; mode: LockMode }
export function validateScaleFold(f: unknown): ScaleFold {
  const o = f as Partial<ScaleFold> | null
  requireValue(!!o && typeof o === 'object' && Number.isSafeInteger(o.key) && o.key! >= 0 && o.key! <= 11 && typeof o.scale === 'string' && Object.prototype.hasOwnProperty.call(SCALES, o.scale)
    && (o.mode === 'nearest' || o.mode === 'up' || o.mode === 'down'), 'Invalid scale fold setting')
  return { key: o!.key!, scale: o!.scale!, mode: o!.mode! }
}

/** Folds note pitches to the scale. Notes that land on the same input/channel/pitch and overlap in time (only when the fold moved one of
 * them) merge into the longer note with the larger velocity. Poly-pressure follows the new pitch; other controllers are untouched. */
function foldTake(notes: MidiNote[], events: MidiControl[], fold: ScaleFold): { notes: MidiNote[]; events: MidiControl[] } {
  const moved = new Set<string>()
  const folded: MidiNote[] = notes.map(n => {
    const pitch = scaleLockPitch(n.pitch, fold.key, fold.scale, fold.mode)
    if (pitch !== n.pitch) moved.add(n.id)
    return { ...n, pitch }
  })
  const groups = new Map<string, MidiNote[]>()
  for (const n of folded) { const k = JSON.stringify([n.inputId ?? '', n.channel, n.pitch]); const g = groups.get(k); if (g) g.push(n); else groups.set(k, [n]) }
  const drop = new Set<string>()
  for (const g of groups.values()) {
    if (g.length < 2) continue
    g.sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
    let kept: MidiNote[] = []
    for (const n of g) {
      const hit = kept.find(k => n.tick < k.tick + k.duration && k.tick < n.tick + n.duration && (moved.has(n.id) || moved.has(k.id)))
      if (!hit) { kept.push(n); continue }
      const winner = n.duration > hit.duration ? n : hit, loser = winner === n ? hit : n
      winner.velocity = Math.max(winner.velocity, loser.velocity)
      drop.add(loser.id)
      kept = kept.filter(k => k !== loser); if (!kept.includes(winner)) kept.push(winner)
    }
  }
  return {
    notes: folded.filter(n => !drop.has(n.id)),
    events: events.map(e => (e.type === 'polyPressure' && typeof e.number === 'number' ? { ...e, number: scaleLockPitch(e.number, fold.key, fold.scale, fold.mode) } : e)),
  }
}

/** Whole-result refusal on malformed/out-of-order/over-cap input. Caller retains the original journal. */
export function buildMidiTake(packets: readonly RecordedMidiPacket[], window: MidiTakeWindow, tempo: TempoMap, scaleFold?: ScaleFold): MidiTakeBuild {
  try {
    const fold = scaleFold === undefined ? undefined : validateScaleFold(scaleFold)
    requireValue(Array.isArray(packets) && packets.length <= MIDI_TAKE_PACKET_CAP, 'MIDI take exceeds packet cap or is not a list')
    requireValue(window && isMusicId(window.clipId) && isMusicId(window.trackId) && isSample(window.startSample) && isSample(window.endSample) && window.endSample > window.startSample, 'Invalid MIDI take window')
    requireValue(['stop', 'disconnect', 'overflow', 'recovery', 'pass'].includes(window.endReason), 'Invalid MIDI take completion reason')
    requireValue(tempo instanceof TempoMap, 'MIDI take needs a validated tempo snapshot')
    let previous = -1
    for (const packet of packets) { validateRecordedMidiPacket(packet); requireValue(packet.sample >= previous, 'MIDI packets are out of order; split loop/locate passes first'); previous = packet.sample }
    const startTick = Math.round(tempo.samplesToTicks(window.startSample))
    const endTick = Math.max(startTick + 1, Math.round(tempo.samplesToTicks(window.endSample)))
    requireValue(Number.isSafeInteger(startTick) && startTick >= 0 && endTick <= MAX_TICKS, 'MIDI take exceeds tick range')
    const lengthTicks = endTick - startTick
    const tickAt = (sample: number): number => Math.max(0, Math.min(lengthTicks, Math.round(tempo.samplesToTicks(sample)) - startTick))
    const notes: MidiNote[] = []
    let events: MidiControl[] = []
    const pending = new Map<string, Queue>()
    const chased = new Map<string, MidiControl>()
    const pedals = new Map<string, { inputId: string; channel: number; value: number }>()
    let unmatchedOffs = 0, closedAtEnd = 0, outsideWindow = 0, sysexBytes = 0
    const addControl = (event: MidiControl): void => {
      requireValue(events.length < MIDI_DATA_CAPS.events, 'MIDI take exceeds controller cap')
      if (event.type === 'sysex') { sysexBytes += event.data!.length; requireValue(sysexBytes <= MIDI_DATA_CAPS.totalSysexBytes, 'MIDI take exceeds total SysEx bytes') }
      events.push(event)
    }
    const finish = (on: Pending, sample: number, releaseVelocity: number, closedBy: string): void => {
      if (on.packet.sample >= window.endSample || sample <= window.startSample) return
      requireValue(notes.length < MIDI_DATA_CAPS.notes, 'MIDI take exceeds note cap')
      const tick = Math.min(lengthTicks - 1, tickAt(Math.max(on.packet.sample, window.startSample)))
      const end = Math.max(tick + 1, tickAt(Math.min(sample, window.endSample)))
      notes.push({ id: `n-${on.index}`, tick, duration: end - tick, channel: on.channel, pitch: on.pitch, velocity: on.velocity, releaseVelocity,
        inputId: on.packet.inputId, recordedStartSample: on.packet.sample, recordedEndSample: sample, closedBy })
    }
    const closeChannel = (input: string, channel: number, sample: number, reason: string): void => {
      for (const queue of pending.values()) for (; queue.head < queue.notes.length; queue.head++) {
        const note = queue.notes[queue.head]
        if (note.packet.inputId !== input || note.channel !== channel) break
        finish(note, sample, 0, reason)
      }
    }
    const ingestPacket = (index: number, packet: RecordedMidiPacket): void => {
      const b = packet.bytes, kind = b[0] & 0xf0, channel = b[0] & 15
      if (packet.sample < window.startSample || packet.sample >= window.endSample) outsideWindow++
      if (packet.sample > window.endSample) return
      const key = JSON.stringify([packet.inputId, channel, b[1]])
      if (kind === 0x90 && b[2] > 0) {
        if (packet.sample >= window.endSample) return
        const queue = pending.get(key) ?? { notes: [], head: 0 }
        queue.notes.push({ packet, index, channel, pitch: b[1], velocity: b[2] }); pending.set(key, queue)
        return
      }
      if (kind === 0x80 || (kind === 0x90 && b[2] === 0)) {
        const queue = pending.get(key)
        if (queue && queue.head < queue.notes.length) finish(queue.notes[queue.head++], packet.sample, kind === 0x80 ? b[2] : 0, 'noteOff')
        else if (packet.sample >= window.startSample && packet.sample <= window.endSample) unmatchedOffs++
        return
      }
      if (kind === 0xb0 && [120, 123].includes(b[1])) closeChannel(packet.inputId, channel, packet.sample, b[1] === 120 ? 'allSoundOff' : 'allNotesOff')
      const base = { id: `e-${index}`, tick: tickAt(packet.sample), channel, inputId: packet.inputId, recordedSample: packet.sample }
      let event: MidiControl
      if (b[0] === 0xf0) event = { ...base, channel: 0, type: 'sysex', data: [...b.slice(1, -1)] }
      else if (kind === 0xb0) event = { ...base, type: 'cc', number: b[1], value: b[2] }
      else if (kind === 0xa0) event = { ...base, type: 'polyPressure', number: b[1], value: b[2] }
      else if (kind === 0xc0) event = { ...base, type: 'program', value: b[1] }
      else if (kind === 0xd0) event = { ...base, type: 'channelPressure', value: b[1] }
      else if (kind === 0xe0) event = { ...base, type: 'pitchBend', value: b[1] + b[2] * 128 }
      else throw new Error('Unsupported MIDI message; original capture must be retained')
      if (kind === 0xb0 && [64, 121].includes(b[1])) pedals.set(JSON.stringify([packet.inputId, channel]), { inputId: packet.inputId, channel, value: b[1] === 64 ? b[2] : 0 })
      if (packet.sample < window.startSample) {
        if (event.type !== 'sysex') chased.set(JSON.stringify([packet.inputId, channel, event.type, event.number ?? 0]), { ...event, tick: 0, chased: true })
      } else if (packet.sample <= window.endSample) addControl(event)
    }
    for (let index = 0; index < packets.length; index++) ingestPacket(index, packets[index])
    // Initial controller state precedes recorded events at the punch boundary, in original capture order.
    const initial = [...chased.values()].sort((a, b) => Number(a.recordedSample) - Number(b.recordedSample) || Number(a.id.slice(2)) - Number(b.id.slice(2)))
    requireValue(initial.length + events.length <= MIDI_DATA_CAPS.events, 'MIDI take controller chase exceeds cap')
    events = initial.concat(events)
    for (const queue of pending.values()) for (; queue.head < queue.notes.length; queue.head++) {
      const note = queue.notes[queue.head]
      finish(note, window.endSample, 0, window.endReason)
      if (note.packet.sample < window.endSample) closedAtEnd++
    }
    // A retained pedal-down must not leave playback held beyond this completed take.
    for (const [index, pedal] of [...pedals.values()].entries()) if (pedal.value >= 64) addControl({ id: `pedal-end-${index}`, tick: lengthTicks, inputId: pedal.inputId, channel: pedal.channel, type: 'cc', number: 64, value: 0, generated: true, closedBy: window.endReason })
    let outNotes = notes
    if (fold) { const f = foldTake(notes, events, fold); outNotes = f.notes; events = f.events }
    outNotes.sort((a, b) => a.tick - b.tick || Number(a.id.slice(2)) - Number(b.id.slice(2)))
    const clip: MidiClip = { id: window.clipId, trackId: window.trackId, startTick, lengthTicks, notes: outNotes, events,
      recording: { formatVersion: 1, startSample: window.startSample, endSample: window.endSample, endReason: window.endReason, interrupted: ['disconnect', 'overflow', 'recovery'].includes(window.endReason), unmatchedOffs, closedAtEnd, outsideWindow, ...(fold ? { scaleFold: fold } : {}) } }
    validateMidiData({ formatVersion: MIDI_FORMAT_VERSION, clips: [clip] })
    return { ok: true, clip, unmatchedOffs, closedAtEnd, outsideWindow }
  } catch (error) { return { ok: false, error: (error as Error).message } }
}
