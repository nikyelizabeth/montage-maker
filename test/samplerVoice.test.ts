import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderSamplerVoice, samplerEnvelope, samplerFade, samplerRatio, normalizeSamplerParams, type SamplerVoiceParams } from '../src/shared/music/samplerVoice'

const base: SamplerVoiceParams = {
  note: 60, rootNote: 60, tuneCents: 0, sampleRate: 48000, outputRate: 48000, startOffset: 0,
  gain: 1, attack: 0, decay: 0, sustain: 1, release: 0, releaseAt: -1
}

function ramp(n: number): Float32Array {
  const a = new Float32Array(n)
  for (let i = 0; i < n; i++) a[i] = Math.fround(Math.sin(i * 0.37) * 0.8)
  return a
}

test('unity playback is bit-exact and ends at source end', () => {
  const src = ramp(100)
  const r = renderSamplerVoice(src, base, 128)
  assert.equal(r.ended, true)
  for (let i = 0; i < 100; i++) assert.ok(Object.is(r.out[i], src[i]), `frame ${i}`)
  for (let i = 100; i < 128; i++) assert.equal(r.out[i], 0)
})

test('sample start offset skips source frames exactly', () => {
  const src = ramp(100)
  const r = renderSamplerVoice(src, { ...base, startOffset: 40 }, 20)
  for (let i = 0; i < 20; i++) assert.ok(Object.is(r.out[i], src[40 + i]))
})

test('octave up ratio is 2 and picks every other frame; rate conversion scales ratio', () => {
  assert.equal(samplerRatio({ ...base, note: 72 }), 2)
  assert.equal(samplerRatio({ ...base, sampleRate: 24000 }), 0.5)
  const src = ramp(100)
  const r = renderSamplerVoice(src, { ...base, note: 72 }, 10)
  for (let i = 0; i < 10; i++) assert.ok(Object.is(r.out[i], src[i * 2]))
})

test('fractional positions interpolate linearly within tolerance', () => {
  const src = Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7])
  const r = renderSamplerVoice(src, { ...base, tuneCents: 0, note: 60, sampleRate: 24000 }, 4)
  assert.deepEqual(Array.from(r.out), [0, 0.5, 1, 1.5])
  const up = samplerRatio({ ...base, note: 61 })
  assert.ok(Math.abs(up - 1.0594630943592953) < 1e-12)
})

test('ADSR segments and release are linear and continuous', () => {
  const p = { ...base, attack: 0.001, decay: 0.001, sustain: 0.5, release: 0.001, releaseAt: 200 }
  assert.equal(samplerEnvelope(p, 0), 0)
  assert.ok(Math.abs(samplerEnvelope(p, 24) - 0.5) < 1e-12)
  assert.equal(samplerEnvelope(p, 48), 1)
  assert.ok(Math.abs(samplerEnvelope(p, 96) - 0.5) < 1e-12)
  assert.equal(samplerEnvelope(p, 199), 0.5)
  assert.ok(Math.abs(samplerEnvelope(p, 224) - 0.25) < 1e-12)
  assert.equal(samplerEnvelope(p, 248), 0)
})

test('release to silence ends the voice', () => {
  const src = new Float32Array(1000).fill(0.5)
  const r = renderSamplerVoice(src, { ...base, release: 0.001, releaseAt: 10 }, 200)
  assert.equal(r.ended, true)
  assert.equal(r.out[9], 0.5)
  assert.equal(r.out[100], 0)
})

test('steal fade is linear, ends the voice, and absent fade keeps unity bit-exact', () => {
  const src = new Float32Array(1000).fill(0.5)
  const p = { ...base, fadeAt: 10, fadeFrames: 4 }
  assert.equal(samplerFade(p, 9), 1)
  assert.equal(samplerFade(p, 10), 1)
  assert.equal(samplerFade(p, 12), 0.5)
  assert.equal(samplerFade(p, 14), 0)
  const r = renderSamplerVoice(src, p, 40)
  assert.equal(r.ended, true)
  assert.equal(r.out[9], 0.5)
  assert.equal(r.out[11], 0.375)
  assert.equal(r.out[14], 0)
  const cut = renderSamplerVoice(src, { ...base, fadeAt: 5, fadeFrames: 0 }, 20)
  assert.equal(cut.out[4], 0.5)
  assert.equal(cut.out[5], 0)
  assert.equal(cut.ended, true)
  const s = ramp(50)
  const u = renderSamplerVoice(s, { ...base, fadeFrames: 8 }, 50)
  for (let i = 0; i < 50; i++) assert.ok(Object.is(u.out[i], s[i]))
  assert.equal(normalizeSamplerParams({ ...base, fadeAt: NaN, fadeFrames: 1e9 }).fadeFrames, 4096)
})

test('hostile numbers are clamped, never NaN', () => {
  const q = normalizeSamplerParams({ ...base, note: NaN, tuneCents: Infinity, gain: -3, attack: 1e9, startOffset: -5, releaseAt: NaN })
  assert.equal(q.note, 60)
  assert.equal(q.tuneCents, 4800)
  assert.equal(q.gain, 0)
  assert.equal(q.attack, 10)
  assert.equal(q.startOffset, 0)
  assert.equal(q.releaseAt, -1)
  const r = renderSamplerVoice(ramp(10), { ...base, gain: NaN, sampleRate: NaN }, 4)
  for (const v of r.out) assert.ok(Number.isFinite(v))
})
