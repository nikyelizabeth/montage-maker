import test from 'node:test'
import assert from 'node:assert/strict'
import { matchByStartTime, correlateWaveforms, judgeWaveform, type SyncSource } from '../src/shared/ingest/sync'
import { FPS } from '../src/shared/music/timebase'

const cam = (o: Partial<SyncSource> = {}): SyncSource => ({ id: 'v1', name: 'A001.mov', reel: 'A001', startTc: '10:00:00:00', fps: FPS['25'], durationSec: 30, ...o })
const rec = (id: string, tc: string | null, o: Partial<SyncSource> = {}): SyncSource => ({ id, name: id + '.wav', startTc: tc, fps: FPS['25'], durationSec: 60, ...o })

test('timecode: matching and offset', () => {
  const r = matchByStartTime(cam(), [rec('r1', '10:00:00:00')], 'timecode')
  assert.equal(r.status, 'matched'); assert.equal(r.offsetSec, 0)
  const o = matchByStartTime(cam(), [rec('r1', '09:59:58:00')], 'timecode')
  assert.equal(o.status, 'matched'); assert.equal(o.offsetSec, -2)
})

test('timecode: missing TC and no overlap', () => {
  assert.equal(matchByStartTime(cam({ startTc: null }), [rec('r1', '10:00:00:00')], 'timecode').status, 'missing')
  assert.equal(matchByStartTime(cam(), [rec('r1', null)], 'timecode').status, 'missing')
  assert.equal(matchByStartTime(cam(), [rec('r1', '12:00:00:00')], 'timecode').status, 'mismatch')
})

test('timecode: duplicate reels are ambiguous, never first-wins; reel narrows', () => {
  const a = matchByStartTime(cam(), [rec('r1', '10:00:00:00'), rec('r2', '10:00:05:00')], 'timecode')
  assert.equal(a.status, 'ambiguous'); assert.deepEqual(a.candidates, ['r1', 'r2'])
  assert.equal(a.audioId, null)
  const n = matchByStartTime(cam(), [rec('r1', '10:00:00:00', { reel: 'B002' }), rec('r2', '10:00:05:00', { reel: 'A001' })], 'timecode')
  assert.equal(n.status, 'matched'); assert.equal(n.audioId, 'r2')
})

test('BWF: match, take mismatch, ambiguity narrowed by scene/take', () => {
  const sr = 48000
  const v = cam({ bwf: { timeReferenceSamples: 100 * sr, sampleRate: sr, scene: '4', take: '2' } })
  const good = rec('r1', null, { bwf: { timeReferenceSamples: 99 * sr, sampleRate: sr, scene: '4', take: '2' } })
  const m = matchByStartTime(v, [good], 'bwf')
  assert.equal(m.status, 'matched'); assert.equal(m.offsetSec, -1)
  const wrong = rec('r2', null, { bwf: { timeReferenceSamples: 100 * sr, sampleRate: sr, scene: '4', take: '3' } })
  assert.equal(matchByStartTime(v, [wrong], 'bwf').status, 'mismatch')
  const both = matchByStartTime(v, [wrong, good], 'bwf')
  assert.equal(both.status, 'matched'); assert.equal(both.audioId, 'r1')
  const same = matchByStartTime(v, [good, { ...good, id: 'r3' }], 'bwf')
  assert.equal(same.status, 'ambiguous')
})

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

test('waveform: recovers a known delay', () => {
  const sr = 8000
  const a = bursts(sr * 12, 7)
  const delay = Math.round(0.75 * sr)
  const b = new Float32Array(a.length)
  for (let i = delay; i < b.length; i++) b[i] = a[i - delay]!
  const c = correlateWaveforms(a, b, sr, 2, 16)
  const r = judgeWaveform(cam(), rec('r1', null), c, sr)
  assert.equal(r.status, 'matched')
  assert.ok(Math.abs(r.offsetSec! - 0.75) < 16 / sr + 1e-9, String(r.offsetSec))
})

test('waveform: unrelated audio is refused; repetitive audio is ambiguous', () => {
  const sr = 8000
  const u = judgeWaveform(cam(), rec('r1', null), correlateWaveforms(bursts(sr * 12, 1), bursts(sr * 12, 99), sr, 2, 16), sr)
  assert.notEqual(u.status, 'matched')
  const tone = new Float32Array(sr * 12)
  for (let i = 0; i < tone.length; i++) tone[i] = (Math.floor(i / 2000) % 2 ? 1 : 0.1) * Math.sin(i / 3)
  const p = judgeWaveform(cam(), rec('r1', null), correlateWaveforms(tone, tone, sr, 2, 16), sr)
  assert.equal(p.status, 'ambiguous')
})
