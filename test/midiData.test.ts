import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMidiCommand, emptyMidiData, MIDI_DATA_CAPS, midiVisualProjection, validateMidiData, type MidiClip } from '../src/shared/music/midi'
import { applyMusicCommand, emptyMusicSection, readMusic } from '../src/shared/music/model'
import { musicRenderRefusal } from '../src/shared/music/availability'
import { midiToVisualEvents, validateMidiVisual } from '../src/shared/music/midiVisual'
import { MAX_TICKS, TempoMap } from '../src/shared/music/timebase'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'
import { musicCommand } from '../src/renderer/src/store/musicEdits'
import { Keyring } from '../src/main/keyring'
import { openEnvelope, sealProject } from '../src/main/projectFile'

const clip = (): MidiClip => ({ id: 'clip', trackId: 'track', startTick: 480, lengthTicks: 960, futureClip: { keep: true }, notes: [{ id: 'note', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100, futureNote: 'keep' }], events: [{ id: 'cc', tick: 0, channel: 0, type: 'cc', number: 1, value: 64, futureControl: 'keep' }] })
const data = () => ({ ...emptyMidiData(), futureData: [1, 2], clips: [clip()] })
const section = () => ({ ...emptyMusicSection(), futureMusic: true, tracks: [{ id: 'track', type: 'instrument', name: 'Reserved instrument', gainDb: 0, pan: 0, mute: false, solo: false }], midi: data() })

test('MIDI data round-trips unknown fields without enabling reserved tracks or silently rendering them', () => {
  const s = section(), before = JSON.stringify(s)
  assert.equal(readMusic(s).status, 'ok')
  assert.deepEqual(JSON.parse(JSON.stringify(validateMidiData(s.midi))), s.midi)
  const edit = applyMusicCommand(s, { op: 'midi', command: { op: 'putClip', clip: { ...clip(), startTick: 960 } } })
  assert.ok(edit.ok)
  assert.equal(edit.section.midi?.clips[0].startTick, 960)
  assert.equal(edit.section.midi?.clips[0].notes[0].futureNote, 'keep')
  assert.deepEqual(edit.section.midi?.futureData, [1, 2])
  assert.equal(edit.section.futureMusic, true)
  assert.equal(JSON.stringify(s), before, 'original snapshot is the undo value, unchanged')
  assert.match(musicRenderRefusal(edit.section)!, /MIDI playback/)
  assert.equal(applyMusicCommand(s, { op: 'addTrack', id: 'new', name: 'No scheduler', type: 'instrument' }).ok, false)
})

test('old audio-only sections remain byte-identical; unknown/newer MIDI stays intact and read-only', () => {
  const s = emptyMusicSection(), saved = JSON.stringify(s)
  assert.equal(readMusic(s).status, 'ok'); assert.equal(JSON.stringify(s), saved)
  for (const formatVersion of [0, 2, '1', NaN]) {
    const future = { ...section(), midi: { ...data(), formatVersion } }, before = structuredClone(future)
    const read = readMusic(future)
    assert.equal(read.status, 'corrupt')
    assert.ok(read.status === 'corrupt' && /MIDI format/.test(read.notice))
    assert.equal(applyMusicCommand(future, { op: 'setMaster', gainDb: -3 }).ok, false)
    assert.deepEqual(future, before)
  }
})

