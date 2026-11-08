import assert from 'node:assert/strict'
import test from 'node:test'
import { buildMidiTake, MIDI_TAKE_PACKET_CAP, type RecordedMidiPacket, type MidiTakeWindow } from '../src/shared/music/midiRecording'
import { TempoMap } from '../src/shared/music/timebase'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { musicRenderRefusal } from '../src/shared/music/availability'
const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
const packet = (sample: number, bytes: number[], inputId = 'keyboard') => ({ sample, bytes, inputId })
const window = (endReason: MidiTakeWindow['endReason'] = 'stop'): MidiTakeWindow => ({ clipId: 'take', trackId: 'keys', startSample: 0, endSample: 48000, endReason })
function made(packets: RecordedMidiPacket[], w = window(), map = tempo()) {
  const result = buildMidiTake(packets, w, map)
  assert.ok(result.ok, result.ok ? 'expected successful MIDI take' : result.error)
  return result
}

test('recorded notes convert sample positions to deterministic ticks without mutating raw capture', () => {
  const packets = [packet(0, [0x90, 60, 100]), packet(24000, [0x80, 60, 40])]
  const raw = JSON.stringify(packets), result = made(packets)
  assert.equal(result.clip.notes.length, 1)
  assert.equal(result.clip.notes[0].tick, 0)
  assert.equal(result.clip.notes[0].duration, 480)
  assert.equal(result.clip.notes[0].releaseVelocity, 40)
  assert.equal(result.clip.lengthTicks, 960)
  assert.equal(JSON.stringify(packets), raw)
  assert.deepEqual(made(packets), result)
})

test('take placement at 176.4 and 192 kHz lands on the same ticks as at 48 kHz (half a second = one beat at 120 bpm)', () => {
  for (const rate of [176400, 192000]) {
    const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, rate)
    const half = rate / 2, whole = rate
    const result = made([packet(0, [0x90, 60, 100]), packet(half, [0x80, 60, 40]), packet(half + rate / 4, [0x90, 62, 90]), packet(whole - 1, [0x80, 62, 0])], { ...window(), endSample: whole }, map)
    const ref = made([packet(0, [0x90, 60, 100]), packet(24000, [0x80, 60, 40]), packet(36000, [0x90, 62, 90]), packet(47999, [0x80, 62, 0])], { ...window(), endSample: 48000 })
    assert.equal(result.clip.notes[0]!.tick, 0)
    assert.equal(result.clip.notes[0]!.duration, 480, `${rate}: half a second is one beat`)
    assert.equal(result.clip.notes[1]!.tick, 720, `${rate}: second note starts 0.75 s in`)
    assert.deepEqual(result.clip.notes.map((n) => [n.tick, n.duration]), ref.clip.notes.map((n) => [n.tick, n.duration]), `${rate}: same ticks as 48 kHz`)
    assert.equal(result.clip.lengthTicks, ref.clip.lengthTicks, `${rate}: length`)
  }
})

test('pairing is FIFO per input/channel/pitch; zero-velocity on is off and stray offs are counted', () => {
  const result = made([packet(0, [0x90, 60, 90]), packet(1000, [0x90, 60, 80]), packet(2000, [0x90, 60, 70], 'other'), packet(3000, [0x91, 60, 60]), packet(10000, [0x90, 60, 0]), packet(11000, [0x80, 60, 0]), packet(12000, [0x80, 60, 0]), packet(13000, [0x80, 60, 0], 'other'), packet(14000, [0x81, 60, 0])])
  assert.equal(result.clip.notes.length, 4)
  assert.deepEqual(result.clip.notes.map(n => n.recordedEndSample), [10000, 11000, 13000, 14000])
  assert.equal(result.unmatchedOffs, 1)
  assert.equal(result.closedAtEnd, 0)
})

test('every interruption closes held notes at durable end and labels the take, never as clean success', () => {
  for (const reason of ['disconnect', 'overflow', 'recovery'] as const) {
    const result = made([packet(12000, [0x90, 67, 127])], window(reason))
    assert.equal(result.closedAtEnd, 1)
    assert.equal(result.clip.notes[0].tick + result.clip.notes[0].duration, 960)
    assert.equal(result.clip.notes[0].closedBy, reason)
    assert.equal((result.clip.recording as { interrupted: boolean }).interrupted, true)
  }
})

test('pedal is retained as control, physical note length stays short and held pedal ends explicitly', () => {
  const result = made([packet(0, [0xb0, 64, 127]), packet(0, [0x90, 60, 100]), packet(12000, [0x80, 60, 0])])
  assert.equal(result.clip.notes[0].duration, 240)
  assert.deepEqual(result.clip.events.map(e => [e.type, e.number, e.value, e.tick]), [['cc', 64, 127, 0], ['cc', 64, 0, 960]])
  assert.equal(result.clip.events[1].generated, true)
})

