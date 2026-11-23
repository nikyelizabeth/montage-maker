import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyMusicSection, type MusicSection, type MusicTrack } from '../src/shared/music/model'
import { measureTracks, measuredCount } from '../src/shared/music/mixToolsMeasure'

const clip = (mediaId: string, gainDb = 0): NonNullable<MusicTrack['clips']>[number] =>
  ({ id: `c-${mediaId}`, media: { kind: 'music', id: mediaId }, sourceStart: 0, length: 4096, start: 0, anchor: 'time', gainDb, fadeIn: 0, fadeOut: 0 }) as never

const track = (id: string, extra: Partial<MusicTrack> = {}): MusicTrack =>
  ({ id, type: 'audio', name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip(`m-${id}`)], ...extra }) as MusicTrack

function section(tracks: MusicTrack[]): MusicSection {
  return { ...emptyMusicSection(), tracks }
}

test('measures peak and mean from decoded rms, including clip gain; undecoded tracks get null levels', () => {
  const decoded = new Map([['m-a', { sampleRate: 48000, hopSize: 1024, rms: [-30, -12, -20, -40, -40] }]])
  const m = measureTracks(section([track('a'), track('b')]), decoded)
  assert.equal(m.length, 2)
  assert.equal(m[0]!.peakDb, -12)
  assert.ok(m[0]!.rmsDb! < -12 && m[0]!.rmsDb! > -40)
  assert.equal(m[1]!.peakDb, null)
  assert.equal(measuredCount(m), 1)
})

test('locked and clip-less tracks are left out; bands are averaged', () => {
  const decoded = new Map([['m-a', { sampleRate: 48000, hopSize: 1024, rms: [-20, -20], bands: [[-10, -20], [-30, -30]] }]])
  const m = measureTracks(section([track('a'), track('l', { locked: true }), track('e', { clips: [] })]), decoded)
  assert.deepEqual(m.map((x) => x.trackId), ['a'])
  assert.deepEqual(m[0]!.bandsDb, [-15, -30])
})
