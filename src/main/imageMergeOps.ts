/**
 * Image merge pixel ops (IMG-merges). First-party MIT algorithms over RGBA8 via sharp/libvips decode.
 * No GPL stitchers; no OpenCV; no network. Callers own I/O and job cancel.
 */
import sharp, { type Sharp } from 'sharp'
import { runInSlices } from '../shared/imageBudget'
import type { ImageMergeMode } from '../shared/imageMerges'

export interface RgbaFrame {
  width: number
  height: number
  data: Buffer
}

export type StillLoader = (file: string) => Promise<RgbaFrame>

const yieldTick = (): Promise<void> => new Promise((r) => setImmediate(r))

async function ensureSameSize(frames: RgbaFrame[], signal?: AbortSignal): Promise<RgbaFrame[]> {
  const w = Math.max(...frames.map((f) => f.width))
  const h = Math.max(...frames.map((f) => f.height))
  const out: RgbaFrame[] = []
  for (const f of frames) {
    if (signal?.aborted) throw new Error('cancelled')
    if (f.width === w && f.height === h) {
      out.push(f)
      continue
    }
    const buf = await sharp(f.data, { raw: { width: f.width, height: f.height, channels: 4 } })
      .resize(w, h, { fit: 'fill' })
      .ensureAlpha()
      .raw()
      .toBuffer()
    out.push({ width: w, height: h, data: buf })
    await yieldTick()
  }
  return out
}

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Mertens-style exposure fusion weights (contrast × saturation × well-exposedness). */
export async function mergeHdrRgba(framesIn: RgbaFrame[], signal?: AbortSignal): Promise<RgbaFrame> {
  const frames = await ensureSameSize(framesIn, signal)
  const { width, height } = frames[0]!
  const n = width * height
  const out = Buffer.alloc(n * 4)
  const weightSum = new Float64Array(n)
  const accR = new Float64Array(n)
  const accG = new Float64Array(n)
  const accB = new Float64Array(n)
  const accA = new Float64Array(n)

  for (const frame of frames) {
    if (signal?.aborted) throw new Error('cancelled')
    const d = frame.data
    let offset = 0
    await runInSlices(d, (slice) => {
      const px0 = (offset / 4) | 0
      for (let i = 0; i < slice.length; i += 4) {
        const p = px0 + (i >> 2)
        const r = slice[i]! / 255
        const g = slice[i + 1]! / 255
        const b = slice[i + 2]! / 255
        const a = slice[i + 3]! / 255
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        const sat = max - min
        const lum = luminance(r, g, b)
        const x = p % width
        const y = (p / width) | 0
        let contrast = 0
        if (x + 1 < width) {
          const q = (p + 1) * 4
          contrast += Math.abs(lum - luminance(d[q]! / 255, d[q + 1]! / 255, d[q + 2]! / 255))
        }
        if (y + 1 < height) {
          const q = (p + width) * 4
          contrast += Math.abs(lum - luminance(d[q]! / 255, d[q + 1]! / 255, d[q + 2]! / 255))
        }
        const well = Math.exp(-12.5 * (lum - 0.5) * (lum - 0.5))
        const wgt = Math.max(1e-6, (contrast + 0.01) * (sat + 0.01) * well)
        weightSum[p]! += wgt
        accR[p]! += r * wgt
        accG[p]! += g * wgt
        accB[p]! += b * wgt
        accA[p]! += a * wgt
      }
      offset += slice.length
    })
    await yieldTick()
  }

  for (let p = 0; p < n; p++) {
    const w = weightSum[p]! || 1
    const o = p * 4
    out[o] = Math.min(255, Math.round((accR[p]! / w) * 255))
    out[o + 1] = Math.min(255, Math.round((accG[p]! / w) * 255))
    out[o + 2] = Math.min(255, Math.round((accB[p]! / w) * 255))
    out[o + 3] = Math.min(255, Math.round((accA[p]! / w) * 255))
  }
  return { width, height, data: out }
}

/** Per-pixel max of local Laplacian energy (3×3) picks the sharpest sample. */
export async function mergeFocusRgba(framesIn: RgbaFrame[], signal?: AbortSignal): Promise<RgbaFrame> {
  const frames = await ensureSameSize(framesIn, signal)
  const { width, height } = frames[0]!
  const n = width * height
  const out = Buffer.alloc(n * 4)
  const energies: Float64Array[] = []

  for (const frame of frames) {
    if (signal?.aborted) throw new Error('cancelled')
    const e = new Float64Array(n)
    const d = frame.data
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const p = y * width + x
        const c = luminance(d[p * 4]! / 255, d[p * 4 + 1]! / 255, d[p * 4 + 2]! / 255)
        let lap = -4 * c
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ] as const) {
          const q = (y + dy) * width + (x + dx)
          lap += luminance(d[q * 4]! / 255, d[q * 4 + 1]! / 255, d[q * 4 + 2]! / 255)
        }
        e[p] = lap * lap
      }
    }
    energies.push(e)
    await yieldTick()
  }

  for (let p = 0; p < n; p++) {
    let bi = 0
    let bv = -1
    for (let i = 0; i < energies.length; i++) {
      const v = energies[i]![p]!
      if (v > bv) {
        bv = v
        bi = i
      }
    }
    frames[bi]!.data.copy(out, p * 4, p * 4, p * 4 + 4)
  }
  return { width, height, data: out }
}

