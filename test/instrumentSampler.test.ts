import test from 'node:test'
import assert from 'node:assert/strict'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'

test('valid stored sampler is returned', () => {
  const s = samplerFromInstrument({ preset: 'builtin.init', sampler: { voices: 8, zones: [{ media: 'm1', lowNote: 0, highNote: 60, rootNote: 48 }] } })
  assert.equal(s?.zones[0]?.media, 'm1')
  assert.equal(s?.voices, 8)
})

// DAW-D10b cp1 (QA rec 5): edge cases of the validators.
test('sampler edge cases: zero zones, voices out of range, inverted ranges, too many zones, non-object zones', () => {
  const z = { media: 'a' }
  const ok = (s: unknown) => samplerFromInstrument({ sampler: s } as never)
  assert.equal(ok({ zones: [] }), null)
  assert.equal(ok({ voices: 0, zones: [z] }), null)
  assert.equal(ok({ voices: 33, zones: [z] }), null)
  assert.equal(ok({ voices: 1.5, zones: [z] }), null)
  assert.equal(ok({ voices: 32, zones: [z] })?.voices, 32)
  assert.equal(ok({ voices: 1, zones: [z] })?.voices, 1)
  assert.equal(ok({ zones: [{ media: 'a', lowNote: 70, highNote: 60 }] }), null)
  assert.equal(ok({ zones: [{ media: 'a', lowVel: 100, highVel: 50 }] }), null)
  assert.equal(ok({ zones: [{ media: 'a', lowVel: 0 }] }), null)
  assert.equal(ok({ zones: [{ media: 'a', tuneCents: Number.NaN }] }), null)
  assert.equal(ok({ zones: Array.from({ length: 64 }, () => z) })?.zones.length, 64)
  assert.equal(ok({ zones: Array.from({ length: 1024 }, () => z) })?.zones.length, 1024)
  assert.equal(ok({ zones: Array.from({ length: 1025 }, () => z) }), null)
  assert.equal(ok({ zones: [null] }), null)
  assert.equal(ok({ zones: [[]] }), null)
  assert.equal(ok([]), null)
  assert.equal(samplerFromInstrument(null), null)
})

test('absent or invalid sampler gives null (synth path)', () => {
  assert.equal(samplerFromInstrument(undefined), null)
  assert.equal(samplerFromInstrument({ preset: 'x' }), null)
  assert.equal(samplerFromInstrument({ preset: 'x', sampler: { zones: [] } }), null)
  assert.equal(samplerFromInstrument({ preset: 'x', sampler: { zones: [{ media: '' }] } }), null)
  assert.equal(samplerFromInstrument({ preset: 'x', sampler: { zones: [{ media: 'a', lowNote: 200 }] } }), null)
  assert.equal(samplerFromInstrument({ preset: 'x', sampler: { zones: [{ media: 'a', path: 'C:/x.wav' }] } }), null)
  assert.equal(samplerFromInstrument({ preset: 'x', sampler: { voices: 99, zones: [{ media: 'a' }] } }), null)
})
