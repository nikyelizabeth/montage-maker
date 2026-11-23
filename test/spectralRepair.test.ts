import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyRecipe, applyRegions, fft, isEmptySpectral, parseSpectral, recipeIsStale, regionFromSelection, spectrogram, SpectralRepairError, type SpectralRecipe } from '../src/shared/music/spectralRepair'

import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection, type MusicTrack } from '../src/shared/music/model'

const RATE = 48000
const HASH = 'a'.repeat(64)
const tone = (hz: number, n: number, amp = 0.3): Float32Array => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE))
const rms = (a: Float32Array, from: number, to: number): number => { let s = 0; for (let i = from; i < to; i++) s += a[i] * a[i]; return Math.sqrt(s / (to - from)) }

test('fft round trip and size check', () => {
  const re = Float64Array.from({ length: 16 }, (_, i) => Math.sin(i))
  const im = new Float64Array(16)
  const orig = Float64Array.from(re)
  fft(re, im); fft(re, im, true)
  for (let i = 0; i < 16; i++) assert.ok(Math.abs(re[i] - orig[i]) < 1e-9)
  assert.throws(() => fft(new Float64Array(12), new Float64Array(12)), SpectralRepairError)
})

test('no regions or outside regions: audio reproduced', () => {
  const x = tone(440, 20000)
  assert.deepEqual(applyRegions(x, RATE, []), x)
  const far = applyRegions(x, RATE, [regionFromSelection('r1', 0.35, 0.4, 100, 200, RATE, 'attenuate', 60)])
  // First half second is far from the region: identical to the input within float rounding.
  for (let i = 0; i < 8000; i++) assert.ok(Math.abs(far[i] - x[i]) < 1e-5, `sample ${i}`)
})

test('attenuate removes a hum band, leaves the other tone, input untouched', () => {
  const n = RATE
  const hum = tone(60, n, 0.3)
  const mus = tone(1000, n, 0.3)
  const x = Float32Array.from({ length: n }, (_, i) => hum[i] + mus[i])
  const copy = Float32Array.from(x)
  const y = applyRegions(x, RATE, [{ id: 'h', t0: 0, t1: n, f0: 40, f1: 90, mode: 'attenuate', amountDb: 60 }])
  assert.deepEqual(x, copy, 'source buffer must not be modified')
  const residual = Float32Array.from({ length: n }, (_, i) => y[i] - mus[i])
  assert.ok(rms(residual, 6000, n - 6000) < 0.3 * 0.0707 * 0.2, `hum left ${rms(residual, 6000, n - 6000)}`)
})

test('fill reduces a short broadband click', () => {
  const n = 24000
  const x = tone(500, n, 0.1)
  x[12000] += 0.9
  const y = applyRegions(x, RATE, [{ id: 'c', t0: 11900, t1: 12100, f0: 0, f1: 24000, mode: 'fill', amountDb: 0 }])
  assert.ok(Math.abs(y[12000]) < Math.abs(x[12000]) * 0.6, `click ${y[12000]} vs ${x[12000]}`)
})

test('spectrogram shows the tone bin; recipes validate and go stale on hash change', () => {
  const sg = spectrogram(tone(1500, 8192), 1024)
  const f = 3
  let best = 0
  for (let k = 0; k < sg.bins; k++) if (sg.db[f * sg.bins + k] > sg.db[f * sg.bins + best]) best = k
  assert.ok(Math.abs((best * RATE) / 1024 - 1500) < 60)
  const recipe = { id: 'sr1', trackId: 't1', clipId: 'c1', sourceHash: HASH, engine: 1, regions: [{ id: 'a', t0: 0, t1: 100, f0: 10, f1: 20, mode: 'attenuate', amountDb: 12 }] }
  const parsed = parseSpectral({ recipes: [recipe], keep: 1 })
  assert.equal(parsed.keep, 1)
  assert.equal(isEmptySpectral({ recipes: [] }), true)
  assert.ok(recipeIsStale(parsed.recipes[0] as SpectralRecipe, 'b'.repeat(64)))
  assert.throws(() => applyRecipe(parsed.recipes[0] as SpectralRecipe, 'b'.repeat(64), tone(1, 4096), RATE), /source audio has changed/)
})

test('music command setSpectral: additive, one undo, empty removes the key, dangling clip refused', () => {
  const clip = { id: 'c1', media: { kind: 'music', id: 'src' }, sourceStart: 0, length: 1000, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
  const base: MusicSection = { ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 't1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip] } as MusicTrack] }
  const before = JSON.stringify(base)
  const recipe = { id: 'sr1', trackId: 't1', clipId: 'c1', sourceHash: HASH, engine: 1, regions: [{ id: 'a', t0: 0, t1: 100, f0: 10, f1: 20, mode: 'attenuate', amountDb: 12 }] }
  const set = applyMusicCommand(base, { op: 'setSpectral', spectral: { recipes: [recipe] } })
  assert.ok(set.ok)
  if (!set.ok) return
  assert.equal(JSON.stringify(base), before)
  const round = readMusic(JSON.parse(JSON.stringify(set.section)))
  assert.equal(round.status === 'ok' ? round.section.spectral?.recipes.length : -1, 1)
  const cleared = applyMusicCommand(set.section, { op: 'setSpectral', spectral: { recipes: [] } })
  assert.ok(cleared.ok)
  assert.equal(JSON.stringify((cleared as { section: unknown }).section), before)
  assert.equal(applyMusicCommand(base, { op: 'setSpectral', spectral: { recipes: [{ ...recipe, clipId: 'nope' }] } }).ok, false)
})

test('validation refuses bad input', () => {
  const ok = { id: 'sr1', trackId: 't1', clipId: 'c1', sourceHash: HASH, engine: 1, regions: [{ id: 'a', t0: 0, t1: 100, f0: 10, f1: 20, mode: 'attenuate', amountDb: 12 }] }
  const bad = (patch: Record<string, unknown>): unknown => parseSpectral({ recipes: [{ ...ok, ...patch }] })
  assert.throws(() => bad({ sourceHash: 'xyz' }), SpectralRepairError)
  assert.throws(() => bad({ engine: 2 }), SpectralRepairError)
  assert.throws(() => bad({ regions: [] }), SpectralRepairError)
  assert.throws(() => bad({ regions: [{ ...ok.regions[0], t1: 0 }] }), SpectralRepairError)
  assert.throws(() => bad({ regions: [{ ...ok.regions[0], amountDb: 200 }] }), SpectralRepairError)
  assert.throws(() => bad({ regions: [{ ...ok.regions[0], mode: 'wipe' }] }), SpectralRepairError)
  assert.throws(() => parseSpectral({ recipes: [ok, { ...ok, id: 'sr2' }] }), /already has a recipe/)
})