/** Normalised cross-correlation of a vertical strip to estimate horizontal overlap (0.1..0.7 of min width). */
function estimateOverlap(left: RgbaFrame, right: RgbaFrame): number {
  const h = Math.min(left.height, right.height)
  const minW = Math.min(left.width, right.width)
  const maxO = Math.min(Math.floor(minW * 0.7), minW - 4)
  const minO = Math.max(8, Math.floor(minW * 0.1))
  let bestO = Math.floor(minW * 0.3)
  let bestScore = -Infinity
  const step = Math.max(1, Math.floor((maxO - minO) / 24))
  for (let o = minO; o <= maxO; o += step) {
    let sum = 0
    let n = 0
    const rows = Math.max(1, Math.floor(h / 16))
    for (let yi = 0; yi < rows; yi++) {
      const y = Math.floor((yi * (h - 1)) / Math.max(1, rows - 1))
      for (let x = 0; x < o; x += 4) {
        const li = (y * left.width + (left.width - o + x)) * 4
        const ri = (y * right.width + x) * 4
        const lv = luminance(left.data[li]! / 255, left.data[li + 1]! / 255, left.data[li + 2]! / 255)
        const rv = luminance(right.data[ri]! / 255, right.data[ri + 1]! / 255, right.data[ri + 2]! / 255)
        sum += 1 - Math.abs(lv - rv)
        n++
      }
    }
    const score = n ? sum / n : -Infinity
    if (score > bestScore) {
      bestScore = score
      bestO = o
    }
  }
  return bestO
}

/** Left-to-right horizontal stitch with linear blend in the overlap (first-party; no feature warp). */
export async function mergePanoramaRgba(framesIn: RgbaFrame[], signal?: AbortSignal): Promise<RgbaFrame> {
  if (framesIn.length < 2) throw new Error('Panorama needs at least two pictures.')
  let acc = framesIn[0]!
  for (let i = 1; i < framesIn.length; i++) {
    if (signal?.aborted) throw new Error('cancelled')
    const next = framesIn[i]!
    const h = Math.max(acc.height, next.height)
    const sizedAcc =
      acc.height === h
        ? acc
        : {
            width: acc.width,
            height: h,
            data: await sharp(acc.data, { raw: { width: acc.width, height: acc.height, channels: 4 } })
              .resize(acc.width, h, { fit: 'fill' })
              .ensureAlpha()
              .raw()
              .toBuffer()
          }
    const sizedNext =
      next.height === h
        ? next
        : {
            width: next.width,
            height: h,
            data: await sharp(next.data, { raw: { width: next.width, height: next.height, channels: 4 } })
              .resize(next.width, h, { fit: 'fill' })
              .ensureAlpha()
              .raw()
              .toBuffer()
          }
    const overlap = estimateOverlap(sizedAcc, sizedNext)
    const width = sizedAcc.width + sizedNext.width - overlap
    const out = Buffer.alloc(width * h * 4)
    // Copy left
    for (let y = 0; y < h; y++) {
      sizedAcc.data.copy(out, (y * width) * 4, y * sizedAcc.width * 4, (y + 1) * sizedAcc.width * 4)
    }
    // Blend overlap + copy right remainder
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < sizedNext.width; x++) {
        const destX = sizedAcc.width - overlap + x
        const di = (y * width + destX) * 4
        const si = (y * sizedNext.width + x) * 4
        if (x < overlap) {
          const t = overlap <= 1 ? 1 : x / (overlap - 1)
          const li = (y * sizedAcc.width + (sizedAcc.width - overlap + x)) * 4
          for (let c = 0; c < 4; c++) {
            const L = sizedAcc.data[li + c]!
            const R = sizedNext.data[si + c]!
            out[di + c] = Math.round(L * (1 - t) + R * t)
          }
        } else {
          sizedNext.data.copy(out, di, si, si + 4)
        }
      }
    }
    acc = { width, height: h, data: out }
    await yieldTick()
  }
  return acc
}

export async function runImageMerge(
  mode: ImageMergeMode,
  frames: RgbaFrame[],
  signal?: AbortSignal
): Promise<RgbaFrame> {
  if (mode === 'hdr') return mergeHdrRgba(frames, signal)
  if (mode === 'focus') return mergeFocusRgba(frames, signal)
  return mergePanoramaRgba(frames, signal)
}

/** Load stills to RGBA8 via a sharp opener (shared images.openImage path). */
export async function loadRgbaFrames(
  paths: readonly string[],
  openImage: (file: string) => Promise<Sharp>,
  signal?: AbortSignal
): Promise<RgbaFrame[]> {
  const out: RgbaFrame[] = []
  for (const p of paths) {
    if (signal?.aborted) throw new Error('cancelled')
    const img = await openImage(p)
    const raw = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    out.push({ width: raw.info.width, height: raw.info.height, data: raw.data })
    await yieldTick()
  }
  return out
}
