import test from 'node:test'
import assert from 'node:assert/strict'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'

test('valid stored sampler is returned', () => {
  const s = samplerFromInstrument({ preset: 'builtin.init', sampler: { voices: 8, zones: [{ media: 'm1', lowNote: 0, highNote: 60, rootNote: 48 }] } })
  assert.equal(s?.zones[0]?.media, 'm1')
  assert.equal(s?.voices, 8)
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
