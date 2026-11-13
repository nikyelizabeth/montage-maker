import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import {
  SCALE_AWARE_PIANO_LABS_ID,
  formatMusicalKey,
  lockNotesToScale,
  parseKeySigText,
  pitchInMusicalKey,
  readClipMusicalKey,
  resolveEffectiveKey,
  setClipMusicalKeyCommand,
  setProjectMusicalKeyCommand,
  snapPitchToScale,
  validateMusicalKey,
} from '../src/shared/music/scales'
import { ghostNotesFromOtherTracks } from '../src/shared/music/pianoRoll'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import type { MidiClip } from '../src/shared/music/midi'

const clip = (id: string, trackId: string, startTick: number, notes: MidiClip['notes']): MidiClip => ({
  id, trackId, startTick, lengthTicks: 1920, notes, events: [],
})

test('labs.scaleAwarePianoRoll is listed and defaults off', () => {
  assert.equal(SCALE_AWARE_PIANO_LABS_ID, 'labs.scaleAwarePianoRoll')
  const flag = LABS_FLAGS.find(f => f.id === SCALE_AWARE_PIANO_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
})

test('validateMusicalKey and keySig text parse common shapes', () => {
  assert.deepEqual(validateMusicalKey({ root: 0, scale: 'major' }), { root: 0, scale: 'major' })
  assert.throws(() => validateMusicalKey({ root: 12, scale: 'major' }))
  assert.throws(() => validateMusicalKey({ root: 0, scale: 'bogus' }))
  assert.deepEqual(parseKeySigText('C'), { root: 0, scale: 'major' })
  assert.deepEqual(parseKeySigText('Am'), { root: 9, scale: 'naturalMinor' })
  assert.deepEqual(parseKeySigText('F# dorian'), { root: 6, scale: 'dorian' })
  assert.deepEqual(parseKeySigText('Bb minor'), { root: 10, scale: 'naturalMinor' })
  assert.equal(parseKeySigText(''), null)
  assert.equal(parseKeySigText('not a key'), null)
  assert.equal(formatMusicalKey({ root: 0, scale: 'major' }), 'C major')
})

test('clip musicalKey persists via putClip and resolveEffectiveKey prefers clip over keySig', () => {
  const c = clip('c1', 't1', 0, [{ id: 'n', tick: 0, duration: 120, pitch: 61, velocity: 100, channel: 0 }])
  assert.equal(readClipMusicalKey(c), null)
  const set = setClipMusicalKeyCommand(c, { root: 0, scale: 'major' })
  const section = {
    ...emptyMusicSection(),
    tracks: [{ id: 't1', name: 'MIDI', type: 'midi' as const, gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [c] },
    keySig: 'Am',
  }
  const r = applyMusicCommand(section, set)
  assert.ok(r.ok)
  const next = r.section.midi!.clips[0]
  assert.deepEqual(readClipMusicalKey(next), { root: 0, scale: 'major' })
  assert.deepEqual(resolveEffectiveKey(next, r.section.keySig), { root: 0, scale: 'major' })
  assert.deepEqual(resolveEffectiveKey(c, 'Am'), { root: 9, scale: 'naturalMinor' })
  const cleared = applyMusicCommand(r.section, setClipMusicalKeyCommand(next, null))
  assert.ok(cleared.ok)
  assert.equal(readClipMusicalKey(cleared.section.midi!.clips[0]), null)
  assert.ok(!Object.prototype.hasOwnProperty.call(cleared.section.midi!.clips[0], 'musicalKey')
    || cleared.section.midi!.clips[0].musicalKey == null)
})

test('setProjectMusicalKeyCommand writes every clip in one undo batch', () => {
  const a = clip('a', 't1', 0, [])
  const b = clip('b', 't2', 480, [])
  const section = {
    ...emptyMusicSection(),
    tracks: [
      { id: 't1', name: 'A', type: 'midi' as const, gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 't2', name: 'B', type: 'midi' as const, gainDb: 0, pan: 0, mute: false, solo: false },
    ],
    midi: { formatVersion: 1, clips: [a, b] },
  }
  const r = applyMusicCommand(section, setProjectMusicalKeyCommand([a, b], { root: 2, scale: 'dorian' }))
  assert.ok(r.ok)
  assert.deepEqual(r.section.midi!.clips.map(c => readClipMusicalKey(c)), [
    { root: 2, scale: 'dorian' },
    { root: 2, scale: 'dorian' },
  ])
  assert.throws(() => setProjectMusicalKeyCommand([], { root: 0, scale: 'major' }))
})

test('snap and fold reuse scale lock; pitchInMusicalKey for highlighting', () => {
  assert.equal(snapPitchToScale(61, { root: 0, scale: 'major' }), 60)
  assert.equal(pitchInMusicalKey(60, { root: 0, scale: 'major' }), true)
  assert.equal(pitchInMusicalKey(61, { root: 0, scale: 'major' }), false)
  const notes = [{ id: 'n', tick: 0, duration: 120, pitch: 61, velocity: 100, channel: 0 }]
  assert.equal(lockNotesToScale(notes, 0, 'major')[0].pitch, 60)
})

test('ghostNotesFromOtherTracks align by startTick into active clip local space', () => {
  const active = clip('active', 't1', 960, [{ id: 'own', tick: 0, duration: 120, pitch: 60, velocity: 100, channel: 0 }])
  const other = clip('other', 't2', 0, [
    { id: 'g1', tick: 960, duration: 240, pitch: 64, velocity: 80, channel: 0 },
    { id: 'early', tick: 0, duration: 120, pitch: 67, velocity: 80, channel: 0 },
  ])
  const view = { tick: 0, ticksPerPixel: 4, topPitch: 72, rowHeight: 20, width: 400, height: 200 }
  const ghosts = ghostNotesFromOtherTracks([active, other], 'active', view)
  assert.deepEqual(ghosts.map(g => ({ id: g.id, tick: g.tick, pitch: g.pitch, trackId: g.trackId })), [
    { id: 'ghost:other:g1', tick: 0, pitch: 64, trackId: 't2' },
  ])
  assert.equal(ghostNotesFromOtherTracks([active], 'active', view).length, 0)
  assert.throws(() => ghostNotesFromOtherTracks([active, other], 'active', { ...view, ticksPerPixel: 0 }))
})
