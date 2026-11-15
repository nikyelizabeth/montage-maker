// Mastering scopes reading (src/shared/meterScopes.ts): validator, band table, K scale, labels. Pure, no service.
import assert from 'node:assert/strict'
import test from 'node:test'
import { SCOPE_BAND_CENTRES_HZ, SCOPE_BAND_COUNT, bandLabel, correlationLabel, kMeterValue, sanitizeScopes } from '../src/shared/meterScopes'
import { sanitizeLoudness } from '../src/shared/audioProtocol'

const good = {
  rmsL: -23.01, rmsR: -23.01, mid: -23.01, side: null, vuL: -23.02, vuR: -23.02, peakL: -20, peakR: -20,
  correlation: 1, correlationMin: 0.98, balance: 0,
  bands: Array.from({ length: SCOPE_BAND_COUNT }, (_, i) => (i === 17 ? -23 : null)),
  gonio: [0, 0.1, 0, -0.1]
}

test('sanitizeScopes keeps a valid reading and rejects malformed ones', () => {
  assert.deepEqual(sanitizeScopes(good), good)
  assert.equal(sanitizeScopes(null), null)
  assert.equal(sanitizeScopes([]), null)
  assert.equal(sanitizeScopes({ ...good, correlation: 1.5 }), null)
  assert.equal(sanitizeScopes({ ...good, balance: '0' }), null)
  assert.equal(sanitizeScopes({ ...good, rmsL: Number.NaN }), null)
  assert.equal(sanitizeScopes({ ...good, bands: good.bands.slice(1) }), null)
  assert.equal(sanitizeScopes({ ...good, bands: [...good.bands.slice(1), 'x'] }), null)
  assert.equal(sanitizeScopes({ ...good, gonio: [0, 0.1, 0] }), null, 'odd gonio length')
  assert.equal(sanitizeScopes({ ...good, gonio: new Array(4096).fill(0) }), null, 'gonio bounded')
  assert.deepEqual(sanitizeScopes({ ...good, gonio: [null, 0.5] })?.gonio, [0, 0.5])
  const missing: Record<string, unknown> = { ...good }
  delete missing['vuL']
  assert.equal(sanitizeScopes(missing)?.vuL, null)
})

test('a malformed scopes object never invalidates the loudness reading', () => {
  const loud = {
    on: true, sampleRate: 48000, oversampling: 4, momentary: -23, shortTerm: -23, integrated: -23, lra: 0,
    momentaryMax: -23, shortTermMax: -23, truePeakL: -20, truePeakR: -20, samplePeakL: -20, samplePeakR: -20,
    frames: 1, drops: 0, droppedFrames: 0
  }
  assert.deepEqual(sanitizeLoudness({ ...loud, scopes: good })?.scopes, good)
  const bad = sanitizeLoudness({ ...loud, scopes: { ...good, correlation: 7 } })
  assert.equal(bad?.integrated, -23)
  assert.equal(bad?.scopes, null)
})

test('band table: 31 ISO 1/3-octave centres, 20 Hz .. 20 kHz, 1 kHz at index 17', () => {
  assert.equal(SCOPE_BAND_CENTRES_HZ.length, 31)
  assert.equal(SCOPE_BAND_CENTRES_HZ[17], 1000)
  assert.ok(Math.abs(SCOPE_BAND_CENTRES_HZ[0]! - 19.69) < 0.01)
  assert.ok(Math.abs(SCOPE_BAND_CENTRES_HZ[30]! - 20159) < 1)
  assert.deepEqual([0, 2, 17, 18, 30].map(bandLabel), ['20', '31.5', '1k', '1.25k', '20k'])
  assert.equal(bandLabel(31), '')
})

test('K scale offsets and correlation labels', () => {
  assert.equal(kMeterValue(-20, 20), 0)
  assert.equal(kMeterValue(-14, 14), 0)
  assert.ok(Math.abs(kMeterValue(-23.01, 12)! + 11.01) < 1e-9)
  assert.equal(kMeterValue(null, 20), null)
  assert.equal(correlationLabel(null), 'no signal')
  assert.equal(correlationLabel(-0.2), 'out of phase')
  assert.equal(correlationLabel(0.3), 'wide')
  assert.equal(correlationLabel(0.9), 'mono-safe')
})
