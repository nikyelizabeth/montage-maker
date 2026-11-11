/**
 * FIX-music-video-add-track-and-collapse-gap: DAW add-track choices (Audio / MIDI-Instrument / …)
 * build the same model ops Music and Music Video use.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, emptyMusicSection, readMusic } from '../src/shared/music/model'
import { DAW_ADD_TRACK_CHOICES, dawAddTrackCommand, nextAudioTrackName, nextMidiInstrumentName } from '../src/renderer/src/store/musicAddTrack'
import { combinedTracksTouchVideo, combinedVideoPaneHeight } from '../src/shared/combinedTimelineLayout'

test('DAW_ADD_TRACK_CHOICES lists Audio, MIDI-Instrument, Group, Return', () => {
  assert.deepEqual(
    DAW_ADD_TRACK_CHOICES.map((c) => c.id),
    ['audio', 'midiInstrument', 'group', 'return']
  )
  assert.equal(DAW_ADD_TRACK_CHOICES.find((c) => c.id === 'midiInstrument')?.label, 'MIDI-Instrument')
})

test('dawAddTrackCommand audio uses addTrack type audio with next name', () => {
  const s = emptyMusicSection()
  const cmd = dawAddTrackCommand(s, 'audio', { trackId: 't-a' })
  assert.equal(cmd.op, 'addTrack')
  assert.equal(cmd.id, 't-a')
  assert.equal(cmd.type, 'audio')
  assert.equal(cmd.name, nextAudioTrackName(s))
  const r = applyMusicCommand(s, cmd as never)
  assert.equal(r.ok, true)
  if (r.ok) {
    const t = r.section.tracks.find((x) => x.id === 't-a')
    assert.equal(t?.type, 'audio')
    assert.equal(t?.name, 'Audio 1')
  }
})

test('dawAddTrackCommand midiInstrument is addMidiTrack + setInstrument batch', () => {
  const s = emptyMusicSection()
  const cmd = dawAddTrackCommand(s, 'midiInstrument', { trackId: 't-m' })
  assert.equal(cmd.op, 'batch')
  assert.equal(cmd.label, 'Add MIDI-Instrument track')
  assert.ok(Array.isArray(cmd.commands) && cmd.commands.length === 2)
  const r = applyMusicCommand(s, cmd as never)
  assert.equal(r.ok, true)
  if (r.ok) {
    const t = r.section.tracks.find((x) => x.id === 't-m')
    assert.equal(t?.type, 'midi')
    assert.equal(t?.name, nextMidiInstrumentName(s))
    assert.equal((t as { instrument?: { preset: string } })?.instrument?.preset, 'builtin.keys')
    assert.equal(readMusic(r.section).status, 'ok')
  }
})

test('dawAddTrackCommand group and return use bus/aux addTrack', () => {
  const s = emptyMusicSection()
  const g = dawAddTrackCommand(s, 'group', { trackId: 'g1' })
  assert.equal(g.type, 'bus')
  assert.equal(applyMusicCommand(s, g as never).ok, true)
  const a = dawAddTrackCommand(s, 'return', { trackId: 'r1' })
  assert.equal(a.type, 'aux')
  assert.equal(applyMusicCommand(s, a as never).ok, true)
})

test('combinedVideoPaneHeight is toolbar + content (no fixed 214 reserved for collapsed panels)', () => {
  assert.equal(combinedVideoPaneHeight(80, 36), 116)
  assert.equal(combinedVideoPaneHeight(200, 36), 236)
  assert.equal(combinedVideoPaneHeight(Number.NaN, 36), 36)
})

test('combinedTracksTouchVideo: gap > 1 px fails; edge touch passes', () => {
  assert.equal(combinedTracksTouchVideo(200, 200), true)
  assert.equal(combinedTracksTouchVideo(200, 201), true)
  assert.equal(combinedTracksTouchVideo(200, 202), false)
  assert.equal(combinedTracksTouchVideo(Number.NaN, 200), false)
})

test('collapse shrinks content stack: open panels taller than collapsed summary', () => {
  const headerH = 100
  const rowH = 34
  const bottomH = 40
  const open = headerH + 2 * rowH + bottomH + 2
  const collapsed = headerH + 10 + bottomH + 2 // GROUP_SUMMARY_H = 10
  assert.ok(open > collapsed)
  assert.equal(combinedVideoPaneHeight(collapsed, 36) < combinedVideoPaneHeight(open, 36), true)
  // Music top equals video bottom when flex packs them (no gap).
  const videoH = combinedVideoPaneHeight(collapsed, 36)
  assert.equal(combinedTracksTouchVideo(videoH, videoH), true)
})
