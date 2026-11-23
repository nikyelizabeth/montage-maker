import test from 'node:test'
import assert from 'node:assert/strict'
import { syncGroup, applySyncReport, type SyncMeta } from '../src/shared/oplayer/multicamSync'
import { addAngle, addGroup } from '../src/shared/oplayer/multicam'
import { FPS } from '../src/shared/music/timebase'
import type { MulticamGroup } from '../src/shared/montage/model'

function group(n = 2): MulticamGroup {
  let g = addGroup(undefined, 'Show')!.groups
  for (let i = 0; i < n; i++) g = addAngle(g, 'mc1', `src${i}`)!.groups
  return g[0]!
}
const meta = (tc: string | null, o: Partial<SyncMeta> = {}): SyncMeta => ({ startTc: tc, fps: FPS['25'], durationSec: 60, ...o })

function bursts(n: number, seed: number): Float32Array {
  let s = seed
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1
  const x = new Float32Array(n)
  let amp = 0
  for (let i = 0; i < n; i++) {
    if (i % 480 === 0) amp = Math.abs(rnd()) ** 2
    x[i] = rnd() * amp
  }
  return x
}

test('timecode: angle that started 2 s earlier gets offset +2 (MC-model convention)', () => {
  const g = group()
  const rep = syncGroup(g, { sources: new Map([['src0', meta('10:00:02:00')], ['src1', meta('10:00:00:00')]]) })
  assert.equal(rep.state, 'ok')
  assert.equal(rep.results[0]!.status, 'reference')
  assert.equal(rep.results[1]!.method, 'timecode')
  assert.equal(rep.results[1]!.offset, 2)
  const next = applySyncReport([g], rep)!
  assert.equal(next[0]!.angles[1]!.offset, 2)
  assert.equal(next[0]!.angles[0]!.offset, 0)
})

test('timecode: later-starting angle gets a negative offset', () => {
  const rep = syncGroup(group(), { sources: new Map([['src0', meta('10:00:00:00')], ['src1', meta('10:00:01:00')]]) })
  assert.equal(rep.results[1]!.offset, -1)
})

test('missing timecode and no audio is an explicit partial, offset unchanged', () => {
  const g = group()
  const rep = syncGroup(g, { sources: new Map([['src0', meta('10:00:00:00')], ['src1', meta(null)]]) })
  assert.equal(rep.state, 'failed')
  assert.equal(rep.results[1]!.status, 'missing')
  assert.equal(rep.results[1]!.offset, null)
  assert.equal(applySyncReport([g], rep)![0]!.angles[1]!.offset, 0)
})

test('three angles: one aligns, one is missing -> partial; only the aligned offset is written', () => {
  const g = group(3)
  const rep = syncGroup(g, { sources: new Map([['src0', meta('10:00:00:00')], ['src1', meta('09:59:59:00')], ['src2', meta(null)]]) })
  assert.equal(rep.state, 'partial')
  const next = applySyncReport([g], rep)![0]!
  assert.equal(next.angles[1]!.offset, 1)
  assert.equal(next.angles[2]!.offset, 0)
})

test('timecode with no overlap is a mismatch and does not fall back to audio', () => {
  const sr = 8000
  const a = bursts(sr * 12, 7)
  const rep = syncGroup(group(), {
    sources: new Map([['src0', meta('10:00:00:00')], ['src1', meta('12:00:00:00')]]),
    audio: () => ({ samples: a, sampleRate: sr })
  })
  assert.equal(rep.results[1]!.status, 'mismatch')
  assert.equal(rep.results[1]!.method, 'timecode')
  assert.equal(rep.results[1]!.offset, null)
})

test('audio correlation recovers a known offset within tolerance (no timecode)', () => {
  const sr = 8000
  const ref = bursts(sr * 12, 7)
  const delay = Math.round(0.75 * sr)
  const ang = new Float32Array(ref.length)
  for (let i = delay; i < ang.length; i++) ang[i] = ref[i - delay]!
  const audio = (id: string) => ({ samples: id === 'src0' ? ref : ang, sampleRate: sr })
  const rep = syncGroup(group(), { sources: new Map([['src0', meta(null)], ['src1', meta(null)]]), audio, maxLagSec: 2, step: 16 })
  assert.equal(rep.state, 'ok')
  assert.equal(rep.results[1]!.method, 'waveform')
  assert.ok(Math.abs(rep.results[1]!.offset! - 0.75) < 16 / sr + 1e-9, String(rep.results[1]!.offset))
})

test('silent or unrelated audio is refused, never a silent wrong lock', () => {
  const sr = 8000
  const sources = new Map([['src0', meta(null)], ['src1', meta(null)]])
  const silent = syncGroup(group(), { sources, audio: (id) => ({ samples: id === 'src0' ? bursts(sr * 12, 7) : new Float32Array(sr * 12), sampleRate: sr }), maxLagSec: 2, step: 16 })
  assert.notEqual(silent.results[1]!.status, 'matched')
  assert.equal(silent.results[1]!.offset, null)
  const other = syncGroup(group(), { sources, audio: (id) => ({ samples: bursts(sr * 12, id === 'src0' ? 1 : 99), sampleRate: sr }), maxLagSec: 2, step: 16 })
  assert.notEqual(other.results[1]!.status, 'matched')
})

test('empty group and the explicit reference choice', () => {
  const empty = addGroup(undefined)!.groups[0]!
  assert.equal(syncGroup(empty, { sources: new Map() }).state, 'failed')
  const g = group()
  const rep = syncGroup({ ...g, referenceAudioAngleId: 'a2' }, { sources: new Map([['src0', meta('10:00:00:00')], ['src1', meta('10:00:00:00')]]) })
  assert.equal(rep.referenceAngleId, 'a2')
  assert.equal(rep.results[1]!.status, 'reference')
})
