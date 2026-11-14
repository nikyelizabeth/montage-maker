// R12b: export sample-rate conversion + final-stage dither. Deterministic fixture vectors (generated tones, fixed seed) with stated
// tolerances: passband accuracy, alias rejection, length, chunking independence, and a quantiser that matches the audio service's.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { ExportConverter, Quantiser, Resampler, foldToMono, resampledLength } from '../src/main/exportResample'

const tone = (n: number, freq: number, rate: number, amp = 0.5): Float32Array => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / rate))

/** Amplitude of `freq` in x (Goertzel, normalised so a full-length sine of amplitude A reads A). */
function level(x: Float32Array, freq: number, rate: number): number {
  const w = (2 * Math.PI * freq) / rate
  const k = 2 * Math.cos(w)
  let s1 = 0
  let s2 = 0
  for (const v of x) {
    const s0 = v + k * s1 - s2
    s2 = s1
    s1 = s0
  }
  const re = s1 - s2 * Math.cos(w)
  const im = s2 * Math.sin(w)
  return (2 * Math.sqrt(re * re + im * im)) / x.length
}

const db = (a: number): number => 20 * Math.log10(a)
const concat = (parts: Float32Array[]): Float32Array => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}
function resample(x: Float32Array, from: number, to: number, chunk = x.length): Float32Array {
  const r = new Resampler(1, from, to)
  const parts: Float32Array[] = []
  for (let i = 0; i < x.length; i += chunk) parts.push(r.push([x.subarray(i, i + chunk)])[0]!)
  parts.push(r.finish()[0]!)
  return concat(parts)
}

const PAIRS: [number, number][] = [[48000, 44100], [44100, 48000], [96000, 48000], [44100, 96000], [192000, 44100], [48000, 96000]]

test('output length is ceil(in * to / from) for every supported pair', () => {
  for (const [a, b] of PAIRS) {
    const n = 12345
    assert.equal(resampledLength(n, a, b), Math.ceil((n * b) / a))
    assert.equal(resample(tone(n, 1000, a), a, b, 777).length, resampledLength(n, a, b), `${a}->${b}`)
  }
  assert.equal(resampledLength(500, 48000, 48000), 500)
})

test('a 1 kHz tone keeps its level and shape: error below -90 dB away from the edges', () => {
  for (const [a, b] of PAIRS) {
    const y = resample(tone(a, 1000, a), a, b)
    const ref = tone(y.length, 1000, b)
    const edge = Math.ceil(b * 0.01)
    let err = 0
    let sig = 0
    for (let i = edge; i < y.length - edge; i++) {
      err += (y[i]! - ref[i]!) ** 2
      sig += ref[i]! ** 2
    }
    const snr = 10 * Math.log10(sig / err)
    assert.ok(snr > 90, `${a}->${b}: tone error ${snr.toFixed(1)} dB below the signal`)
  }
})

test('passband is flat within 0.05 dB up to 18 kHz', () => {
  for (const [a, b] of [[48000, 44100], [96000, 48000], [44100, 48000]] as const) {
    for (const f of [100, 5000, 12000, 18000]) {
      const y = resample(tone(a, f, a), a, b)
      const edge = Math.ceil(b * 0.05)
      const g = db(level(y.subarray(edge, y.length - edge), f, b) / 0.5)
      assert.ok(Math.abs(g) < 0.05, `${a}->${b} ${f} Hz gain ${g.toFixed(3)} dB`)
    }
  }
})

test('content above the new Nyquist is removed: alias below -90 dB', () => {
  // 30 kHz at 96 kHz would fold to 18 kHz at 48 kHz; 25 kHz at 48 kHz would fold to 19.1 kHz at 44.1 kHz.
  for (const [a, b, f] of [[96000, 48000, 30000], [48000, 44100, 25000], [192000, 44100, 40000]] as const) {
    const y = resample(tone(a, f, a), a, b)
    const alias = b - f // f lies between the new Nyquist and the new rate, so it folds to b - f
    const edge = Math.ceil(b * 0.05)
    const l = db(level(y.subarray(edge, y.length - edge), alias, b) / 0.5)
    assert.ok(l < -90, `${a}->${b} ${f} Hz alias at ${l.toFixed(1)} dB`)
  }
})

test('the result does not depend on how the input is cut into chunks', () => {
  const x = tone(20000, 997, 48000)
  const one = resample(x, 48000, 44100)
  for (const chunk of [1, 64, 4097, 8192]) assert.deepEqual(resample(x, 48000, 44100, chunk), one, `chunk ${chunk}`)
})

test('mono fold-down is the channel average', () => {
  const [m] = foldToMono([Float32Array.from([1, 0.5, -1]), Float32Array.from([1, -0.5, 0])])
  assert.deepEqual(Array.from(m!), [1, 0, -0.5])
})

