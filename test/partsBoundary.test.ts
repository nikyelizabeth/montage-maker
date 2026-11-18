import { test } from 'node:test'
import assert from 'node:assert/strict'
import { partSamples } from '../src/shared/parts'
import { fpsToRational, framesToSamples } from '../src/shared/music/timebase'

// ARCH-3 audio threshold: preview vs export offset within 1 ms (docs/benchmarks/parity-results.md).
const ARCH3_AUDIO_MS = 1

test('partSamples Math.round is within one sample of the exact framesToSamples (ARCH-3 1 ms threshold)', () => {
  for (const rate of [44100, 48000]) {
    const r = fpsToRational(29.97)!
    // Rational rate passed as a number, so only the rounding (round vs ceil) is measured; float drift is measured below.
    const fps = r.num / r.den
    let worst = 0
    // 2e5 frames is about 1h51m at 29.97.
    for (let f = 0; f <= 200000; f++) {
      const { s0 } = partSamples(f, f + 1, 0, fps, rate)
      const exact = framesToSamples(f, rate, r)
      worst = Math.max(worst, Math.abs(s0 - exact))
    }
    const worstMs = (worst / rate) * 1000
    console.log(`MEASURE rate=${rate} fps=29.97 round-vs-exact worst=${worst} sample(s) = ${worstMs.toFixed(4)} ms`)
    assert.ok(worst <= 1, `rate ${rate}: ${worst} samples`)
    assert.ok(worstMs < ARCH3_AUDIO_MS, `rate ${rate}: ${worstMs} ms`)
  }
})

test('partSamples given the float 29.97 stays within one sample of the rational frame grid (no drift)', () => {
  // The float 29.97 is about 1e-6 slow; partSamples takes the rational rate itself, so the float input must not drift.
  for (const rate of [44100, 48000]) {
    const r = fpsToRational(29.97)!
    let worst = 0
    for (let f = 0; f <= 200000; f++) {
      const { s0, s1 } = partSamples(f, f + 1, 0, 29.97, rate)
      worst = Math.max(worst, Math.abs(s0 - framesToSamples(f, rate, r)), Math.abs(s1 - framesToSamples(f + 1, rate, r)))
    }
    const worstMs = (worst / rate) * 1000
    console.log(`MEASURE rate=${rate} float-fps partSamples worst=${worst} sample(s) = ${worstMs.toFixed(4)} ms over 200000 frames`)
    assert.ok(worst <= 1, `rate ${rate}: ${worst} samples`)
    assert.ok(worstMs < ARCH3_AUDIO_MS, `rate ${rate}: ${worstMs} ms`)
  }
})
