// qa:ui visual diff helpers: a small PNG decoder (8-bit grey/RGB/RGBA/grey+alpha, non-interlaced; what the harness screenshots are) and an image diff.
// No dependency: node:zlib only. Pure functions, unit-tested in test/ui/qaUi.test.ts.
import { inflateSync } from 'node:zlib'

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 }

/** Decodes a PNG buffer to { width, height, data } with RGBA bytes. Throws on anything unsupported (never guesses). */
export function decodePng(buf) {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG')
  let pos = 8
  let width = 0
  let height = 0
  let colorType = -1
  const idat = []
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('latin1', pos + 4, pos + 8)
    const body = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8) throw new Error(`unsupported PNG bit depth ${body[8]}`)
      colorType = body[9]
      if (body[12] !== 0) throw new Error('interlaced PNG not supported')
    } else if (type === 'IDAT') idat.push(body)
    else if (type === 'IEND') break
    pos += 12 + len
  }
  const ch = CHANNELS[colorType]
  if (!ch) throw new Error(`unsupported PNG color type ${colorType}`)
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * ch
  if (raw.length < (stride + 1) * height) throw new Error('truncated PNG data')
  const cur = Buffer.alloc(stride)
  let prev = Buffer.alloc(stride)
  const out = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0
      const b = prev[x]
      const c = x >= ch ? prev[x - ch] : 0
      let v = line[x]
      if (ft === 1) v += a
      else if (ft === 2) v += b
      else if (ft === 3) v += (a + b) >> 1
      else if (ft === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      } else if (ft !== 0) throw new Error(`bad PNG filter ${ft}`)
      cur[x] = v & 255
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      const i = x * ch
      if (ch === 1 || ch === 2) {
        out[o] = out[o + 1] = out[o + 2] = cur[i]
        out[o + 3] = ch === 2 ? cur[i + 1] : 255
      } else {
        out[o] = cur[i]
        out[o + 1] = cur[i + 1]
        out[o + 2] = cur[i + 2]
        out[o + 3] = ch === 4 ? cur[i + 3] : 255
      }
    }
    prev = Buffer.from(cur)
  }
  return { width, height, data: out }
}

/**
 * Compares two decoded images. A pixel differs when any channel differs by more than `tolerance` (0..255).
 * Different sizes are a full mismatch (ratio 1). Returns { sizeMismatch, differing, total, ratio }.
 */
export function diffImages(a, b, tolerance = 8) {
  if (a.width !== b.width || a.height !== b.height) return { sizeMismatch: true, differing: Math.max(a.width * a.height, b.width * b.height), total: Math.max(a.width * a.height, b.width * b.height), ratio: 1 }
  const total = a.width * a.height
  let differing = 0
  let x0 = a.width, y0 = a.height, x1 = -1, y1 = -1 // bounding box of the differing pixels (to find what changes between identical runs)
  for (let i = 0; i < total; i++) {
    const o = i * 4
    if (Math.abs(a.data[o] - b.data[o]) > tolerance || Math.abs(a.data[o + 1] - b.data[o + 1]) > tolerance || Math.abs(a.data[o + 2] - b.data[o + 2]) > tolerance) {
      differing++
      const x = i % a.width, y = (i - x) / a.width
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return { sizeMismatch: false, differing, total, ratio: total ? differing / total : 0, bbox: differing ? { x0, y0, x1, y1 } : null }
}
