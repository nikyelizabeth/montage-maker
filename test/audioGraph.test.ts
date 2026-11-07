import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_CLIPS_PER_TRACK,
  MAX_TRACKS,
  buildGraphDescription,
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
    { type: 'transport', id: 1, action: 'locate', position: -1 },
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
