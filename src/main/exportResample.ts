/**
 * Export sample-rate conversion, mono fold-down and final-stage quantising for audio renders (R12b). Pure code: no Node, Electron or
 * native imports, so the same math runs in tests and in the render job. Our own implementation (no third-party SRC library, so no
 * licence obligation; see docs/DEPENDENCIES.md).
 *
 * Why here and not in the audio service: the engine renders at the project rate. When the file needs another rate or one channel,
 * the job asks the engine for 32-bit float (exact engine samples) and converts on the control side. Dither must be the LAST step
 * (after resampling and fold-down), so quantising moves here too for those renders, using the engine's exact quantiser and generator.
 *
 * Resampler: rational L/M polyphase windowed-sinc (Kaiser), integer phase arithmetic, so the output only depends on the input
 * samples, never on how the render is cut into pulls. Output frame n sits at input position n*M/L (no delay), samples outside the
 * render are zero. Output length = ceil(inFrames * L / M).
 */

/** Zero crossings on each side of the kernel at the cutoff (longer = steeper transition band). */
const HALF_ZEROS = 64
/** Kaiser beta: about 100 dB stopband attenuation. */
const KAISER_BETA = 10
/** Cutoff as a fraction of the lower of the two Nyquist frequencies. */
const CUTOFF = 0.95

const gcd = (a: number, b: number): number => {
  while (b) [a, b] = [b, a % b]
  return a
}

/** Modified Bessel function of the first kind, order 0 (series; converges fast for the betas used here). */
function besselI0(x: number): number {
  let sum = 1
  let term = 1
  const q = (x * x) / 4
  for (let k = 1; k < 200; k++) {
    term *= q / (k * k)
    sum += term
    if (term < sum * 1e-17) break
  }
  return sum
}

/** Output frames for `inFrames` input frames from `fromRate` to `toRate` (both whole Hz). */
export function resampledLength(inFrames: number, fromRate: number, toRate: number): number {
  if (fromRate === toRate) return inFrames
  const g = gcd(fromRate, toRate)
  const L = toRate / g
  const M = fromRate / g
  return Math.ceil((inFrames * L) / M)
}

/** Polyphase filter table: phases[p][k] for input offsets k = -(taps/2 - 1) .. taps/2. Each phase sums to 1 (unity DC gain). */
function buildTable(L: number, M: number): { taps: number; half: number; phases: Float64Array[] } {
  const fc = CUTOFF * Math.min(1, L / M)
  const half = Math.ceil(HALF_ZEROS / fc)
  const taps = 2 * half
  const i0b = besselI0(KAISER_BETA)
  const phases: Float64Array[] = []
  for (let p = 0; p < L; p++) {
    const frac = p / L
    const h = new Float64Array(taps)
    let sum = 0
    for (let j = 0; j < taps; j++) {
      const d = j - (half - 1) - frac // distance (input samples) from the output position
      const x = d / (half + 1)
      const w = Math.abs(x) >= 1 ? 0 : besselI0(KAISER_BETA * Math.sqrt(1 - x * x)) / i0b
      const a = Math.PI * fc * d
      const s = d === 0 ? 1 : Math.sin(a) / a
      h[j] = fc * s * w
      sum += h[j]!
    }
    for (let j = 0; j < taps; j++) h[j]! /= sum
    phases.push(h)
  }
  return { taps, half, phases }
}

/**
 * Streaming resampler for planar channels. `push` takes the next input frames and returns every output frame that can be made
 * without later input; `finish` returns the rest (input after the end is zero). Same input gives the same output for any split.
 */
export class Resampler {
  readonly channels: number
  readonly L: number
  readonly M: number
  private readonly table: { taps: number; half: number; phases: Float64Array[] }
  /** Input history per channel; buf[c][0] is absolute input frame `bufStart`. */
  private buf: Float64Array[]
  private bufLen = 0
  private bufStart = 0
  private inTotal = 0
  /** Next output frame index. */
  private n = 0

  constructor(channels: number, fromRate: number, toRate: number) {
    if (!Number.isInteger(fromRate) || !Number.isInteger(toRate) || fromRate < 1 || toRate < 1) throw new Error('bad sample rate')
    const g = gcd(fromRate, toRate)
    this.channels = channels
    this.L = toRate / g
    this.M = fromRate / g
    this.table = buildTable(this.L, this.M)
    this.buf = Array.from({ length: channels }, () => new Float64Array(4096))
  }

  private append(input: Float32Array[]): void {
    const add = input[0]?.length ?? 0
    if (this.bufLen + add > this.buf[0]!.length) {
      const size = Math.max(this.buf[0]!.length * 2, this.bufLen + add)
      this.buf = this.buf.map((b) => {
        const nb = new Float64Array(size)
        nb.set(b.subarray(0, this.bufLen))
        return nb
      })
    }
    for (let c = 0; c < this.channels; c++) this.buf[c]!.set(input[c]!, this.bufLen)
    this.bufLen += add
    this.inTotal += add
  }

  /** Makes output frames while their last needed input index is < `limit` (absolute; frames >= inTotal read as zero). */
  private produce(limit: number, maxOut: number): Float32Array[] {
    const { taps, half, phases } = this.table
    const out: number[][] = Array.from({ length: this.channels }, () => [])
    const L = this.L
    const M = this.M
    while (this.n < maxOut) {
      const pos = this.n * M
      const i0 = Math.floor(pos / L)
      const first = i0 - (half - 1)
      if (first + taps - 1 >= limit) break
      const h = phases[pos - i0 * L]!
      for (let c = 0; c < this.channels; c++) {
        const b = this.buf[c]!
        let acc = 0
        for (let j = 0; j < taps; j++) {
          const idx = first + j
          if (idx < 0 || idx >= this.inTotal) continue
          acc += b[idx - this.bufStart]! * h[j]!
        }
        out[c]!.push(acc)
      }
      this.n++
    }
    this.trim(half)
    return out.map((a) => Float32Array.from(a))
  }

