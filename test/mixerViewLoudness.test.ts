import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeLoudness } from '../src/shared/audioProtocol'
import { LOUDNESS_TARGETS, loudnessBridge, sanitizeLoudnessTarget, targetWord } from '../src/shared/mixerViewLoudness'

// Fixtures in the engine's wire shape (MT1 `loudness`), run through the same sanitizer the renderer uses.
const wire = (o: Record<string, unknown>): Record<string, unknown> => ({
  on: true, sampleRate: 48000, oversampling: 4, momentary: null, shortTerm: null, integrated: null, lra: 0, momentaryMax: null,
  shortTermMax: null, truePeakL: null, truePeakR: null, samplePeakL: null, samplePeakR: null, frames: 0, drops: 0, droppedFrames: 0, ...o
})
// Steady 1 kHz sine at -23 LUFS (the native loudness test's case: M = S = I, LRA 0).
const SINE_23 = sanitizeLoudness(wire({ momentary: -23.02, shortTerm: -23.01, integrated: -23.0, lra: 0, truePeakL: -20.0, truePeakR: -20.01, frames: 480000 }))
// A loud master: integrated -12.76, true peak over -1 dBTP on the right.
const LOUD = sanitizeLoudness(wire({ momentary: -10.44, shortTerm: -11.96, integrated: -12.76, lra: 5.33, truePeakL: -1.42, truePeakR: -0.58, frames: 2880000 }))

test('sine fixture at -23 LUFS: readout matches, on target for broadcast, under for streaming', () => {
  assert.ok(SINE_23)
  const b = loudnessBridge(SINE_23, 'broadcast')
  assert.deepEqual(
    { live: b.live, m: b.momentary, s: b.shortTerm, i: b.integrated, lra: b.lra, tp: b.truePeak, d: b.delta, t: b.target, over: b.truePeakOver },
    { live: true, m: '-23.0 LUFS', s: '-23.0 LUFS', i: '-23.0 LUFS', lra: '0.0 LU', tp: '-20.0 dBTP', d: '±0.0 LU', t: 'on', over: false }
  )
  const st = loudnessBridge(SINE_23, 'streaming')
  assert.equal(st.delta, '-9.0 LU')
  assert.equal(st.target, 'under')
  assert.equal(targetWord(st.target), 'under target')
})

test('loud fixture: over target, true peak above the -1 dBTP ceiling, louder channel shown', () => {
  const b = loudnessBridge(LOUD, 'streaming')
  assert.equal(b.momentary, '-10.4 LUFS')
  assert.equal(b.shortTerm, '-12.0 LUFS')
  assert.equal(b.integrated, '-12.8 LUFS')
  assert.equal(b.lra, '5.3 LU')
  assert.equal(b.truePeak, '-0.6 dBTP')
  assert.equal(b.delta, '+1.2 LU')
  assert.equal(b.target, 'over')
  assert.equal(b.truePeakOver, true)
  assert.deepEqual(b.bars, { momentary: -10.44, shortTerm: -11.96, integrated: -12.76, lra: 5.33, truePeak: -0.58 })
})

test('the target state follows the shown delta (±1 LU is on target, edges included)', () => {
  const at = (i: number): string => loudnessBridge(sanitizeLoudness(wire({ integrated: i })), 'streaming').target
  assert.equal(at(-13.0), 'on')
  assert.equal(at(-15.0), 'on')
  assert.equal(at(-12.94), 'over') // shows +1.1 LU
  assert.equal(at(-15.04), 'on') // shows -1.0 LU
  assert.equal(at(-15.06), 'under') // shows -1.1 LU
})

test('nothing invented: no reading, analysis off, or fields not yet measured read "—"', () => {
  for (const r of [null, sanitizeLoudness(wire({ on: false, integrated: -14 }))]) {
    const b = loudnessBridge(r, 'streaming')
    assert.equal(b.live, false)
    assert.deepEqual([b.momentary, b.shortTerm, b.integrated, b.lra, b.truePeak, b.delta], ['—', '—', '—', '—', '—', '—'])
    assert.equal(b.target, 'none')
    assert.equal(b.truePeakOver, false)
  }
  const fresh = loudnessBridge(sanitizeLoudness(wire({ momentary: -30, lra: null })), 'podcast')
  assert.equal(fresh.live, true)
  assert.equal(fresh.momentary, '-30.0 LUFS')
  assert.equal(fresh.integrated, '—')
  assert.equal(fresh.lra, '—')
  assert.equal(fresh.target, 'none')
  assert.equal(targetWord(fresh.target), 'no reading yet')
})

test('targets: neutral names, unknown ids fall back to streaming', () => {
  assert.deepEqual(LOUDNESS_TARGETS.map((t) => t.lufs), [-14, -16, -23])
  assert.equal(sanitizeLoudnessTarget('podcast'), 'podcast')
  assert.equal(sanitizeLoudnessTarget('loudest'), 'streaming')
  assert.equal(sanitizeLoudnessTarget(undefined), 'streaming')
})
