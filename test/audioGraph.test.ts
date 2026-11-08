import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_CLIPS_PER_TRACK,
  MAX_TRACKS,
  buildGraphDescription,
  compToClips,
  serializeGraph,
  validateGraphDescription,
  type MusicSectionInput
} from '../src/shared/audioGraph'
import { validateRequest } from '../src/shared/audioProtocol'

const section = (): MusicSectionInput => ({
  sampleRate: 48000,
  masterGain: 0.9,
  tracks: [
    {
      id: 'drums',
      gain: 0.8,
      pan: -0.25,
      clips: [
        { id: 'c2', startSample: 48000, lengthSamples: 24000, source: { kind: 'sine', freq: 220, amp: 0.4 } },
        { id: 'c1', startSample: 0, lengthSamples: 48000, source: { kind: 'click', amp: 0.9 } }
      ]
    },
    { id: 'bass', mute: true, clips: [{ id: 'b1', startSample: 10, lengthSamples: 100, source: { kind: 'dc', amp: 0.1 } }] }
  ]
})

test('graph description: deterministic JSON from a music section', () => {
  const a = buildGraphDescription(section())
  const b = buildGraphDescription(section())
  assert.ok(a.ok && b.ok)
  if (!a.ok || !b.ok) return
  assert.equal(serializeGraph(a.value), serializeGraph(b.value))
  assert.equal(
    serializeGraph(a.value),
    '{"master":0.9,"tracks":[{"id":"drums","gain":0.8,"pan":-0.25,"mute":false,"solo":false,"clips":[' +
      '{"id":"c1","start":0,"length":48000,"source":{"kind":"click","freq":440,"amp":0.9}},' +
      '{"id":"c2","start":48000,"length":24000,"source":{"kind":"sine","freq":220,"amp":0.4}}]},' +
      '{"id":"bass","gain":1,"pan":0,"mute":true,"solo":false,"clips":[{"id":"b1","start":10,"length":100,"source":{"kind":"dc","freq":440,"amp":0.1}}]}]}'
  )
  // clip input order does not matter, track order does (it is the mix order)
  const s = section()
  s.tracks[0]!.clips.reverse()
  const c = buildGraphDescription(s)
  assert.ok(c.ok)
  if (c.ok) assert.equal(serializeGraph(c.value), serializeGraph(a.value))
})

test('DAW-CARRY-2b: routing fields validate, serialise only when present, bad ones are refused', () => {
  const ok = validateGraphDescription({
    tracks: [{ id: 'a', outputTo: 'bus', invert: true, folderGain: 0.5, sends: [{ to: 'aux', level: 0.5, post: true }] }, { id: 'bus' }, { id: 'aux', noOutput: false }]
  })
  assert.ok(ok.ok)
  if (ok.ok) assert.ok(serializeGraph(ok.value).includes('"outputTo":"bus"') && serializeGraph(ok.value).includes('"sends":[{"to":"aux","level":0.5,"post":true}]'))
  const plain = validateGraphDescription({ tracks: [{ id: 'a' }] })
  assert.ok(plain.ok)
  if (plain.ok) assert.doesNotMatch(serializeGraph(plain.value), /outputTo|sends|invert|folderGain|noOutput/)
  const bads: unknown[] = [{ id: 'a', outputTo: 3 }, { id: 'a', invert: 'x' }, { id: 'a', folderGain: -1 }, { id: 'a', sends: [{ to: 'b' }] }, { id: 'a', sends: [{ to: 'b', level: 1, extra: 1 }] }, { id: 'a', sends: 'x' }]
  for (const bad of bads) assert.equal(validateGraphDescription({ tracks: [bad] }).ok, false, JSON.stringify(bad))
})

