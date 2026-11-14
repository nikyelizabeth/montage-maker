// Static curves of the dynamics editors (shared/music/dynamicsCurve.ts) against the native gain computer in
// native/audio-service/src/Dsp.h (Fx::comp/gate/limit): hand-computed values and the dsp_test fixture (4:1 hard knee,
// 6 dB over = 4.5 dB gain reduction), within 0.1 dB.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compressorOutDb, gateOutDb, limiterOutDb, noteMs, reverbEnvelope, transferCurve, transferDb } from '../src/shared/music/dynamicsCurve'
import { defaultParams } from '../src/shared/audioInserts'

const near = (a: number, b: number, msg: string): void => assert.ok(Math.abs(a - b) <= 0.1, `${msg}: ${a} vs ${b}`)

test('compressor: hard ratio above the knee, quadratic knee around the threshold, unity below', () => {
  near(-6 - compressorOutDb(-12, 4, 0, -6), 4.5, 'dsp_test fixture: 4:1 hard knee, 6 dB over -> GR 4.5 dB')
  near(compressorOutDb(-18, 3, 6, -6), -14, 'above the knee: -18 + 12/3')
  near(compressorOutDb(-18, 3, 6, -18), -18.5, 'at the threshold: half-knee formula')
  near(compressorOutDb(-18, 3, 6, -21), -21, 'knee start: unity')
  near(compressorOutDb(-18, 3, 6, -40), -40, 'below: unity')
  near(compressorOutDb(-18, 1, 6, -6), -6, 'ratio 1: no compression')
  // continuity at both knee edges
  near(compressorOutDb(-18, 3, 6, -15.0001), compressorOutDb(-18, 3, 6, -14.9999), 'continuous at knee end')
  // makeup is added by transferDb
  const p = defaultParams('compressor') // -18, 3:1, knee 6, makeup 0
  p[5] = 4
  near(transferDb('compressor', p, -6), -10, 'makeup +4 dB')
})

test('gate: unity above the threshold, (ratio-1) dB per dB below, floored at range', () => {
  near(gateOutDb(-50, 20, -80, -30), -30, 'open')
  near(gateOutDb(-50, 2, -80, -60), -70, '10 dB under at 2:1 -> 10 dB more down')
  near(gateOutDb(-50, 20, -80, -60), -140, 'range caps the attenuation at 80 dB')
  near(gateOutDb(-50, 20, -20, -60), -80, 'range -20 dB')
})

test('limiter: input gain then the ceiling', () => {
  near(limiterOutDb(-1, 0, -10), -10, 'below the ceiling')
  near(limiterOutDb(-1, 0, 0), -1, 'held at the ceiling')
  near(limiterOutDb(-1, 6, -10), -4, 'input gain')
  near(limiterOutDb(-1, 6, -5), -1, 'input gain into the ceiling')
})

test('transferCurve: monotonic, from..to inclusive, short (1.6.10) parameter lists get the defaults', () => {
  for (const t of ['compressor', 'gate', 'limiter'] as const) {
    const c = transferCurve(t, defaultParams(t).slice(0, 4), -60, 0, 61)
    assert.equal(c.length, 61)
    assert.equal(c[0].inDb, -60)
    assert.equal(c[60].inDb, 0)
    for (let i = 1; i < c.length; i++) assert.ok(c[i].outDb >= c[i - 1].outDb - 1e-9, `${t} monotonic at ${c[i].inDb}`)
  }
})

test('noteMs and the reverb envelope', () => {
  assert.equal(noteMs(9, 120), 250) // 1/8 at 120 BPM (native echo 250.000 ms)
  near(noteMs(11, 120)!, 333.333 / 2, '1/8 triplet')
  near(noteMs(10, 120)!, 375, '1/8 dotted')
  near(noteMs(9, 90)!, 333.333, '1/8 at 90 BPM (native echo 333.333 ms)')
  assert.equal(noteMs(9, 0), null)
  assert.equal(noteMs(9, null), null)
  assert.equal(reverbEnvelope(20, 0.1), null, 'below 0.2 s the tail follows Size')
  assert.deepEqual(reverbEnvelope(20, 2), [{ t: 0, db: -60 }, { t: 0.02, db: -60 }, { t: 0.02, db: 0 }, { t: 2.02, db: -60 }])
})
