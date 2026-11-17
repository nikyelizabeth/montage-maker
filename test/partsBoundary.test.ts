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

test('measure float fps drift of partSamples against the rational frame grid at 29.97 (report only)', () => {
  const rate = 48000
  const fps = 29.97
  const r = fpsToRational(fps)!
  let firstOver = -1
  let worstMs = 0
  for (let f = 0; f <= 200000; f++) {
    const { s0 } = partSamples(f, f + 1, 0, fps, rate)
    const exact = framesToSamples(f, rate, r)
    const ms = (Math.abs(s0 - exact) / rate) * 1000
    worstMs = Math.max(worstMs, ms)
    if (firstOver < 0 && ms >= ARCH3_AUDIO_MS) firstOver = f
  }
  console.log(`MEASURE float-fps partSamples drift at 48k: worst ${worstMs.toFixed(3)} ms over 200000 frames; first frame >= 1 ms: ${firstOver}`)
  assert.ok(worstMs > 0)
})
