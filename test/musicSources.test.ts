import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sectionRefs } from '../src/shared/audioPlayback'
import { applyMusicCommand, emptyMusicSection, missingMusicClips, readMusic, type MusicCommand, type MusicSource } from '../src/shared/music/model'
import { clipVisible, waveformColumns } from '../src/shared/music/waveform'

const src: MusicSource = { id: 's1', ref: 'C:\\a\\x.wav', name: 'x.wav', duration: 2, channels: 2, sampleRate: 44100 }
const base = (): unknown => {
  const r = applyMusicCommand(undefined, { op: 'addTrack', id: 't1', name: 'Audio 1' })
  assert.ok(r.ok)
  return r.section
}
const add: MusicCommand = { op: 'addClip', trackId: 't1', source: src, clip: { id: 'c1', media: { kind: 'music', id: 's1' }, length: 96000, start: 0 } }

test('addClip with a source stores the source in the music section and survives a JSON round trip', () => {
  const r = applyMusicCommand(base(), add)
  assert.ok(r.ok)
  assert.deepEqual(r.section.sources, [src])
  const again = readMusic(JSON.parse(JSON.stringify(r.section)))
  assert.equal(again.status, 'ok')
  assert.deepEqual(sectionRefs((again as { section: Parameters<typeof sectionRefs>[0] }).section), { 'music:s1': src.ref })
})

test('old sections without sources load unchanged and gain no sources key', () => {
  const old = base()
  const read = readMusic(old)
  assert.equal(read.status, 'ok')
  assert.equal('sources' in (read as { section: object }).section, false)
})

test('a music clip needs its source; the same source is not added twice', () => {
  const noSource = applyMusicCommand(base(), { ...add, source: undefined })
  assert.equal(noSource.ok, false)
  const one = applyMusicCommand(base(), add)
  assert.ok(one.ok)
  const two = applyMusicCommand(one.section, { ...add, clip: { ...add.clip, id: 'c2', start: 96000 } } as MusicCommand)
  assert.ok(two.ok)
  assert.equal(two.section.sources!.length, 1)
})

test('invalid sources are refused by the section check, with caps', () => {
  const s = emptyMusicSection() as unknown as Record<string, unknown>
  assert.equal(readMusic({ ...s, sources: [{ ...src, ref: '' }] }).status, 'corrupt')
  assert.equal(readMusic({ ...s, sources: [{ ...src, channels: 99 }] }).status, 'corrupt')
  assert.equal(readMusic({ ...s, sources: [src, src] }).status, 'corrupt')
  assert.equal(readMusic({ ...s, sources: 'x' }).status, 'corrupt')
  assert.equal(readMusic({ ...s, sources: new Array(5000).fill(0) }).status, 'corrupt')
})

test('missing music clips: dangling source and unavailable file', () => {
  const r = applyMusicCommand(base(), add)
  assert.ok(r.ok)
  const none = { project: new Set<string>(), library: null }
  assert.deepEqual(missingMusicClips(r.section, none), [])
  assert.equal(missingMusicClips(r.section, { ...none, music: new Set() }).length, 1)
  assert.equal(missingMusicClips({ ...r.section, sources: [] }, none).length, 1)
})

test('waveform columns and visibility', () => {
  const data = Int16Array.from([-32767, 16384, -100, 100, 0, 0, 0, 0])
  const cols = waveformColumns(data, 256, 0, 512, 2)
  assert.equal(cols.length, 2)
  assert.ok(cols[0]!.min <= -0.99 && cols[0]!.max >= 0.49)
  assert.deepEqual(cols[1], { min: 0, max: 0 })
  assert.equal(clipVisible(0, 10, 100), true)
  assert.equal(clipVisible(100, 10, 100), false)
})
