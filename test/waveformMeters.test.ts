import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  clampWaveformZoom,
  createLaneMeterState,
  linearToDb,
  sampleWaveformMeter,
  stepWaveformZoom,
  tickLaneMeter,
  waveHalfHeight,
  WAVEFORM_ZOOM_MAX,
  WAVEFORM_ZOOM_MIN
} from '../src/renderer/src/store/waveformMeters'

test('clampWaveformZoom stays in 1..8', () => {
  assert.equal(clampWaveformZoom(1), 1)
  assert.equal(clampWaveformZoom(8), 8)
  assert.equal(clampWaveformZoom(0), WAVEFORM_ZOOM_MIN)
  assert.equal(clampWaveformZoom(99), WAVEFORM_ZOOM_MAX)
  assert.equal(clampWaveformZoom(NaN), 1)
})

test('stepWaveformZoom walks discrete display steps without leaving bounds', () => {
  assert.equal(stepWaveformZoom(1, 1), 1.25)
  assert.equal(stepWaveformZoom(8, 1), 8)
  assert.equal(stepWaveformZoom(1, -1), 1)
  assert.equal(stepWaveformZoom(2, -1), 1.5)
})

test('waveHalfHeight is display-only: zoom enlarges ink and clips to half height', () => {
  assert.equal(waveHalfHeight(0.5, 20, 1), 10)
  assert.equal(waveHalfHeight(0.5, 20, 2), 20)
  assert.equal(waveHalfHeight(0.5, 20, 4), 20) // clipped — never taller than the clip
  assert.equal(waveHalfHeight(0, 20, 8), 0.5)
  assert.ok(waveHalfHeight(1, 20, 1) <= 20)
})

test('sampleWaveformMeter peak/RMS from 100 peaks/sec buffer; reuses out', () => {
  const peaks = new Uint8Array(200)
  peaks[50] = 255 // t=0.5s
  peaks[51] = 128
  const out = { peak: 0, rms: 0 }
  const a = sampleWaveformMeter(peaks, 0.5, 0.05, out)
  assert.equal(a, out)
  assert.ok(a.peak > 0.99)
  assert.ok(a.rms > 0.4 && a.rms <= 1)
  assert.deepEqual(sampleWaveformMeter(null, 0.5), { peak: 0, rms: 0 })
  assert.deepEqual(sampleWaveformMeter(peaks, -1), { peak: 0, rms: 0 })
})

test('linearToDb and tickLaneMeter (throttled, reduce-motion snaps)', () => {
  assert.equal(linearToDb(1), 0)
  assert.equal(linearToDb(0), -Infinity)
  const peaks = new Uint8Array([255, 255, 255, 255, 255])
  const st = createLaneMeterState()
  tickLaneMeter(st, peaks, 0, 1000, { reduceMotion: true, minMs: 0 })
  assert.equal(st.peak.db, 0)
  assert.equal(st.sample.peak, 1)
  // Throttle: same clock within minMs keeps prior
  const before = st.peak.db
  tickLaneMeter(st, peaks, 0, 1010, { reduceMotion: true, minMs: 33 })
  assert.equal(st.peak.db, before)
  tickLaneMeter(st, peaks, 0, 1100, { reduceMotion: false, minMs: 0 })
  assert.ok(st.peak.db <= 0)
})
