// DAW-GAP-MT1 cp3: protocol 11 loudness requests and the `loudness` reading validator (pure, no service).
import assert from 'node:assert/strict'
import test from 'node:test'
import { requiredVersion, sanitizeLoudness, validateRequest } from '../src/shared/audioProtocol'

const good = {
  on: true, sampleRate: 48000, oversampling: 4, momentary: -23.1, shortTerm: -23, integrated: null, lra: 0,
  momentaryMax: -22.9, shortTermMax: null, truePeakL: -1.2, truePeakR: null, samplePeakL: -1.5, samplePeakR: null,
  frames: 96000, drops: 0, droppedFrames: 0
}

test('loudness requests: shapes, protocol 11', () => {
  assert.equal(validateRequest({ type: 'loudnessTap', id: 1, on: true }).ok, true)
  assert.equal(validateRequest({ type: 'loudnessTap', id: 1, on: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'loudnessTap', id: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'loudnessRead', id: 1 }).ok, true)
  assert.equal(validateRequest({ type: 'loudnessRead', id: 1, extra: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'loudnessReset', id: 1 }).ok, true)
  for (const t of ['loudnessTap', 'loudnessRead', 'loudnessReset']) assert.equal(requiredVersion(t), 11)
  assert.equal(requiredVersion('measureRoundTrip'), 10)
})

test('sanitizeLoudness keeps a valid reading (null = nothing measurable) and rejects malformed ones', () => {
  assert.deepEqual(sanitizeLoudness(good), { ...good, scopes: null }) // older service: no scopes object
  assert.equal(sanitizeLoudness(null), null)
  assert.equal(sanitizeLoudness([]), null)
  assert.equal(sanitizeLoudness({ ...good, on: 'yes' }), null)
  assert.equal(sanitizeLoudness({ ...good, integrated: Number.POSITIVE_INFINITY }), null)
  assert.equal(sanitizeLoudness({ ...good, momentary: '−23' }), null)
  assert.equal(sanitizeLoudness({ ...good, lra: -1 }), null)
  assert.equal(sanitizeLoudness({ ...good, drops: -1 }), null)
  assert.equal(sanitizeLoudness({ ...good, frames: 1.5 }), null)
  const missing: Record<string, unknown> = { ...good }
  delete missing['integrated'] // absent = null, like the service's JSON for -inf
  assert.equal(sanitizeLoudness(missing)?.integrated, null)
})
