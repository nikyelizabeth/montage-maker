/**
 * FIX-music-video-add-track + FIX-add-track-via-right-click: DAW add-track choices
 * (Audio / MIDI / Drum / Bus / Return) and insert-below via reorderTrack.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, emptyMusicSection, readMusic } from '../src/shared/music/model'
import {
  DAW_ADD_TRACK_CHOICES,
  dawAddTrackCommand,
  insertIndexAfter,
  nextAudioTrackName,
  nextDrumTrackName,
  nextMidiInstrumentName
} from '../src/renderer/src/store/musicAddTrack'
import { collapsedVideoHeaderVisible, combinedTracksTouchVideo, combinedVideoPaneHeight } from '../src/shared/combinedTimelineLayout'
import { GROUP_HEADER_H } from '../src/shared/timelineLayout'
import { readFileSync } from 'node:fs'

test('DAW_ADD_TRACK_CHOICES lists Audio, MIDI/Instrument, Drum, Bus, Return', () => {
  assert.deepEqual(
    DAW_ADD_TRACK_CHOICES.map((c) => c.id),
    ['audio', 'midiInstrument', 'drum', 'group', 'return']
  )
  assert.equal(DAW_ADD_TRACK_CHOICES.find((c) => c.id === 'midiInstrument')?.label, 'MIDI / Instrument track')
  assert.equal(DAW_ADD_TRACK_CHOICES.find((c) => c.id === 'group')?.label, 'Bus')
  assert.equal(DAW_ADD_TRACK_CHOICES.find((c) => c.id === 'drum')?.label, 'Drum / Pads track')
})

test('dawAddTrackCommand audio uses addTrack type audio with next name', () => {
  const s = emptyMusicSection()
  const cmd = dawAddTrackCommand(s, 'audio', { trackId: 't-a' })
  assert.equal(cmd.op, 'addTrack')
  if (cmd.op !== 'addTrack') return
  assert.equal(cmd.id, 't-a')
  assert.equal(cmd.type, 'audio')
  assert.equal(cmd.name, nextAudioTrackName(s))
  const r = applyMusicCommand(s, cmd)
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
  if (cmd.op !== 'batch') return
  assert.equal(cmd.label, 'Add MIDI / Instrument track')
  assert.ok(Array.isArray(cmd.commands) && cmd.commands.length === 2)
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (r.ok) {
    const t = r.section.tracks.find((x) => x.id === 't-m')
    assert.equal(t?.type, 'midi')
    assert.equal(t?.name, nextMidiInstrumentName(s))
    assert.equal((t as { instrument?: { preset: string } })?.instrument?.preset, 'builtin.keys')
    assert.equal(readMusic(r.section).status, 'ok')
  }
})

test('dawAddTrackCommand drum uses addDrumTrack', () => {
  const s = emptyMusicSection()
  const cmd = dawAddTrackCommand(s, 'drum', { trackId: 'd1' })
  assert.equal(cmd.op, 'addDrumTrack')
  if (cmd.op !== 'addDrumTrack') return
  assert.equal(cmd.name, nextDrumTrackName(s))
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (r.ok) assert.equal(r.section.tracks.find((t) => t.id === 'd1')?.type, 'drum')
})

test('dawAddTrackCommand group and return use bus/aux addTrack', () => {
  const s = emptyMusicSection()
  const g = dawAddTrackCommand(s, 'group', { trackId: 'g1' })
  assert.equal(g.op, 'addTrack')
  if (g.op === 'addTrack') assert.equal(g.type, 'bus')
  assert.equal(applyMusicCommand(s, g).ok, true)
  const a = dawAddTrackCommand(s, 'return', { trackId: 'r1' })
  assert.equal(a.op, 'addTrack')
  if (a.op === 'addTrack') assert.equal(a.type, 'aux')
  assert.equal(applyMusicCommand(s, a).ok, true)
})

test('insertIndexAfter: omitted/unknown appends; known track inserts below', () => {
  let s = emptyMusicSection()
  const a = applyMusicCommand(s, { op: 'addTrack', id: 'a', name: 'A', type: 'audio' })
  assert.equal(a.ok, true)
  if (!a.ok) return
  s = a.section
  const b = applyMusicCommand(s, { op: 'addTrack', id: 'b', name: 'B', type: 'audio' })
  assert.equal(b.ok, true)
  if (!b.ok) return
  s = b.section
  assert.equal(insertIndexAfter(s, null), 2)
  assert.equal(insertIndexAfter(s, undefined), 2)
  assert.equal(insertIndexAfter(s, 'missing'), 2)
  assert.equal(insertIndexAfter(s, 'a'), 1)
  assert.equal(insertIndexAfter(s, 'b'), 2)
})

test('add then reorderTrack places new audio directly below a track', () => {
  let s = emptyMusicSection()
  for (const [id, name] of [
    ['t1', 'A'],
    ['t2', 'B'],
    ['t3', 'C']
  ] as const) {
    const r = applyMusicCommand(s, { op: 'addTrack', id, name, type: 'audio' })
    assert.equal(r.ok, true)
    if (!r.ok) return
    s = r.section
  }
  const insertAt = insertIndexAfter(s, 't1')
  assert.equal(insertAt, 1)
  const added = applyMusicCommand(s, {
    op: 'batch',
    label: 'Add Audio track',
    commands: [
      { op: 'addTrack', id: 'new', name: 'Audio 4', type: 'audio' },
      { op: 'reorderTrack', id: 'new', to: insertAt }
    ]
  })
  assert.equal(added.ok, true)
  if (!added.ok) return
  assert.deepEqual(
    added.section.tracks.map((t) => t.id),
    ['t1', 'new', 't2', 't3']
  )
})

test('Arrangement has no in-list Add audio buttons; right-click Add track menu is wired', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/Arrangement.tsx', import.meta.url), 'utf8')
  const btn = readFileSync(new URL('../src/renderer/src/components/music/AddTrackButton.tsx', import.meta.url), 'utf8')
  assert.equal(/data-testid="arr-lane-add-audio"/.test(src), false)
  assert.equal(/data-testid="arr-track-add-audio"/.test(src), false)
  assert.match(src, /data-testid="arr-add-track-hint"/)
  assert.match(src, /or right-click for more track types/)
  assert.match(src, /EmptyAddTrackPrimaries/)
  assert.match(src, /label: 'Add track'/)
  assert.match(src, /runDawAddTrack\(section, c\.id, \{ afterTrackId:/)
  assert.match(src, /openAddTrackContext/)
  assert.match(src, /AddTrackButton/)
  assert.match(btn, /data-testid="arr-add-track"/)
  assert.match(btn, /arr-add-audio-track/)
})

test('combinedVideoPaneHeight is chrome + content (no fixed 214 reserved for collapsed panels)', () => {
  assert.equal(combinedVideoPaneHeight(80, 36), 116)
  assert.equal(combinedVideoPaneHeight(200, 36), 236)
  assert.equal(combinedVideoPaneHeight(Number.NaN, 36), 36)
  // Chrome includes overview + ruler slot, not only the toolbar — else collapsed Video header is clipped.
  assert.equal(combinedVideoPaneHeight(42, 36 + 28 + 44), 150)
})

test('combinedTracksTouchVideo: gap > 1 px fails; edge touch passes', () => {
  assert.equal(combinedTracksTouchVideo(200, 200), true)
  assert.equal(combinedTracksTouchVideo(200, 201), true)
  assert.equal(combinedTracksTouchVideo(200, 202), false)
  assert.equal(combinedTracksTouchVideo(Number.NaN, 200), false)
})

test('collapse shrinks content stack: open panels taller than header-only collapsed', () => {
  const headerH = 100
  const rowH = 34
  const bottomH = 40
  const open = headerH + 2 * rowH + bottomH + 2
  // Collapsed Video = header line only (no GROUP_SUMMARY_H leftover band).
  const collapsed = headerH + 0 + bottomH + 2
  assert.ok(open > collapsed)
  assert.equal(combinedVideoPaneHeight(collapsed, 36) < combinedVideoPaneHeight(open, 36), true)
  const videoH = combinedVideoPaneHeight(collapsed, 36)
  assert.equal(combinedTracksTouchVideo(videoH, videoH), true)
})

test('collapsedVideoHeaderVisible: body must keep GROUP_HEADER_H above the music band', () => {
  assert.equal(
    collapsedVideoHeaderVisible({ bodyTop: 400, bodyHeight: GROUP_HEADER_H, musicTop: 400 + GROUP_HEADER_H, headerH: GROUP_HEADER_H }),
    true
  )
  // Old bug: chrome ate the body so height < header → Music sits on the ruler with no Video line.
  assert.equal(
    collapsedVideoHeaderVisible({ bodyTop: 400, bodyHeight: 4, musicTop: 404, headerH: GROUP_HEADER_H }),
    false
  )
  assert.equal(collapsedVideoHeaderVisible({ bodyTop: Number.NaN, bodyHeight: 20, musicTop: 420, headerH: GROUP_HEADER_H }), false)
})
