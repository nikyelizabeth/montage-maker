import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  appendStep, applyOfflineOp, historyLength, historyProblem, moveStep, offlineOpProblem, removeStep, renderHistory, setStepEnabled, updateStep,
  type OfflineStep
} from '../src/shared/music/offlineProcess'

const SR = 8000
const sine = (n: number, hz = 440, amp = 0.5, dc = 0): Float32Array => Float32Array.from({ length: n }, (_, i) => dc + amp * Math.sin((2 * Math.PI * hz * i) / SR))
const peak = (c: Float32Array): number => c.reduce((p, v) => Math.max(p, Math.abs(v)), 0)

test('normalize reaches the target peak and keeps channel balance', () => {
  const l = sine(1000, 440, 0.25)
  const r = sine(1000, 440, 0.125)
  const [nl, nr] = applyOfflineOp([l, r], SR, { type: 'normalize', peakDb: -1 })
  assert.ok(Math.abs(peak(nl!) - Math.pow(10, -1 / 20)) < 1e-5)
  assert.ok(Math.abs(peak(nr!) / peak(nl!) - 0.5) < 1e-5)
  assert.equal(peak(l), 0.25) // original untouched
})

test('normalize of silence stays silent', () => {
  const [o] = applyOfflineOp([new Float32Array(100)], SR, { type: 'normalize', peakDb: 0 })
  assert.equal(peak(o!), 0)
})

test('gain, reverse, dc removal, silence', () => {
  const x = Float32Array.from([0.1, 0.2, 0.3, 0.4])
  assert.ok(Math.abs(applyOfflineOp([x], SR, { type: 'gain', db: 6.0206 })[0]![0]! - 0.2) < 1e-4)
  assert.deepEqual(Array.from(applyOfflineOp([x], SR, { type: 'reverse' })[0]!), [Float32Array.from([0.4])[0], Float32Array.from([0.3])[0], Float32Array.from([0.2])[0], Float32Array.from([0.1])[0]])
  const d = applyOfflineOp([sine(8000, 100, 0.3, 0.2)], SR, { type: 'dcRemove' })[0]!
  assert.ok(Math.abs(d.reduce((s, v) => s + v, 0) / d.length) < 1e-5)
  const s = applyOfflineOp([Float32Array.from([1, 1, 1, 1])], SR, { type: 'silence', start: 1, end: 3 })[0]!
  assert.deepEqual(Array.from(s), [1, 0, 0, 1])
})

test('fades shape the ends and leave the middle alone', () => {
  const ones = Float32Array.from({ length: 100 }, () => 1)
  const fi = applyOfflineOp([ones], SR, { type: 'fadeIn', samples: 10, shape: 'linear' })[0]!
  assert.equal(fi[0], 0)
  assert.ok(fi[5]! > 0.4 && fi[5]! < 0.6)
  assert.equal(fi[50], 1)
  const fo = applyOfflineOp([ones], SR, { type: 'fadeOut', samples: 10, shape: 'equalPower' })[0]!
  assert.equal(fo[99], 0)
  assert.equal(fo[50], 1)
  // longer than the audio: clamps, no crash
  assert.equal(applyOfflineOp([ones], SR, { type: 'fadeIn', samples: 1000, shape: 'linear' })[0]!.length, 100)
})

test('time stretch changes the length, pitch shift keeps it (E9 engine)', () => {
  const x = sine(SR, 440)
  const st = applyOfflineOp([x], SR, { type: 'timeStretch', ratio: 1.5, quality: 'draft' })[0]!
  assert.equal(st.length, Math.round(SR * 1.5))
  const ps = applyOfflineOp([x], SR, { type: 'pitchShift', semitones: 5, quality: 'draft' })[0]!
  assert.equal(ps.length, SR)
  assert.ok(peak(ps) > 0.1)
})

test('rendering is deterministic and equals the step-by-step result (parity)', () => {
  const x = sine(4000, 300, 0.4, 0.1)
  const h: OfflineStep[] = [
    { id: 'a', enabled: true, op: { type: 'dcRemove' } },
    { id: 'b', enabled: true, op: { type: 'timeStretch', ratio: 0.8, quality: 'draft' } },
    { id: 'c', enabled: true, op: { type: 'normalize', peakDb: -3 } }
  ]
  const r1 = renderHistory([x], SR, h)[0]!
  const r2 = renderHistory([x], SR, h)[0]!
  assert.deepEqual(Array.from(r1), Array.from(r2))
  let cur = [x]
  for (const s of h) cur = applyOfflineOp(cur, SR, s.op)
  assert.deepEqual(Array.from(cur[0]!), Array.from(r1))
  assert.equal(r1.length, historyLength(x.length, h))
})

test('disabled steps are skipped; history edits are pure and re-editable', () => {
  const x = Float32Array.from([0.5, -0.5, 0.25, -0.25])
  let h = appendStep([], 'g', { type: 'gain', db: -6 })
  assert.ok(h.ok)
  const base = h.history
  const h2 = appendStep(base, 'r', { type: 'reverse' })
  assert.ok(h2.ok)
  assert.equal(base.length, 1) // input list not mutated
  const off = setStepEnabled(h2.history, 'r', false)
  assert.ok(off.ok)
  const noRev = renderHistory([x], SR, off.history)[0]!
  assert.ok(noRev[0]! > 0 && Math.abs(noRev[0]! - 0.5 * Math.pow(10, -6 / 20)) < 1e-6)
  const on = setStepEnabled(off.history, 'r', true)
  assert.ok(on.ok)
  assert.ok(renderHistory([x], SR, on.history)[0]![0]! < 0)
  const upd = updateStep(on.history, 'g', { type: 'gain', db: 0 })
  assert.ok(upd.ok)
  assert.ok(Math.abs(renderHistory([x], SR, upd.history)[0]![0]! - -0.25) < 1e-6)
  const mv = moveStep(upd.history, 'r', 0)
  assert.ok(mv.ok && mv.history[0]!.id === 'r')
  const rm = removeStep(mv.history, 'r')
  assert.ok(rm.ok && rm.history.length === 1)
  assert.deepEqual(Array.from(renderHistory([x], SR, [])[0]!), Array.from(x))
})

test('validation refuses bad input', () => {
  assert.ok(offlineOpProblem({ type: 'gain', db: 99 }))
  assert.ok(offlineOpProblem({ type: 'timeStretch', ratio: 10, quality: 'normal' }))
  assert.ok(offlineOpProblem({ type: 'pitchShift', semitones: 1, quality: 'ultra' }))
  assert.ok(offlineOpProblem({ type: 'silence', start: 5, end: 5 }))
  assert.ok(offlineOpProblem({ type: 'nope' }))
  assert.equal(offlineOpProblem({ type: 'reverse' }), null)
  assert.ok(historyProblem([{ id: 'a', enabled: true, op: { type: 'reverse' } }, { id: 'a', enabled: true, op: { type: 'reverse' } }]))
  assert.ok(historyProblem(Array.from({ length: 33 }, (_, i) => ({ id: `s${i}`, enabled: true, op: { type: 'reverse' } }))))
  assert.equal(appendStep([], 'x', { type: 'gain', db: 50 }).ok, false)
  assert.throws(() => applyOfflineOp([new Float32Array(3), new Float32Array(4)], SR, { type: 'reverse' }))
})
