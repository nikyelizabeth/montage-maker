// DAW-ASIO2b cp3 (spec §5): round-trip correlation with synthetic delayed impulses, storage per key, Measured over Reported.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NO_LOOPBACK, compensationSource, findMeasured, findRoundTrip, makeImpulse, normalizeRoundTrips, storeRoundTrip, type RoundTripKey } from '../src/shared/audioRoundTrip'

// Deterministic noise (LCG) so failures repeat.
function noise(n: number, amp: number, seed = 1): Float32Array {
  const out = new Float32Array(n)
  let s = seed >>> 0
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; out[i] = ((s / 0xffffffff) * 2 - 1) * amp }
  return out
}
function recordWith(delay: number, gain: number, noiseAmp: number, len = 4096): Float32Array {
  const imp = makeImpulse()
  const rec = noise(len, noiseAmp, delay + 7)
  for (let i = 0; i < imp.length; i++) rec[delay + i]! += imp[i]! * gain
  return rec
}

test('finds the injected delay: 0, 37, 480 samples (clean)', () => {
  for (const d of [0, 37, 480]) {
    const r = findRoundTrip(makeImpulse(), recordWith(d, 1, 0))
    assert.equal(r.ok, true, `${d}: ${JSON.stringify(r)}`)
    assert.equal(r.ok && r.samples, d)
  }
})

test('finds the delay through attenuation and noise (cable + converters)', () => {
  for (const d of [0, 37, 480]) {
    const r = findRoundTrip(makeImpulse(), recordWith(d, 0.3, 0.02))
    assert.equal(r.ok && r.samples, d, `${d}: ${JSON.stringify(r)}`)
  }
})

test('noise only or silence -> "no loopback signal found"', () => {
  assert.deepEqual(findRoundTrip(makeImpulse(), noise(4096, 0.2)), { ok: false, error: NO_LOOPBACK })
  assert.deepEqual(findRoundTrip(makeImpulse(), new Float32Array(4096)), { ok: false, error: NO_LOOPBACK })
  assert.deepEqual(findRoundTrip(makeImpulse(), new Float32Array(10)), { ok: false, error: NO_LOOPBACK })
})

const key: RoundTripKey = { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 512, sampleRate: 48000 }
const now = new Date('2026-11-11T12:00:00Z')

test('storage: per backend + driver + buffer + rate; failure stores nothing; same key replaced', () => {
  let list = storeRoundTrip([], key, { ok: false, error: NO_LOOPBACK }, now)
  assert.deepEqual(list, [])
  list = storeRoundTrip(list, key, { ok: true, samples: 1201, confidence: 0.9 }, now)
  list = storeRoundTrip(list, { ...key, bufferFrames: 256 }, { ok: true, samples: 689, confidence: 0.9 }, now)
  list = storeRoundTrip(list, key, { ok: true, samples: 1199, confidence: 0.9 }, now)
  assert.equal(list.length, 2)
  assert.equal(findMeasured(list, key)?.samples, 1199)
  assert.equal(findMeasured(list, { ...key, sampleRate: 44100 }), undefined, 'another rate is not the same measurement')
  assert.equal(findMeasured(list, { ...key, backend: 'wasapi-shared' }), undefined)
  assert.deepEqual(normalizeRoundTrips(JSON.parse(JSON.stringify(list))), list, 'round-trips through settings JSON')
  assert.deepEqual(normalizeRoundTrips([{ ...list[0], samples: -1 }, 'x', null, { ...list[0], sampleRate: 1 }]), [])
  assert.deepEqual(normalizeRoundTrips('nope'), [])
})

test('compensation: Measured wins over Reported; Reported when not measured; none -> null', () => {
  const list = storeRoundTrip([], key, { ok: true, samples: 1201, confidence: 0.9 }, now)
  assert.deepEqual(compensationSource(findMeasured(list, key), 1024), { samples: 1201, source: 'Measured' })
  assert.deepEqual(compensationSource(findMeasured(list, { ...key, bufferFrames: 64 }), 1024.4), { samples: 1024, source: 'Reported' })
  assert.equal(compensationSource(undefined, null), null)
})