test('MIDI rejects hostile ranges, duplicate ids, references and sparse SysEx without repairing inputs', () => {
  const variants: Array<(c: MidiClip) => void> = [
    c => { c.startTick = MAX_TICKS }, c => { c.lengthTicks = 0 }, c => { c.notes[0].tick = 0.5 },
    c => { c.notes[0].duration = 961 }, c => { c.notes[0].velocity = 0 }, c => { c.notes[0].channel = 16 },
    c => { c.notes.push({ ...c.notes[0] }) }, c => { c.events[0].id = 'note' },
    c => { c.events[0].value = 128 }, c => { c.events[0].type = 'pitchBend'; c.events[0].value = 16384 },
    c => { c.events[0].type = 'sysex'; c.events[0].data = new Array(2) },
    c => { c.events[0].type = 'sysex'; c.events[0].data = [128] },
    c => { c.events[0].type = 'sysex'; c.events[0].data = new Array(MIDI_DATA_CAPS.sysexBytes + 1).fill(0) }
  ]
  for (const change of variants) { const c = clip(); change(c); assert.throws(() => validateMidiData({ ...emptyMidiData(), clips: [c] })) }
  assert.throws(() => validateMidiData(data(), new Set(['different-track'])))
  const s = section(); s.tracks[0].type = 'audio'; assert.equal(readMusic(s).status, 'corrupt')
  assert.throws(() => applyMidiCommand(data(), { op: 'bad', id: 'clip' } as never))
  assert.throws(() => validateMidiData({ ...emptyMidiData(), clips: new Array(MIDI_DATA_CAPS.clips + 1) }))
})

test('controller boundaries and snapshot removal preserve unrelated data and refuse missing clips', () => {
  const d = data()
  d.clips[0].events = [
    { id: 'bend', tick: 0, channel: 15, type: 'pitchBend', value: 16383 },
    { id: 'pressure', tick: 1, channel: 15, type: 'polyPressure', number: 127, value: 127 },
    { id: 'program', tick: 2, channel: 15, type: 'program', value: 127 },
    { id: 'channel', tick: 3, channel: 15, type: 'channelPressure', value: 127 },
    { id: 'sys', tick: 4, channel: 0, type: 'sysex', data: [0, 127] }
  ]
  assert.equal(validateMidiData(d), d)
  const next = applyMidiCommand(d, { op: 'removeClip', id: 'clip' })
  assert.deepEqual(next.clips, []); assert.deepEqual(next.futureData, [1, 2]); assert.equal(d.clips.length, 1)
  assert.throws(() => applyMidiCommand(d, { op: 'removeClip', id: 'absent' }))
})

test('ARCH-2 projection shares source identities and stable off/on order across tempo changes', () => {
  const d = data()
  d.clips[0].notes.push({ id: 'next', tick: 480, duration: 480, channel: 0, pitch: 60, velocity: 127 })
  const projected = midiVisualProjection(d)
  assert.equal(projected.length, 5)
  assert.deepEqual(projected.filter(e => e.tick === 960).map(e => e.type), ['noteOff', 'noteOn'])
  assert.equal(new Set(projected.map(e => e.id)).size, 5)
  const visual = validateMidiVisual({ mappings: [{ id: 'opacity', source: { type: 'noteOn', channel: null, number: null }, target: 'opacity', low: 0, high: 1 }], events: projected })
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 960, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const events = midiToVisualEvents(visual, tempo, 48000, { num: 30, den: 1 })
  assert.deepEqual(events.map(e => e.frame), [15, 30, 30, 60])
  assert.equal(events.at(-1)?.value, 0)
})

test('MIDI operation uses existing scoped undo and encrypted project container with no video edits', async () => {
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: section() }, null)
  const before = store.getState().project
  assert.equal(musicCommand({ op: 'midi', command: { op: 'putClip', clip: { ...clip(), startTick: 1440 } } }), null)
  const changed = store.getState().project
  assert.equal(changed.media, before.media)
  assert.equal(changed.arrangement, before.arrangement)
  assert.equal(store.undoScope('music'), true)
  assert.deepEqual(store.getState().project.music, before.music)
  store.redo()
  assert.deepEqual(store.getState().project.music, changed.music)
  const keyring = new Keyring()
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const { record } = await keyring.create('project', 'isolated MIDI password')
    const envelope = sealProject(keyring.keyFor(record.id)!, record, changed)
    assert.ok(!JSON.stringify(envelope).includes('Reserved instrument'))
    assert.deepEqual((openEnvelope(keyring.keyFor(record.id)!, envelope) as typeof changed).music, changed.music)
  } finally { keyring.lockAll() }
})
