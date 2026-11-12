import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { stemSection } from '../src/shared/audioRender'
import { faderOnlyChanges } from '../src/main/instrumentLive'

// DAW-D18b cp1: an instrument (MIDI) track's fader and pan are settable and reach the graph track the built-in instrument plays
// through (the native side of the same path is proven in native/audio-service/test/source_host_test.h "DAW-D18b cp1").
const section = (): MusicSection => ({
  ...emptyMusicSection(),
  tracks: [
    { id: 'keys', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'vox', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
  ]
}) as unknown as MusicSection
const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const graphTrack = (s: MusicSection, id: string) => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true)
  return (g as { value: { tracks: { id: string; gain: number; pan: number; mute: boolean }[] } }).value.tracks.find((t) => t.id === id)!
}

test('a MIDI track accepts fader, pan and lock; the graph carries them; the project round-trips', () => {
  const s = apply(section(), { op: 'setTrack', id: 'keys', gainDb: -6, pan: 0.2 })
  const t = s.tracks.find((x) => x.id === 'keys')!
  assert.equal(t.gainDb, -6)
  assert.equal(t.pan, 0.2)
  const g = graphTrack(s, 'keys')
  assert.ok(Math.abs(g.gain - 10 ** (-6 / 20)) < 1e-6, `graph gain ${g.gain}`)
  assert.equal(g.pan, 0.2)
  assert.equal(g.mute, false)
  // a stem of the MIDI track keeps its level
  assert.equal(graphTrack(stemSection(s, ['keys']), 'keys').gain, g.gain)
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  const bt = (back as { section: MusicSection }).section.tracks.find((x) => x.id === 'keys')!
  assert.equal(bt.gainDb, -6)
  assert.equal(bt.pan, 0.2)
  const locked = apply(s, { op: 'setTrack', id: 'keys', locked: true })
  assert.equal(applyMusicCommand(locked, { op: 'setTrack', id: 'keys', gainDb: 0 }).ok, false, 'a locked strip refuses level edits')
})

test('faderOnlyChanges: level/pan moves become setTrack levels; anything else needs a full sync', () => {
  const s0 = section()
  const s1 = apply(s0, { op: 'setTrack', id: 'keys', gainDb: -6, pan: 0.2 })
  const lv = faderOnlyChanges(s0, s1)
  assert.equal(lv?.length, 1)
  assert.equal(lv![0]!.track, 'keys')
  assert.ok(Math.abs(lv![0]!.gain - 10 ** (-6 / 20)) < 1e-12)
  assert.equal(lv![0]!.pan, 0.2)
  assert.deepEqual(faderOnlyChanges(s0, s0), [], 'no change: nothing to send')
  assert.equal(faderOnlyChanges(s0, apply(s0, { op: 'setTrack', id: 'keys', mute: true })), null, 'mute changes the score')
  assert.equal(faderOnlyChanges(s0, apply(s0, { op: 'setTrack', id: 'vox', inputTrimDb: 3 })), null, 'trim is not a level move')
  assert.equal(faderOnlyChanges(s0, apply(s0, { op: 'setMaster', gainDb: -3 })), null, 'master goes through the graph')
  const withFolder = { ...s0, tracks: [...s0.tracks, { id: 'f', type: 'folder', name: 'F', gainDb: 0, pan: 0, mute: false, solo: false }] } as unknown as MusicSection
  assert.equal(faderOnlyChanges(withFolder, { ...withFolder, tracks: withFolder.tracks.map((t) => (t.id === 'f' ? { ...t, gainDb: -3 } : t)) }), null, 'folder level scales its members via the graph')
  assert.equal(faderOnlyChanges(s0, { ...s0, tracks: s0.tracks.slice(0, 1) }), null)
})

test('a MIDI track still refuses audio-only mixer fields and out-of-range values', () => {
  const s = section()
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'keys', inputTrimDb: 3 }).ok, false, 'no trim on instrument strips')
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'keys', gainDb: 99 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'keys', gainDb: NaN }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'keys', pan: 1.5 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'keys', mute: true }).ok, true)
})
