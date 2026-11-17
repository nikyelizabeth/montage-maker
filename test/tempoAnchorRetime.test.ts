import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

const clip = (id: string, anchor: 'musical' | 'absolute', start: number) => ({
  id, media: { kind: 'project' as const, id: 'a1' }, sourceStart: 0, length: 48000, start, anchor, gainDb: 0, fadeIn: 0, fadeOut: 0
})
const base = (): MusicSection => ({
  ...emptyMusicSection(48000),
  tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('m', 'musical', 96000), clip('a', 'absolute', 96000)] } as never]
})

test('setTempo moves musical clips only and leaves the input snapshot (undo state) untouched', () => {
  const s = base()
  const r = applyMusicCommand(s, { op: 'setTempo', tick: 0, bpm: 60 })
  assert.equal(r.ok, true)
  const clips = (r as { section: MusicSection }).section.tracks[0].clips!
  assert.equal(clips.find((c) => c.id === 'm')!.start, 192000) // 2 s = 4 beats at 120 bpm; 4 beats at 60 bpm = 4 s
  assert.equal(clips.find((c) => c.id === 'a')!.start, 96000)
  assert.equal(s.tracks[0].clips![0].start, 96000)
})

test('setTempo with an invalid tempo is refused', () => {
  assert.equal(applyMusicCommand(base(), { op: 'setTempo', tick: 0, bpm: 0 }).ok, false)
})
