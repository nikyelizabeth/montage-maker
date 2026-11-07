import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection, type MusicSource } from '../src/shared/music/model'
import { sectionRefs, sectionToGraph } from '../src/shared/audioPlayback'
import { arrangementEnd } from '../src/shared/audioRender'
import { serializeGraph } from '../src/shared/audioGraph'

const src: MusicSource = { id: 's1', ref: 'C:\\a\\x.wav', name: 'x.wav', duration: 2, channels: 2, sampleRate: 44100 }
const ok = (raw: unknown, cmd: MusicCommand): unknown => {
  const r = applyMusicCommand(raw, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
const sectionOf = (raw: unknown): MusicSection => {
  const r = readMusic(raw)
  if (r.status !== 'ok') assert.fail(`music did not read as ok: ${r.status}`)
  return r.section
}
const plainTrack = (): unknown => {
  const raw = ok(undefined, { op: 'addTrack', id: 't1', name: 'Audio 1' })
  return ok(raw, { op: 'addClip', trackId: 't1', source: src, clip: { id: 'c0', media: { kind: 'music', id: 's1' }, length: 96000, start: 0 } })
}
const withTakes = (): unknown => ok(plainTrack(), { op: 'addTakes', trackId: 't1', laneId: 'lane1', takes: [
  { id: 'A', sourceId: 's1', start: 0, length: 1000 },
  { id: 'B', sourceId: 's1', start: 0, length: 1000 }
] })
const comped = (): unknown => ok(withTakes(), { op: 'setComp', trackId: 't1', id: 'comp1', picks: [{ takeId: 'A', start: 0, end: 500 }, { takeId: 'B', start: 500, end: 1000 }], fadeLength: 64, fadeCurve: 'equalPower' })
const handles: Record<string, number> = { 'music:s1': 7 }

test('a section without a comp gives the same graph JSON whether or not takes exist', () => {
  const a = sectionToGraph(sectionOf(plainTrack()), (k) => handles[k])
  const b = sectionToGraph(sectionOf(withTakes()), (k) => handles[k])
  assert.ok(a.ok && b.ok)
  if (!a.ok || !b.ok) return
  assert.equal(serializeGraph(b.value), serializeGraph(a.value))
  assert.equal(a.value.tracks[0]!.clips!.length, 1)
  assert.equal(a.value.tracks[0]!.clips![0]!.id, 'c0')
})

test('a track with a comp plays the comp clips (overlap with crossfade), not its own clips', () => {
  const g = sectionToGraph(sectionOf(comped()), (k) => handles[k])
  assert.ok(g.ok)
  if (!g.ok) return
  const clips = g.value.tracks[0]!.clips!
  assert.deepEqual(clips.map((c) => c.id), ['comp1:0', 'comp1:1'])
  const [first, second] = clips
  assert.equal(first!.source.handle, 7)
  assert.equal(first!.source.fadeOutShape, 'equalPower')
  assert.equal(first!.start + first!.length, 500 + 32) // outgoing clip runs to the end of the window
  assert.equal(second!.start, 500 - 32) // incoming clip starts at the window start
  assert.equal(second!.source.fadeIn, 32)
  assert.equal(second!.source.offset, 500 - 32)
})

test('render length covers a comp region past the last clip; an empty comp keeps the track clips', () => {
  const raw = ok(withTakes(), { op: 'setComp', trackId: 't1', id: 'comp1', picks: [{ takeId: 'A', start: 0, end: 1000 }], fadeLength: 0, fadeCurve: 'linear' })
  const s = sectionOf(raw)
  s.tracks[0]!.clips = [{ ...s.tracks[0]!.clips![0]!, length: 100 }]
  assert.equal(arrangementEnd(s), 1000)
  assert.equal(arrangementEnd({ ...s, comps: [] }), 100)
  const empty = { ...s, comps: [{ ...s.comps![0]!, regions: [] }] }
  const g = sectionToGraph(empty, (k) => handles[k])
  assert.ok(g.ok)
  if (g.ok) assert.deepEqual(g.value.tracks[0]!.clips!.map((c) => c.id), ['c0'])
})

test('comp take sources are in the refs, and a take without a loaded handle is silent', () => {
  const s = sectionOf(comped())
  assert.deepEqual(sectionRefs(s), { 'music:s1': src.ref })
  const g = sectionToGraph(s, () => undefined)
  assert.ok(g.ok)
  if (g.ok) assert.equal(g.value.tracks[0]!.clips!.length, 0)
})