/** Reference copy of the audio service quantiser (native OfflineRender.h put/uniform), sample by sample. */
function nativeQuantise(xs: number[], bits: 16 | 24, tpdf: boolean, seed: number): number[] {
  let rng = seed >>> 0 || 0x9e3779b9
  const uni = (): number => {
    rng = (rng ^ (rng << 13)) >>> 0
    rng = (rng ^ (rng >>> 17)) >>> 0
    rng = (rng ^ (rng << 5)) >>> 0
    return rng / 4294967296
  }
  const scale = 2 ** (bits - 1)
  return xs.map((x) => {
    let v = Math.fround(x) * scale
    if (tpdf) v += uni() + uni() - 1
    return Math.min(scale - 1, Math.max(-scale, Math.floor(v + 0.5)))
  })
}
const readInts = (b: Uint8Array, bits: 16 | 24): number[] => {
  const out: number[] = []
  const n = bits / 8
  for (let i = 0; i < b.length; i += n) {
    let u = 0
    for (let k = 0; k < n; k++) u += b[i + k]! * 2 ** (8 * k)
    out.push(u >= 2 ** (bits - 1) ? u - 2 ** bits : u)
  }
  return out
}

test('quantiser matches the audio service formula (16/24 bit, with and without TPDF), clamps, and is chunk-independent', () => {
  const xs = [0, 0.25, -0.25, 0.999999, -1, 1.5, -1.5, 1e-6, -3e-5, 0.123456]
  for (const bits of [16, 24] as const) {
    for (const tpdf of [false, true]) {
      const q = new Quantiser(bits, tpdf, 0x4d4d3830)
      const whole = q.write([Float32Array.from(xs)])
      assert.deepEqual(readInts(whole.bytes, bits), nativeQuantise(xs, bits, tpdf, 0x4d4d3830), `${bits} bit tpdf=${tpdf}`)
      assert.equal(whole.peak, 1.5)
      const q2 = new Quantiser(bits, tpdf, 0x4d4d3830)
      const split = [...readInts(q2.write([Float32Array.from(xs.slice(0, 3))]).bytes, bits), ...readInts(q2.write([Float32Array.from(xs.slice(3))]).bytes, bits)]
      assert.deepEqual(split, readInts(whole.bytes, bits))
    }
  }
  assert.throws(() => new Quantiser(32, true, 1))
})

test('TPDF dither: silence becomes +-1 LSB noise, mean ~0; a -100 dBFS tone survives at 16 bit with dither', () => {
  const q = new Quantiser(16, true, 0x4d4d3830)
  const v = readInts(q.write([new Float32Array(48000)]).bytes, 16)
  assert.ok(v.every((s) => s >= -1 && s <= 1))
  assert.ok(Math.abs(v.reduce((s, x) => s + x, 0) / v.length) < 0.02)
  const quiet = tone(48000, 1000, 48000, 10 ** (-100 / 20))
  const plain = readInts(new Quantiser(16, false, 1).write([quiet]).bytes, 16)
  assert.ok(plain.every((s) => s === 0), 'without dither the tone is truncated to silence')
  const dith = Float32Array.from(readInts(new Quantiser(16, true, 0x4d4d3830).write([quiet]).bytes, 16), (s) => s / 32768)
  const l = db(level(dith, 1000, 48000))
  assert.ok(Math.abs(l + 100) < 3, `dithered tone at ${l.toFixed(1)} dBFS`)
})

test('ExportConverter: stereo float 48 kHz -> mono 44.1 kHz 24-bit is deterministic (fixture hash stable across chunking)', () => {
  const frames = 9600
  const inter = new Float32Array(frames * 2)
  const l = tone(frames, 440, 48000)
  const r = tone(frames, 660, 48000, 0.25)
  for (let i = 0; i < frames; i++) {
    inter[2 * i] = l[i]!
    inter[2 * i + 1] = r[i]!
  }
  const bytes = new Uint8Array(inter.buffer)
  const run = (chunkFrames: number): string => {
    const c = new ExportConverter({ inChannels: 2, mono: true, fromRate: 48000, toRate: 44100, bitDepth: 24, tpdf: true, seed: 0x4d4d3830 })
    const h = createHash('sha256')
    let n = 0
    for (let f = 0; f < frames; f += chunkFrames) {
      const b = c.push(bytes.subarray(f * 8, Math.min(frames, f + chunkFrames) * 8))
      n += b.length
      h.update(b)
    }
    const end = c.finish()
    n += end.length
    h.update(end)
    assert.equal(n, resampledLength(frames, 48000, 44100) * 3)
    assert.ok(c.peak > 0.3 && c.peak < 0.4)
    return h.digest('hex')
  }
  const a = run(frames)
  assert.equal(run(1000), a)
  assert.equal(run(4800), a)
})

test('ExportConverter at the same rate and stereo only quantises (no resampling)', () => {
  const x = new Float32Array([0.5, -0.5, 0.25, -0.25])
  const c = new ExportConverter({ inChannels: 2, mono: false, fromRate: 48000, toRate: 48000, bitDepth: 16, tpdf: false, seed: 1 })
  assert.deepEqual(readInts(c.push(new Uint8Array(x.buffer)), 16), [16384, -16384, 8192, -8192])
  assert.equal(c.finish().length, 0)
})
