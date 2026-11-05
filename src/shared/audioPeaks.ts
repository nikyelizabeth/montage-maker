/**
 * Waveform peak data (DAW-B7c). Pure and Electron-free: used by the peak worker, the cache and the tests.
 * Per block of `blockFrames` project-rate frames we keep min/max of the left and right channel as int16 (value * 32767).
 * File layout (little endian): "MMPK1\0" (6) | u32 blockFrames | u32 sampleRate | u32 totalFrames | u32 blocks | blocks * 4 * int16
 * (Lmin, Lmax, Rmin, Rmax).
 */
export const PEAK_MAGIC = 'MMPK1\0'
export const PEAK_HEADER_BYTES = 22
export const DEFAULT_PEAK_BLOCK_FRAMES = 256

export interface PeakData {
  blockFrames: number
  sampleRate: number
  totalFrames: number
  /** 4 values per block: Lmin, Lmax, Rmin, Rmax (int16). */
  data: Int16Array
}

const q = (v: number): number => Math.max(-32767, Math.min(32767, Math.round(v * 32767)))

/** Accumulates interleaved stereo float chunks (any chunk sizes) into peak blocks. */
export class PeakBuilder {
  private out: number[] = []
  private inBlock = 0
  private mn = [Infinity, Infinity]
  private mx = [-Infinity, -Infinity]
  private frames = 0

  readonly sampleRate: number
  readonly blockFrames: number

  constructor(sampleRate: number, blockFrames = DEFAULT_PEAK_BLOCK_FRAMES) {
    this.sampleRate = sampleRate
    this.blockFrames = blockFrames
    if (!Number.isInteger(blockFrames) || blockFrames < 1) throw new Error('bad block size')
  }

  push(stereo: Float32Array): void {
    const n = stereo.length >> 1
    for (let f = 0; f < n; f++) {
      for (let c = 0; c < 2; c++) {
        const v = stereo[f * 2 + c]!
        if (v < this.mn[c]!) this.mn[c] = v
        if (v > this.mx[c]!) this.mx[c] = v
      }
      if (++this.inBlock === this.blockFrames) this.flush()
    }
    this.frames += n
  }

  private flush(): void {
    this.out.push(q(this.mn[0]!), q(this.mx[0]!), q(this.mn[1]!), q(this.mx[1]!))
    this.inBlock = 0
    this.mn = [Infinity, Infinity]
    this.mx = [-Infinity, -Infinity]
  }

  finish(): PeakData {
    if (this.inBlock > 0) this.flush()
    return { blockFrames: this.blockFrames, sampleRate: this.sampleRate, totalFrames: this.frames, data: Int16Array.from(this.out) }
  }
}

export function encodePeaks(p: PeakData): Buffer {
  const blocks = p.data.length / 4
  const b = Buffer.alloc(PEAK_HEADER_BYTES + p.data.length * 2)
  b.write(PEAK_MAGIC, 0, 'latin1')
  b.writeUInt32LE(p.blockFrames, 6)
  b.writeUInt32LE(p.sampleRate, 10)
  b.writeUInt32LE(p.totalFrames, 14)
  b.writeUInt32LE(blocks, 18)
  for (let i = 0; i < p.data.length; i++) b.writeInt16LE(p.data[i]!, PEAK_HEADER_BYTES + i * 2)
  return b
}

/** Returns null for anything malformed (the cache then recomputes). */
export function decodePeaks(b: Uint8Array): PeakData | null {
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength)
  if (buf.length < PEAK_HEADER_BYTES || buf.toString('latin1', 0, 6) !== PEAK_MAGIC) return null
  const blockFrames = buf.readUInt32LE(6)
  const sampleRate = buf.readUInt32LE(10)
  const totalFrames = buf.readUInt32LE(14)
  const blocks = buf.readUInt32LE(18)
  if (blockFrames < 1 || buf.length !== PEAK_HEADER_BYTES + blocks * 8) return null
  if (blocks !== Math.ceil(totalFrames / blockFrames)) return null
  const data = new Int16Array(blocks * 4)
  for (let i = 0; i < data.length; i++) data[i] = buf.readInt16LE(PEAK_HEADER_BYTES + i * 2)
  return { blockFrames, sampleRate, totalFrames, data }
}
