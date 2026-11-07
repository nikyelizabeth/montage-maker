import assert from 'node:assert/strict'
import test from 'node:test'
import { buildMidiTake, type RecordedMidiPacket, type ScaleFold } from '../src/shared/music/midiRecording'
import { TempoMap } from '../src/shared/music/timebase'
import { applyMidiCommand, validateMidiData } from '../src/shared/music/midi'
import { planMidiTakePlacement } from '../src/main/midiTakePlacement'
import { validateMidiCaptureRequest } from '../src/main/midiCaptureIpc'
import type { MidiJournalRecovery } from '../src/main/midiRecordingStore'

const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
const win = { clipId: 'take', trackId: 'keys', startSample: 0, endSample: 48000, endReason: 'stop' as const }
const p = (sample: number, bytes: number[]): RecordedMidiPacket => ({ sample, bytes, inputId: 'keyboard' })
const cMajor: ScaleFold = { key: 0, scale: 'major', mode: 'nearest' }
const raw = (): RecordedMidiPacket[] => [
  p(0, [0x90, 60, 80]), p(12000, [0x80, 60, 0]),
  p(6000, [0x90, 61, 100]), p(36000, [0x80, 61, 0]),
  p(7000, [0xa0, 61, 50]), p(8000, [0xb0, 61, 5]),
  p(40000, [0x90, 64, 90]), p(44000, [0x80, 64, 0]),
].sort((a, b) => a.sample - b.sample)
const build = (packets: RecordedMidiPacket[], fold?: ScaleFold) => {
  const r = buildMidiTake(packets, win, tempo(), fold)
  assert.ok(r.ok, r.ok ? '' : r.error)
  return r.clip
}

test('fold off, on and unfold (rebuild) round trip; raw packets are untouched', () => {
  const packets = raw(), before = JSON.stringify(packets)
  const off = build(packets), on = build(packets, cMajor), unfold = build(packets)
  assert.equal(JSON.stringify(packets), before)
  assert.deepEqual(unfold, off)
  assert.equal((off.recording as Record<string, unknown>).scaleFold, undefined)
  assert.deepEqual((on.recording as Record<string, unknown>).scaleFold, cMajor)
  assert.deepEqual(off.notes.map(n => n.pitch).sort(), [60, 61, 64])
  assert.ok(on.notes.every(n => [60, 62, 64].includes(n.pitch)))
})

test('recovery parity: the same fold setting rebuilds the identical clip', () => {
  assert.deepEqual(build(raw(), cMajor), build(raw(), cMajor))
})

test('notes that collide after the fold merge: longer note kept, maximum velocity', () => {
  const on = build(raw(), cMajor)
  const c = on.notes.filter(n => n.pitch === 60)
  assert.equal(c.length, 1)
  assert.equal(c[0].velocity, 100)
  assert.ok(c[0].duration > 400)
  assert.equal(on.notes.length, 2)
})

test('poly-pressure follows its note; other controllers are untouched', () => {
  const on = build(raw(), cMajor)
  assert.equal(on.events.find(e => e.type === 'polyPressure')!.number, 60)
  assert.equal(on.events.find(e => e.type === 'cc')!.number, 61)
})

test('already overlapping same-pitch notes are not merged when the fold moves nothing', () => {
  const packets = [p(0, [0x90, 60, 80]), p(100, [0x90, 60, 70]), p(20000, [0x80, 60, 0]), p(30000, [0x80, 60, 0])]
  assert.equal(build(packets, cMajor).notes.length, 2)
})

test('invalid fold settings are refused', () => {
  assert.equal(buildMidiTake(raw(), win, tempo(), { key: 12, scale: 'major', mode: 'nearest' }).ok, false)
  assert.equal(buildMidiTake(raw(), win, tempo(), { key: 0, scale: 'nope' as never, mode: 'nearest' }).ok, false)
})

test('older readers keep the unknown scaleFold field and the clip validates', () => {
  const clip = build(raw(), cMajor)
  const data = applyMidiCommand(undefined, { op: 'putClip', clip })
  validateMidiData(data)
  assert.deepEqual((data.clips[0].recording as Record<string, unknown>).scaleFold, cMajor)
  assert.equal(data.formatVersion, 1)
})

const recovery = (): MidiJournalRecovery => ({
  id: 'x', context: { formatVersion: 1, projectToken: 'tok', sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] },
    outputStartSample: 0, projectStartSample: 0, projectGeneration: 1, routes: [{ inputId: 'keyboard', trackId: 'keys' }, { inputId: 'pads', trackId: 'drums' }] },
  records: [{ type: 'packets', packets: [p(0, [0x90, 61, 80]), p(12000, [0x80, 61, 0]), { sample: 0, inputId: 'pads', bytes: [0x90, 61, 80] }, { sample: 12000, inputId: 'pads', bytes: [0x80, 61, 0] }] },
    { type: 'end', outputSample: 48000, reason: 'stop' }],
  packetCount: 4, verifiedBytes: 0, complete: true, interrupted: false, endReason: 'stop', locked: false, problem: null,
})

test('placement folds melodic tracks only; drum tracks are exempt', () => {
  let n = 0
  const plan = planMidiTakePlacement(recovery(), { generation: 1, token: 'tok', midiTracks: new Set(['keys', 'drums']), newClipId: () => `c${n++}`, scaleFold: cMajor, drumTracks: new Set(['drums']) })
  assert.ok(plan.ok)
  const cmds = (plan.command as { commands: { command: { clip: { trackId: string; notes: { pitch: number }[] } } }[] }).commands
  assert.equal(cmds.find(c => c.command.clip.trackId === 'keys')!.command.clip.notes[0].pitch, 60)
  assert.equal(cmds.find(c => c.command.clip.trackId === 'drums')!.command.clip.notes[0].pitch, 61)
  const plain = planMidiTakePlacement(recovery(), { generation: 1, token: 'tok', midiTracks: new Set(['keys', 'drums']), newClipId: () => `d${n++}` })
  assert.ok(plain.ok)
  assert.ok((plain.command as { commands: { command: { clip: { notes: { pitch: number }[] } } }[] }).commands.every(c => c.command.clip.notes[0].pitch === 61))
})

test('IPC: place accepts only a strict optional scaleFold', () => {
  assert.deepEqual(validateMidiCaptureRequest({ action: 'place' }), { ok: true, value: { action: 'place' } })
  assert.deepEqual(validateMidiCaptureRequest({ action: 'place', scaleFold: cMajor }), { ok: true, value: { action: 'place', scaleFold: cMajor } })
  assert.equal(validateMidiCaptureRequest({ action: 'place', scaleFold: { ...cMajor, extra: 1 } }).ok, false)
  assert.equal(validateMidiCaptureRequest({ action: 'place', scaleFold: { key: 99, scale: 'major', mode: 'nearest' } }).ok, false)
  assert.equal(validateMidiCaptureRequest({ action: 'place', other: 1 }).ok, false)
  assert.equal(validateMidiCaptureRequest({ action: 'placeRecovered', id: 'a'.repeat(32), scaleFold: cMajor }).ok, true)
  assert.equal(validateMidiCaptureRequest({ action: 'start', scaleFold: cMajor }).ok, false)
})
