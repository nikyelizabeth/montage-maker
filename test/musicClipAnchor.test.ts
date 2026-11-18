import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, emptyMusicSection, type MusicClip, type MusicCommand, type MusicSection } from '../src/shared/music/model'

// R14-anchor-ui cp1: the per-clip anchor switch (Musical / Absolute).
const clip = (id: string, over: Partial<MusicClip> = {}): MusicClip => ({
  id, media: { kind: 'project', id: 'a1' }, sourceStart: 100, length: 48000, start: 96000, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0, ...over
})
const section = (clips: MusicClip[], locked = false): MusicSection =>
  ({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, ...(locked ? { locked: true } : {}), clips }] }) as unknown as MusicSection
const clipOf = (s: MusicSection): MusicClip => s.tracks[0]!.clips![0]!
const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

test('setClipAnchor switches both ways and never moves the clip', () => {
  const s0 = section([clip('c1')])
  const s1 = apply(s0, { op: 'setClipAnchor', id: 'c1', anchor: 'absolute' })
  assert.equal(clipOf(s1).anchor, 'absolute')
  assert.equal(clipOf(s1).start, 96000)
  assert.equal(clipOf(s1).sourceStart, 100)
  assert.equal(clipOf(s0).anchor, 'musical', 'the old section is not mutated (undo restores it)')
  const s2 = apply(s1, { op: 'setClipAnchor', id: 'c1', anchor: 'musical' })
  assert.equal(clipOf(s2).anchor, 'musical')
  assert.equal(clipOf(s2).start, 96000)
})

test('after the switch a tempo change moves only the musical clip (beat derived from the tempo map)', () => {
  const s = section([clip('m', { anchor: 'absolute' }), clip('a', { id: 'a', anchor: 'musical' })])
  const both = apply(s, { op: 'setClipAnchor', id: 'm', anchor: 'musical' })
  const fast = apply(both, { op: 'setTempo', tick: 0, bpm: 240 })
  const clips = fast.tracks[0]!.clips!
  assert.notEqual(clips.find((c) => c.id === 'm')!.start, 96000, 'now musical: follows the tempo change')
  const abs = apply(fast, { op: 'setClipAnchor', id: 'm', anchor: 'absolute' })
  const slow = apply(abs, { op: 'setTempo', tick: 0, bpm: 60 })
  assert.equal(slow.tracks[0]!.clips!.find((c) => c.id === 'm')!.start, abs.tracks[0]!.clips!.find((c) => c.id === 'm')!.start, 'absolute: stays put')
})

test('setClipAnchor refuses unknown clips, bad values and locked tracks; it has an undo label', () => {
  const s = section([clip('c1')])
  assert.equal(applyMusicCommand(s, { op: 'setClipAnchor', id: 'nope', anchor: 'absolute' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setClipAnchor', id: 'c1', anchor: 'frame' as never }).ok, false)
  const locked = applyMusicCommand(section([clip('c1')], true), { op: 'setClipAnchor', id: 'c1', anchor: 'absolute' })
  assert.equal(locked.ok, false)
  assert.match(locked.ok ? '' : locked.reason, /locked/)
  assert.equal(commandLabel({ op: 'setClipAnchor', id: 'c1', anchor: 'absolute' }), 'Change clip anchor')
})
