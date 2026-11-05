import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextAudioTrackName, pickImportTrack } from '../src/shared/music/importTarget'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

function add(section: MusicSection, n: number, start: number, length: number): MusicSection {
  const track = pickImportTrack(section, start, length)
  assert.ok(track, 'a track is found')
  const source = { id: `s${n}`, ref: `/a${n}.wav`, name: `a${n}`, duration: 1, channels: 2, sampleRate: 48000 }
  const r = applyMusicCommand(section, { op: 'addClip', trackId: track.id, source, clip: { id: `c${n}`, media: { kind: 'music', id: source.id }, length, start } })
  assert.ok(r.ok)
  return r.section
}

test('two adds at the same playhead go on different tracks (no stacked, hidden clip)', () => {
  let s = starterMusicSection()
  const tracks = s.tracks.length
  s = add(s, 1, 0, 48000)
  s = add(s, 2, 0, 48000)
  assert.equal(s.tracks.length, tracks, 'no track was added')
  assert.deepEqual(s.tracks.map((t) => (t.clips ?? []).length).slice(0, 3), [1, 1, 0])
  assert.equal(readMusic(s).status, 'ok')
})

test('non-overlapping clips share the first track; a full house asks for a new track', () => {
  let s = starterMusicSection()
  s = add(s, 1, 0, 100)
  s = add(s, 2, 100, 100)
  assert.equal(s.tracks[0]!.clips!.length, 2)
  assert.equal(pickImportTrack(null, 0, 10), null)
  const full = { ...s, tracks: s.tracks.map((t) => ({ ...t, clips: [{ ...s.tracks[0]!.clips![0]!, id: `x${t.id}`, start: 0, length: 1000 }] })) }
  assert.equal(pickImportTrack(full, 10, 10), null)
  assert.equal(nextAudioTrackName(full), `Audio ${full.tracks.length + 1}`)
})
