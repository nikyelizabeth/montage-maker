// UI-builtin-fx-editors cp2: the EQ editor curve (src/shared/music/eqCurve.ts) uses the engine's filter design. Checked
// against the same expectations as the native parametric EQ test (native/audio-service/test/dsp_test.cpp testParametricEq,
// 48 kHz): the bell against the independent RBJ formula within 0.1 dB, slopes against the Butterworth magnitude, shelves,
// notch and output gain with the native test's tolerances.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INSERT_PARAMS, defaultParams } from '../src/shared/audioInserts'
import { logFreqs, peqResponseDb, peqSlope } from '../src/shared/music/eqCurve'

const RATE = 48000
const near = (a: number, b: number, tol: number, msg: string): void => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a.toFixed(4)} expected ${b.toFixed(4)} ±${tol}`)

/** All bands off and HP/LP off (native peqOff), then `set` (index -> value). */
function peqOff(set: Record<number, number>): number[] {
  const p = defaultParams('parametricEq')
  for (let b = 0; b < 6; b++) p[4 * b] = 0
  for (const [k, v] of Object.entries(set)) p[Number(k)] = v
  return p
}

/** Independent RBJ peaking magnitude (same as dsp_test.cpp rbjPeakDb). */
function rbjPeakDb(f0: number, gDb: number, q: number, f: number, rate: number): number {
  const A = 10 ** (gDb / 40), w0 = (2 * Math.PI * f0) / rate, al = Math.sin(w0) / (2 * q), c = Math.cos(w0)
  const b = [1 + al * A, -2 * c, 1 - al * A], a = [1 + al / A, -2 * c, 1 - al / A]
  const w = (2 * Math.PI * f) / rate
  const m = (x: number[]): number => (x[0] + x[1] * Math.cos(w) + x[2] * Math.cos(2 * w)) ** 2 + (-x[1] * Math.sin(w) - x[2] * Math.sin(2 * w)) ** 2
  return 10 * Math.log10(m(b) / m(a))
}

test('bell +6 dB @ 1 kHz Q 1 matches the analytic RBJ response within 0.1 dB at the native test frequencies', () => {
  const bell = peqOff({ 8: 1, 9: 1000, 10: 6, 11: 1 })
  for (const f of [50, 125, 250, 500, 707, 1000, 1414, 2000, 4000, 10000]) near(peqResponseDb(bell, f, RATE), rbjPeakDb(1000, 6, 1, f, RATE), 0.1, `bell at ${f} Hz`)
  near(peqResponseDb(bell, 1000, RATE), 6, 0.01, 'bell centre')
})

test('high-/low-pass slopes, shelves, notch and output gain (native fixture expectations)', () => {
  const hp = peqOff({ 24: 24, 25: 1000 })
  near(peqResponseDb(hp, 500, RATE), -24, 0.5, 'HP 24 one octave below')
  near(peqResponseDb(hp, 1000, RATE), -3, 0.2, 'HP 24 cutoff')
  near(peqResponseDb(hp, 10000, RATE), 0, 0.1, 'HP passband')
  for (const slope of [6, 12, 18, 24, 36, 48]) {
    const expect = 10 * Math.log10(1 + 2 ** ((2 * slope) / 6))
    near(peqResponseDb(peqOff({ 26: slope, 27: 1000 }), 2000, RATE), -expect, 0.6, `LP ${slope} one octave above`)
    near(peqResponseDb(peqOff({ 26: slope, 27: 1000 }), 60, RATE), 0, 0.1, `LP ${slope} passband`)
    near(peqResponseDb(peqOff({ 26: slope, 27: 1000 }), 1000, RATE), -3.01, 0.1, `LP ${slope} cutoff is -3 dB (Butterworth)`)
  }
  near(peqResponseDb(peqOff({ 0: 2, 1: 200, 2: 6, 3: 0.7 }), 30, RATE), 6, 0.3, 'low shelf below')
  near(peqResponseDb(peqOff({ 20: 3, 21: 6000, 22: -6, 23: 0.7 }), 18000, RATE), -6, 0.5, 'high shelf above')
  assert.ok(peqResponseDb(peqOff({ 4: 4, 5: 1000, 7: 4 }), 1000, RATE) < -30, 'notch removes its centre')
  near(peqResponseDb(peqOff({ 4: 4, 5: 1000, 7: 4 }), 4000, RATE), 0, 0.2, 'notch leaves 2 octaves above alone')
  near(peqResponseDb(peqOff({ 28: -6 }), 1000, RATE), -6, 0.01, 'output gain')
})

test('defaults and all-off are flat; slopes snap like the engine; log axis', () => {
  for (const f of logFreqs(64)) {
    near(peqResponseDb(defaultParams('parametricEq'), f, RATE), 0, 1e-9, `default flat at ${f.toFixed(0)} Hz`)
    near(peqResponseDb(peqOff({}), f, RATE), 0, 1e-9, `all off flat at ${f.toFixed(0)} Hz`)
  }
  assert.deepEqual([0, 5, 7, 20, 40, 47].map(peqSlope), [0, 6, 6, 18, 36, 48])
  const xs = logFreqs(4)
  near(xs[0], 20, 1e-9, 'lo'); near(xs[3], 20000, 1e-6, 'hi'); near(xs[1], 200, 1e-9, 'decade steps')
  // 29 curve parameters, then the appended stereo mode (not part of the curve)
  assert.equal(INSERT_PARAMS.parametricEq.length, 30, 'curve layout = 29 parameters + stereo mode')
  assert.equal(INSERT_PARAMS.parametricEq[29].key, 'stereoMode')
})
