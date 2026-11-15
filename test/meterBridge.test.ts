// Mixer meter-bridge options (src/shared/meterBridge.ts): stored options, bars per mode, ballistics, VU, hold, readouts. Pure.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_METER_BRIDGE, RELEASE_DB_PER_SEC, VU_REFERENCE_DBFS, holdLevel, kOffset, meterBars, meterReadout, releaseLevel,
  sanitizeMeterBridge, tapLevel, vuLevel
} from '../src/shared/meterBridge'

const near = (a: number, b: number, tol: number, msg?: string): void => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`)

test('tap point: pre uses the pre-fader levels, post (or no pre report) the post-fader ones', () => {
  const post = { peakDbL: -18, peakDbR: -20, rmsDb: -24 }
  const pre = { peakDbL: -6, peakDbR: -8, rmsDb: -12 }
  assert.deepEqual(tapLevel({ ...post, pre }, 'pre'), pre)
  assert.deepEqual(tapLevel({ ...post, pre }, 'post'), post)
  assert.deepEqual(tapLevel({ ...post, pre: null }, 'pre'), post, 'no pre report: post-fader, never an invented level')
  // Muted strip: post is silent, pre still live.
  const muted = { peakDbL: -Infinity, peakDbR: -Infinity, rmsDb: -Infinity, pre }
  assert.deepEqual(tapLevel(muted, 'pre'), pre)
  assert.equal(tapLevel(muted, 'post').peakDbL, -Infinity)
})

test('stored options: unknown values fall back, pre-fader refused until the engine reports it', () => {
  assert.deepEqual(sanitizeMeterBridge(null), DEFAULT_METER_BRIDGE)
  assert.deepEqual(sanitizeMeterBridge({ mode: 'k14', ballistics: 'slow', hold: '3s', tap: 'post' }), { mode: 'k14', ballistics: 'slow', hold: '3s', tap: 'post' })
  assert.deepEqual(sanitizeMeterBridge({ mode: 'ppm', ballistics: 1, hold: 'forever' }), DEFAULT_METER_BRIDGE)
  assert.equal(sanitizeMeterBridge({ tap: 'pre' }).tap, 'post')
  assert.equal(sanitizeMeterBridge({ tap: 'pre' }, true).tap, 'pre')
})

test('bars per mode', () => {
  assert.deepEqual(meterBars('peakRms'), { peak: true, average: 'rms' })
  assert.deepEqual(meterBars('peak'), { peak: true, average: null })
  assert.deepEqual(meterBars('rms'), { peak: false, average: 'rms' })
  assert.deepEqual(meterBars('vu'), { peak: false, average: 'vu' })
  assert.deepEqual(meterBars('k20'), { peak: false, average: 'k' })
  assert.deepEqual([kOffset('k20'), kOffset('k14'), kOffset('k12'), kOffset('peak')], [20, 14, 12, 0])
})

test('ballistics: instant attack, linear fall at the chosen rate, never below the new level', () => {
  assert.equal(releaseLevel(-30, -10, 100, 'slow'), -10, 'attack is instant')
  near(releaseLevel(-10, -60, 500, 'fast'), -10 - 0.5 * RELEASE_DB_PER_SEC.fast, 1e-9, 'fast')
  near(releaseLevel(-10, -60, 500, 'medium'), -20, 1e-9, 'medium 20 dB/s')
  near(releaseLevel(-10, -60, 500, 'slow'), -14, 1e-9, 'slow 8 dB/s')
  assert.equal(releaseLevel(-10, -12, 1000, 'fast'), -12, 'stops at the new level')
  assert.equal(releaseLevel(-85, -Infinity, 1000, 'fast'), -Infinity, 'drops to silence below the floor')
  assert.equal(releaseLevel(-Infinity, -40, 100, 'slow'), -40)
})

test('VU-style average: 99 % of a step after 300 ms whatever the report rate, steady level unchanged', () => {
  for (const dt of [50, 100, 150]) {
    let v = -Infinity
    for (let t = 0; t < 300; t += dt) v = vuLevel(v, -20, dt)
    near(v, -20 + 20 * Math.log10(0.99), 0.01, `step at ${dt} ms reports`)
  }
  near(vuLevel(-20, -20, 100), -20, 1e-9)
  assert.equal(vuLevel(-Infinity, -Infinity, 100), -Infinity)
})

test('peak hold: off, timed, until reset', () => {
  assert.equal(holdLevel({ db: -3, at: 0 }, -10, 100, 'off').db, -Infinity)
  assert.deepEqual(holdLevel({ db: -3, at: 0 }, -10, 1400, '1.5s'), { db: -3, at: 0 })
  assert.deepEqual(holdLevel({ db: -3, at: 0 }, -10, 1600, '1.5s'), { db: -10, at: 1600 })
  assert.deepEqual(holdLevel({ db: -3, at: 0 }, -10, 2900, '3s'), { db: -3, at: 0 })
  assert.deepEqual(holdLevel({ db: -3, at: 0 }, -10, 1e9, 'infinite'), { db: -3, at: 0 })
  assert.deepEqual(holdLevel({ db: -3, at: 0 }, -1, 50, '1.5s'), { db: -1, at: 50 })
})

test('readouts per mode', () => {
  assert.equal(meterReadout('peak', -6.04), '-6.0 dB')
  assert.equal(meterReadout('vu', VU_REFERENCE_DBFS + 2), '+2.0 VU')
  assert.equal(meterReadout('k20', -20), '0.0 K-20')
  assert.equal(meterReadout('k14', -10), '+4.0 K-14')
  assert.equal(meterReadout('k12', -Infinity), '-inf K-12')
  assert.equal(meterReadout('vu', -Infinity), '-inf VU')
})