test('DAW-CARRY-3d: a comp maps to overlapping audio clips with crossfades and a valid graph', () => {
  const takes = [
    { id: 't1', sourceId: 's1', sourceStart: 100, start: 1000, length: 9000 },
    { id: 't2', sourceId: 's2', sourceStart: 0, start: 1000, length: 9000 }
  ]
  const comp = {
    id: 'c',
    regions: [
      { takeId: 't1', start: 1000, end: 4000 },
      { takeId: 't2', start: 4000, end: 7000 },
      { takeId: 't1', start: 7000, end: 7500 }
    ],
    fadeLength: 400,
    fadeCurve: 'equalPower' as const
  }
  const handles: Record<string, number> = { s1: 1, s2: 2 }
  const clips = compToClips(takes, comp, (s) => handles[s])
  assert.equal(clips.length, 3)
  // edge 4000: window [3800, 4200); t1 runs to 4200, t2 starts at 3800 reading take-2 source from 2800
  assert.deepEqual([clips[0].startSample, clips[0].lengthSamples, clips[0].source.fadeIn, clips[0].source.fadeOut], [1000, 3200, 0, 200])
  assert.deepEqual([clips[1].startSample, clips[1].source.offset, clips[1].source.fadeIn], [3800, 2800, 200])
  assert.equal(clips[0].startSample + clips[0].lengthSamples, 4200)
  assert.equal(clips[0].source.fadeInShape, 'equalPower')
  // last region (500 long): its lead is capped at half of the previous region's remaining length rule (<= 200 here)
  assert.equal(clips[2].source.offset, 100 + (7000 - 200 - 1000))
  assert.equal(compToClips(takes, comp, (s) => handles[s]).map((c) => JSON.stringify(c)).join(), clips.map((c) => JSON.stringify(c)).join(), 'deterministic')
  const g = buildGraphDescription({ sampleRate: 48000, tracks: [{ id: 'a', clips }] })
  assert.ok(g.ok, 'graph validates')
  // no fade: hard cuts, no overlap
  const hard = compToClips(takes, { ...comp, fadeLength: 0 }, (s) => handles[s])
  assert.deepEqual(hard.map((c) => [c.startSample, c.lengthSamples]), [[1000, 3000], [4000, 3000], [7000, 500]])
  // a take without a handle yields no clip; a take edge shortens the window (take 2 starts at 1000: lead <= 3000, fine; edge at take start: 0)
  assert.equal(compToClips(takes, comp, (s) => (s === 's1' ? 1 : undefined)).length, 2)
  const edge = compToClips(takes, { ...comp, regions: [{ takeId: 't1', start: 1000, end: 2000 }, { takeId: 't2', start: 2000, end: 3000 }] , fadeLength: 4000 }, (s) => handles[s])
  assert.equal(edge[1].source.fadeIn, 500, 'lead is capped at half of the previous region')
})

test('DAW-CARRY-4b: compToClips sorts regions and clamps them to take bounds (offsets never negative)', () => {
  const takes = [{ id: 't1', sourceId: 's1', sourceStart: 50, start: 1000, length: 2000 }]
  const comp = {
    id: 'c',
    regions: [
      { takeId: 't1', start: 2000, end: 5000 }, // runs past the take end (3000)
      { takeId: 't1', start: 500, end: 1500 }, // starts before take.start
      { takeId: 't1', start: 9000, end: 9500 } // wholly outside: dropped
    ],
    fadeLength: 0,
    fadeCurve: 'equalPower' as const
  }
  const clips = compToClips(takes, comp, () => 1)
  assert.deepEqual(clips.map((c) => [c.startSample, c.lengthSamples, c.source.offset]), [[1000, 500, 50], [2000, 1000, 1050]])
  for (const c of clips) assert.ok((c.source.offset ?? -1) >= 0)
  const faded = compToClips(takes, { ...comp, fadeLength: 400 }, () => 1)
  for (const c of faded) {
    const off = c.source.offset ?? -1
    assert.ok(off >= 0 && off + c.lengthSamples <= 50 + 2000)
  }
})

