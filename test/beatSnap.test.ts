import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectBeatStructure, detectTempo } from '../src/shared/music/musicDetect'
import { addBeat, moveBeat, nearestSorted, removeBeat, setDownbeatAt, snapSample, snapTargets, type BeatOverlay } from '../src/shared/music/beatSnap'

/** Synthetic fixture: 120 bpm clicks, every 4th click (starting at beat `accentPhase`) three times louder. */
const SR = 48000
function accented(bpm: number, bars: number, accentPhase: number): { x: Float32Array; truthDown: number[] } {
  const period = (60 / bpm) * SR
  const n = bars * 4
  const x = new Float32Array(Math.ceil(n * period))
  const truthDown: number[] = []
  const len = Math.round(0.04 * SR)
  for (let k = 0; k < n; k++) {
    const start = Math.round(k * period)
    const loud = k % 4 === accentPhase
    if (loud) truthDown.push(start)
    const gain = loud ? 0.9 : 0.25
    for (let i = 0; i < len && start + i < x.length; i++) {
      const t = i / SR
      x[start + i] += gain * Math.exp(-i / (0.006 * SR)) * (Math.sin(2 * Math.PI * 900 * t) + 0.5 * Math.sin(2 * Math.PI * 1800 * t))
    }
  }
  return { x, truthDown }
}

for (const phase of [0, 2]) {
  test(`detectBeatStructure finds accented downbeats (phase ${phase}) and onsets`, () => {
    const { x, truthDown } = accented(120, 12, phase)
    const tempo = detectTempo(x, SR)
    assert.ok(tempo, 'tempo detected')
    const s = detectBeatStructure(x, SR, tempo.beats, 4)
    assert.equal(s.beatsPerBar, 4)
    assert.ok(s.onsets.length >= 40, `onsets ${s.onsets.length}`)
    assert.ok(s.downbeats.length >= 10, `downbeats ${s.downbeats.length}`)
    const tol = Math.round(0.025 * SR)
    const hit = truthDown.filter((t) => s.downbeats.some((d) => Math.abs(d - t) <= tol)).length
    console.log(`downbeats phase ${phase}: ${hit}/${truthDown.length} within 25 ms, confidence ${s.downbeatConfidence}`)
    assert.ok(hit / truthDown.length >= 0.9)
    assert.ok(s.downbeatConfidence > 0.15)
  })
}

test('an unaccented click track has lower downbeat confidence than an accented one', () => {
  const flat = accented(120, 12, 0).x
  // Make every click equal: rebuild with accent gain applied to all beats.
  const period = (60 / 120) * SR
  const len = Math.round(0.04 * SR)
  flat.fill(0)
  for (let k = 0; k < 48; k++) {
    const start = Math.round(k * period)
    for (let i = 0; i < len && start + i < flat.length; i++) {
      const t = i / SR
      flat[start + i] += 0.5 * Math.exp(-i / (0.006 * SR)) * (Math.sin(2 * Math.PI * 900 * t) + 0.5 * Math.sin(2 * Math.PI * 1800 * t))
    }
  }
  const tf = detectTempo(flat, SR)
  assert.ok(tf)
  const f = detectBeatStructure(flat, SR, tf.beats, 4)
  assert.ok(f.downbeatConfidence < 0.15, `flat confidence ${f.downbeatConfidence}`)
})

test('detectBeatStructure without beats returns onsets only', () => {
  const { x } = accented(120, 4, 0)
  const s = detectBeatStructure(x, SR, null)
  assert.ok(s.onsets.length > 0)
  assert.deepEqual(s.downbeats, [])
  assert.equal(s.downbeatConfidence, 0)
})

const ov: BeatOverlay = { beats: [0, 100, 200, 300, 400, 500, 600, 700, 800], downbeats: [0, 400, 800], onsets: [5, 130, 410], beatsPerBar: 4 }

test('nearestSorted and snapSample units', () => {
  assert.equal(nearestSorted([], 5), null)
  assert.equal(nearestSorted([10, 20, 30], 26), 30)
  assert.equal(nearestSorted([10, 20, 30], 14), 10)
  assert.equal(snapSample(ov, 'off', 137), 137)
  assert.equal(snapSample(ov, 'beat', 137), 100)
  assert.equal(snapSample(ov, 'beat', 160), 200)
  assert.equal(snapSample(ov, 'bar', 530), 400)
  assert.equal(snapSample(ov, 'onset', 120), 130)
  assert.equal(snapSample(ov, 'beat', 137, 20), 137, 'outside tolerance stays')
  assert.equal(snapSample(ov, 'beat', 110, 20), 100)
  assert.deepEqual(snapTargets(ov, 'half-bar'), [0, 200, 400, 600, 800])
  assert.deepEqual(snapTargets({ ...ov, downbeats: [] }, 'bar'), [0, 400, 800], 'bar falls back to every beatsPerBar beats')
})

test('manual correction edits keep the list sorted and valid', () => {
  assert.deepEqual(moveBeat([0, 100, 200], 1, 150), [0, 150, 200])
  assert.deepEqual(moveBeat([0, 100, 200], 1, 500), [0, 199, 200], 'clamped below the next beat')
  assert.deepEqual(moveBeat([0, 100, 200], 9, 5), [0, 100, 200])
  assert.deepEqual(addBeat([0, 200], 100), [0, 100, 200])
  assert.deepEqual(addBeat([0, 200], 200), [0, 200])
  assert.deepEqual(removeBeat([0, 100, 200], 1), [0, 200])
  assert.deepEqual(setDownbeatAt(ov.beats, 1, 4), [100, 500])
  assert.deepEqual(setDownbeatAt(ov.beats, 5, 4), [100, 500], 'also goes backwards')
})
