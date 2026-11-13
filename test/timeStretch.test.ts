import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkStretchInput, runStretch, STRETCH_QUALITIES, type StretchQuality } from '../src/shared/music/stretchDsp'

const SR = 48000

function sine(freq: number, seconds: number, channels = 2): Float32Array[] {
  const n = Math.round(seconds * SR)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / SR)
  return Array.from({ length: channels }, () => Float32Array.from(x))
}

/** Frequency from rising zero crossings (linear interpolation) over the middle 60 % of the signal. */
function freqOf(x: Float32Array): number {
  const a = Math.floor(x.length * 0.2)
  const b = Math.floor(x.length * 0.8)
  const cross: number[] = []
  for (let i = a; i < b; i++) {
    const p = x[i - 1]!
    const q = x[i]!
    if (p < 0 && q >= 0) cross.push(i - 1 + -p / (q - p))
  }
  return ((cross.length - 1) * SR) / (cross[cross.length - 1]! - cross[0]!)
}

const cents = (f: number, ref: number): number => 1200 * Math.log2(f / ref)

for (const quality of STRETCH_QUALITIES) {
  test(`440 Hz sine stretched 2x (${quality}): exact length, pitch within 5 cents`, () => {
    const input = sine(440, 2)
    const len = input[0]!.length
    const t0 = performance.now()
    const out = runStretch({ channels: input, map: [{ src: 0, dst: 0 }, { src: len, dst: 2 * len }], semitones: 0, quality, sampleRate: SR })
    const ms = performance.now() - t0
    assert.equal(out.length, 2)
    assert.equal(out[0]!.length, 2 * len)
    const c = cents(freqOf(out[0]!), 440)
    console.log(`  ${quality}: 2x stretch of 2 s stereo in ${ms.toFixed(0)} ms (${((ms / 1000) / 4).toFixed(3)} s per output second), ${c.toFixed(2)} cents`)
    assert.ok(Math.abs(c) < 5, `pitch off by ${c.toFixed(2)} cents`)
    assert.deepEqual(out[0], out[1])
    // Level kept: RMS of the middle within 1 dB of the input's (0.5 / sqrt 2).
    const mid = out[0]!.subarray(Math.floor(len * 0.4), Math.floor(len * 1.6))
    const rms = Math.sqrt(mid.reduce((s, v) => s + v * v, 0) / mid.length)
    assert.ok(Math.abs(20 * Math.log10(rms / (0.5 / Math.SQRT2))) < 1, `level ${rms}`)
  })

  test(`+12 semitones (${quality}): 880 Hz within 5 cents, length unchanged`, () => {
    const input = sine(440, 2)
    const len = input[0]!.length
    const out = runStretch({ channels: input, map: [{ src: 0, dst: 0 }, { src: len, dst: len }], semitones: 12, quality, sampleRate: SR })
    assert.equal(out[0]!.length, len)
    const c = cents(freqOf(out[0]!), 880)
    assert.ok(Math.abs(c) < 5, `pitch off by ${c.toFixed(2)} cents`)
  })
}

test('the same input and settings give the same output (deterministic)', () => {
  const input = sine(330, 0.5, 1)
  const len = input[0]!.length
  const run = (q: StretchQuality): Float32Array => runStretch({ channels: input, map: [{ src: 0, dst: 0 }, { src: len, dst: Math.round(len * 1.25) }], semitones: -3, quality: q, sampleRate: SR })[0]!
  for (const q of STRETCH_QUALITIES) assert.deepEqual(run(q), run(q))
})

test('warp markers: each segment keeps its own ratio and the output length is the last marker', () => {
  const input = sine(440, 1, 1)
  const len = input[0]!.length
  const map = [{ src: 0, dst: 0 }, { src: len / 2, dst: len / 2 }, { src: len, dst: len / 2 + len }]
  const out = runStretch({ channels: input, map, semitones: 0, quality: 'normal', sampleRate: SR })[0]!
  assert.equal(out.length, len / 2 + len)
  assert.ok(Math.abs(cents(freqOf(out), 440)) < 5)
})

test('bad input is refused with a reason', () => {
  const ch = [new Float32Array(100)]
  assert.throws(() => checkStretchInput({ channels: ch, map: [{ src: 0, dst: 0 }, { src: 100, dst: 1000 }], semitones: 0, quality: 'draft', sampleRate: SR }), /outside/)
  assert.throws(() => checkStretchInput({ channels: ch, map: [{ src: 0, dst: 0 }, { src: 50, dst: 50 }], semitones: 0, quality: 'draft', sampleRate: SR }), /does not match/)
  assert.throws(() => checkStretchInput({ channels: ch, map: [{ src: 0, dst: 0 }, { src: 100, dst: 100 }], semitones: 30, quality: 'draft', sampleRate: SR }), /semitones/)
  assert.throws(() => checkStretchInput({ channels: ch, map: [{ src: 0, dst: 0 }, { src: 100, dst: 100 }], semitones: 0, quality: 'ultra' as never, sampleRate: SR }), /quality/)
})