test('graph description: whole-or-nothing validation', () => {
  const ok = { tracks: [{ id: 't', clips: [{ start: 0, length: 10, source: { kind: 'dc' } }] }] }
  assert.ok(validateGraphDescription(ok).ok)
  const rejects: [string, unknown][] = [
    ['gain', { tracks: [{ id: 't', gain: 9 }] }],
    ['pan', { tracks: [{ id: 't', pan: -1.5 }] }],
    ['nan', { tracks: [{ id: 't', gain: NaN }] }],
    ['dup', { tracks: [{ id: 't' }, { id: 't' }] }],
    ['empty id', { tracks: [{ id: '' }] }],
    ['extra field', { tracks: [{ id: 't', volume: 1 }] }],
    ['zero length', { tracks: [{ id: 't', clips: [{ start: 0, length: 0, source: { kind: 'dc' } }] }] }],
    ['fraction start', { tracks: [{ id: 't', clips: [{ start: 0.5, length: 1, source: { kind: 'dc' } }] }] }],
    ['kind', { tracks: [{ id: 't', clips: [{ start: 0, length: 1, source: { kind: 'file' } }] }] }],
    ['master', { master: 5, tracks: [] }],
    ['tracks', { tracks: 'x' }]
  ]
  for (const [name, g] of rejects) assert.equal(validateGraphDescription(g).ok, false, name)
  const many = { tracks: Array.from({ length: MAX_TRACKS + 1 }, (_, i) => ({ id: `t${i}` })) }
  assert.equal(validateGraphDescription(many).ok, false)
  const clips = { tracks: [{ id: 't', clips: Array.from({ length: MAX_CLIPS_PER_TRACK + 1 }, () => ({ start: 0, length: 1, source: { kind: 'dc' } })) }] }
  assert.equal(validateGraphDescription(clips).ok, false)
})

test('protocol: engine requests are range-checked before they are sent', () => {
  const good: unknown[] = [
    { type: 'setGraph', id: 1, graph: { tracks: [{ id: 't' }] } },
    { type: 'transport', id: 2, action: 'play' },
    { type: 'transport', id: 3, action: 'play', atSample: 12345 },
    { type: 'transport', id: 4, action: 'locate', position: 48000 },
    { type: 'transport', id: 5, action: 'loop', start: 0, end: 96000, enabled: true },
    { type: 'setTrack', id: 6, track: 't', gain: 0.5 },
    { type: 'setMaster', id: 7, gain: 1 },
    { type: 'getEngineState', id: 8 },
    { type: 'renderBlocks', id: 9, sampleRate: 48000, frames: 1000, blockSize: 64 }
  ]
  for (const g of good) assert.equal(validateRequest(g).ok, true, JSON.stringify(g))
  const bad: unknown[] = [
    { type: 'transport', id: 1, action: 'rewind' },
    { type: 'transport', id: 1, action: 'locate' },
    { type: 'transport', id: 1, action: 'locate', position: -(2 ** 27) - 1 }, // below the count-in limit (a count-in locate down to -2**27 is valid)
    { type: 'transport', id: 1, action: 'play', position: 5 },
    { type: 'transport', id: 1, action: 'play', atSample: 1.5 },
    { type: 'transport', id: 1, action: 'loop', start: 10, end: 10, enabled: true },
    { type: 'transport', id: 1, action: 'loop', start: 0, end: 10 },
    { type: 'setTrack', id: 1, track: 't' },
    { type: 'setTrack', id: 1, track: 't', gain: 100 },
    { type: 'setTrack', id: 1, track: '', gain: 1 },
    { type: 'setMaster', id: 1, gain: -1 },
    { type: 'setGraph', id: 1, graph: { tracks: [{ id: 't', gain: 9 }] } },
    { type: 'renderBlocks', id: 1, sampleRate: 12345, frames: 10, blockSize: 64 },
    { type: 'renderBlocks', id: 1, sampleRate: 48000, frames: 10, blockSize: 99999 }
  ]
  for (const b of bad) assert.equal(validateRequest(b).ok, false, JSON.stringify(b))
})