  /** Drops history no later output frame needs. */
  private trim(half: number): void {
    const needFrom = Math.floor((this.n * this.M) / this.L) - (half - 1)
    const drop = Math.min(this.bufLen, Math.max(0, needFrom - this.bufStart))
    if (drop < 8192) return
    for (const b of this.buf) b.copyWithin(0, drop, this.bufLen)
    this.bufLen -= drop
    this.bufStart += drop
  }

  push(input: Float32Array[]): Float32Array[] {
    if (input.length !== this.channels) throw new Error('channel count changed')
    this.append(input)
    return this.produce(this.inTotal, Number.MAX_SAFE_INTEGER)
  }

  /** Output frames still owed for an input of `this.inTotal` frames. */
  finish(): Float32Array[] {
    return this.produce(Number.MAX_SAFE_INTEGER, Math.ceil((this.inTotal * this.L) / this.M))
  }
}

/** Interleaved float32 little-endian bytes to planar channels. */
export function deinterleave(buf: Uint8Array, channels: number): Float32Array[] {
  const frames = Math.floor(buf.length / (4 * channels))
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const out = Array.from({ length: channels }, () => new Float32Array(frames))
  for (let f = 0; f < frames; f++) for (let c = 0; c < channels; c++) out[c]![f] = dv.getFloat32((f * channels + c) * 4, true)
  return out
}

/** Mono fold-down: the average of the channels (a centred sound keeps its level; nothing can clip that did not before). */
export function foldToMono(ch: Float32Array[]): Float32Array[] {
  if (ch.length === 1) return ch
  const n = ch[0]!.length
  const m = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (const c of ch) s += c[i]!
    m[i] = s / ch.length
  }
  return [m]
}

/**
 * Quantiser identical to the audio service's (native OfflineRender.h `put`): 32 bit = float bits; 16/24 bit: v = x * 2^(bits-1),
 * optional TPDF (u1 + u2 - 1) LSB from xorshift32, floor(v + 0.5), clamp. One generator per render, two draws per sample in channel
 * order frame by frame, so the stream does not depend on the chunking.
 */
export class Quantiser {
  private rng: number
  readonly bitDepth: 16 | 24 | 32
  readonly tpdf: boolean
  constructor(bitDepth: 16 | 24 | 32, tpdf: boolean, seed: number) {
    if (tpdf && bitDepth === 32) throw new Error('dither does not apply to 32-bit float')
    this.bitDepth = bitDepth
    this.tpdf = tpdf
    this.rng = (seed >>> 0) || 0x9e3779b9
  }

  private uniform(): number {
    let r = this.rng
    r = (r ^ (r << 13)) >>> 0
    r = (r ^ (r >>> 17)) >>> 0
    r = (r ^ (r << 5)) >>> 0
    this.rng = r
    return r / 4294967296
  }

  /** Planar float channels to interleaved little-endian bytes. Peak = largest |x| seen (before clamping). */
  write(ch: Float32Array[]): { bytes: Uint8Array; peak: number } {
    const frames = ch[0]?.length ?? 0
    const bps = this.bitDepth / 8
    const out = new Uint8Array(frames * ch.length * bps)
    const dv = new DataView(out.buffer)
    const scale = 2 ** (this.bitDepth - 1)
    let peak = 0
    let p = 0
    for (let f = 0; f < frames; f++) {
      for (const c of ch) {
        const x = Math.fround(c[f]!)
        const ax = Math.abs(x)
        if (ax > peak) peak = ax
        if (this.bitDepth === 32) {
          dv.setFloat32(p, x, true)
          p += 4
          continue
        }
        let v = x * scale
        if (this.tpdf) {
          const a = this.uniform()
          const b = this.uniform()
          v += a + b - 1
        }
        const q = Math.min(scale - 1, Math.max(-scale, Math.floor(v + 0.5)))
        const u = q < 0 ? q + 2 ** this.bitDepth : q
        for (let k = 0; k < bps; k++) out[p++] = Math.floor(u / 2 ** (8 * k)) & 0xff
      }
    }
    return { bytes: out, peak }
  }
}

/** Float renders in, finished PCM out: fold-down, resample, then quantise (dither last). */
export class ExportConverter {
  private readonly rs: Resampler | null
  private readonly q: Quantiser
  readonly inChannels: number
  readonly outChannels: number
  peak = 0
  constructor(o: { inChannels: number; mono: boolean; fromRate: number; toRate: number; bitDepth: 16 | 24 | 32; tpdf: boolean; seed: number }) {
    this.inChannels = o.inChannels
    this.outChannels = o.mono ? 1 : o.inChannels
    this.rs = o.fromRate === o.toRate ? null : new Resampler(this.outChannels, o.fromRate, o.toRate)
    this.q = new Quantiser(o.bitDepth, o.tpdf, o.seed)
  }
  private out(ch: Float32Array[]): Uint8Array {
    const r = this.q.write(ch)
    if (r.peak > this.peak) this.peak = r.peak
    return r.bytes
  }
  /** Interleaved float32 bytes from the engine. */
  push(floatBytes: Uint8Array): Uint8Array {
    let ch = deinterleave(floatBytes, this.inChannels)
    if (this.outChannels === 1) ch = foldToMono(ch)
    return this.out(this.rs ? this.rs.push(ch) : ch)
  }
  finish(): Uint8Array {
    return this.rs ? this.out(this.rs.finish()) : new Uint8Array(0)
  }
}