test('merged inputs keep independent pedal state and generate scoped releases at the take end', () => {
  for (const release of [64, 121]) {
    const result = made([packet(0, [0xb0, 64, 127], 'input-A'), packet(1000, [0xb0, release, 0], 'input-B'), packet(2000, [0xb1, 64, 127], 'input-B')])
    assert.deepEqual(result.clip.events.filter(e => e.generated).map(e => [e.inputId, e.channel, e.number, e.value, e.tick]), [['input-A', 0, 64, 0, 960], ['input-B', 1, 64, 0, 960]])
    assert.equal(new Set(result.clip.events.map(e => e.id)).size, result.clip.events.length)
  }
  const reset = made([packet(0, [0xb0, 64, 127], 'input-A'), packet(1000, [0xb0, 121, 0], 'input-A')])
  assert.equal(reset.clip.events.some(e => e.generated), false)
})

test('all-notes/all-sound-off closes only the matching input channel', () => {
  const result = made([packet(0, [0x90, 60, 100]), packet(0, [0x91, 61, 100]), packet(0, [0x90, 62, 100], 'other'), packet(12000, [0xb0, 123, 0]), packet(24000, [0xb1, 120, 0])])
  assert.equal(result.clip.notes.find(n => n.pitch === 60)?.closedBy, 'allNotesOff')
  assert.equal(result.clip.notes.find(n => n.pitch === 61)?.closedBy, 'allSoundOff')
  assert.equal(result.clip.notes.find(n => n.pitch === 62)?.closedBy, 'stop')
})

test('punch window clips crossing notes, chases latest controls and preserves boundary releases', () => {
  const result = made([packet(0, [0xb0, 1, 30]), packet(1000, [0xb0, 1, 70]), packet(2000, [0x90, 60, 100]), packet(30000, [0x80, 60, 0]), packet(36000, [0x90, 67, 100]), packet(48000, [0x80, 67, 0])], { ...window(), startSample: 24000 })
  assert.equal(result.clip.startTick, 480)
  assert.equal(result.clip.lengthTicks, 480)
  assert.deepEqual(result.clip.notes.map(n => [n.tick, n.duration]), [[0, 120], [240, 240]])
  assert.equal(result.clip.events.length, 1)
  assert.equal(result.clip.events[0].value, 70)
  assert.equal(result.clip.events[0].chased, true)
  assert.equal(result.closedAtEnd, 0)
})

test('tempo changes use canonical inverse mapping, not a constant BPM approximation', () => {
  const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 480, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const result = made([packet(24000, [0x90, 60, 100]), packet(72000, [0x80, 60, 0])], { ...window(), endSample: 96000 }, map)
  assert.equal(result.clip.notes[0].tick, 480)
  assert.equal(result.clip.notes[0].duration, 480)
})

test('program, expression/modulation, bend, channel/poly pressure and complete SysEx survive', () => {
  const result = made([packet(0, [0xc2, 5]), packet(0, [0xb2, 11, 80]), packet(0, [0xb2, 1, 60]), packet(0, [0xe2, 0, 64]), packet(0, [0xd2, 90]), packet(0, [0xa2, 60, 75]), packet(0, [0xf0, 0x7d, 1, 2, 0xf7])])
  assert.deepEqual(result.clip.events.map(e => e.type), ['program', 'cc', 'cc', 'pitchBend', 'channelPressure', 'polyPressure', 'sysex'])
  assert.equal(result.clip.events[3].value, 8192)
  assert.deepEqual(result.clip.events[6].data, [0x7d, 1, 2])
})

test('short notes at a rounded boundary stay at least one tick within the clip with sample provenance', () => {
  const result = made([packet(47998, [0x90, 60, 100]), packet(47999, [0x80, 60, 0])])
  const n = result.clip.notes[0]
  assert.equal(n.tick, 959); assert.equal(n.duration, 1)
  assert.equal(n.recordedStartSample, 47998); assert.equal(n.recordedEndSample, 47999)
})

test('malformed, unsupported, unordered or oversized input refuses the whole take unchanged', () => {
  const cases = [[packet(1, [0x90, 60, 100]), packet(0, [0x80, 60, 0])], [packet(0, [0x90, 128, 1])], [packet(0, [0xf8])], [packet(0, [0xf0, 1])], [packet(0, [0xc0, 1, 2])], [packet(-1, [0x90, 60, 1])]]
  for (const packets of cases) {
    const before = structuredClone(packets), result = buildMidiTake(packets, window(), tempo())
    assert.equal(result.ok, false); assert.deepEqual(packets, before)
  }
  assert.equal(buildMidiTake(new Array(MIDI_TAKE_PACKET_CAP + 1), window(), tempo()).ok, false)
  assert.equal(buildMidiTake(new Array(1), window(), tempo()).ok, false)
})

test('conversion produces an existing operation-backed clip and keeps MIDI render unavailable', () => {
  const clip = made([packet(0, [0x90, 60, 100]), packet(24000, [0x80, 60, 0])]).clip
  const section: MusicSection = { ...emptyMusicSection(), futureMusic: 'keep', tracks: [{ id: 'keys', type: 'instrument', name: 'Reserved', gainDb: 0, pan: 0, mute: false, solo: false }] }
  const before = JSON.stringify(section)
  const result = applyMusicCommand(section, { op: 'midi', command: { op: 'putClip', clip } })
  assert.ok(result.ok)
  assert.equal(result.section.futureMusic, 'keep')
  assert.deepEqual(result.section.midi?.clips[0], clip)
  assert.match(musicRenderRefusal(result.section)!, /MIDI playback/)
  assert.equal(JSON.stringify(section), before)
})
