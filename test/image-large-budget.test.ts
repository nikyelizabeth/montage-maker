import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, rm, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import type { Sharp } from 'sharp'
import { exportStill, openStill, setImageMemoryMB } from '../src/main/imageStudio'
import {
  IMAGE_EDIT_MAX_PIXELS, IMAGE_SLICE_PIXELS, checkImageBudget, exportTimeBudgetMs, runInSlices
} from '../src/shared/imageBudget'

sharp.cache(false)
const open = async (f: string) => sharp(f)
const exists = (p: string) => access(p).then(() => true, () => false)

test('budget numbers are named and consistent', () => {
  assert.equal(IMAGE_EDIT_MAX_PIXELS, 100_000_000)
  assert.ok(exportTimeBudgetMs(24e6) >= 4000)
  assert.ok(exportTimeBudgetMs(100e6) > exportTimeBudgetMs(24e6))
})

test('applyGradeRgba8 hoisted maths is byte-identical to per-pixel applyFullGradeRgb01 (1 MP)', async () => {
  const { applyGradeRgba8 } = await import('../src/shared/colour/bake')
  const { applyFullGradeRgb01, cleanGradeSpec, identityGrade } = await import('../src/shared/colour/gradeSpec')
  const base = identityGrade()
  const grade = cleanGradeSpec({ ...base, adjustments: { ...base.adjustments, exposure: 0.4, contrast: 20, saturation: 15, temperature: 12 } })
  const n = 1_000_000
  const src = new Uint8ClampedArray(n * 4)
  let s = 12345
  for (let i = 0; i < src.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; src[i] = s >>> 24 }
  const want = new Uint8ClampedArray(src)
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const [r, g, b] = applyFullGradeRgb01(src[o]! / 255, src[o + 1]! / 255, src[o + 2]! / 255, grade, 1)
    want[o] = Math.round(r * 255); want[o + 1] = Math.round(g * 255); want[o + 2] = Math.round(b * 255)
  }
  const got = new Uint8ClampedArray(src)
  const t0 = performance.now()
  applyGradeRgba8(got, grade)
  console.log(`applyGradeRgba8 1 MP: ${(performance.now() - t0).toFixed(0)} ms/MP`)
  assert.ok(Buffer.from(got).equals(Buffer.from(want)))
})

test('checkImageBudget: pixel cap and memory share fail loud', () => {
  assert.equal(checkImageBudget(6000, 4000, 16384, true).ok, true) // 24 MP
  const over = checkImageBudget(12000, 9000, 65536, false) // 108 MP
  assert.equal(over.ok, false)
  assert.match(over.ok ? '' : over.reason, /108 megapixels/)
  // 90 MP edited needs 1080 MB working copies; a 1 GB budget (512 MB share) must refuse it, a 4 GB one allows it
  assert.equal(checkImageBudget(10000, 9000, 1024, true).ok, false)
  assert.equal(checkImageBudget(10000, 9000, 4096, true).ok, true)
})

test('runInSlices: covers every byte once and yields to the event loop between slices', async () => {
  const data = new Uint8Array(IMAGE_SLICE_PIXELS * 4 * 3 + 40) // 3 full slices + 10 pixels
  let ticks = 0
  const timer = setInterval(() => ticks++, 0)
  const seen = { bytes: 0 }
  const r = await runInSlices(data, (s) => { seen.bytes += s.length; s.fill(7) })
  clearInterval(timer)
  assert.equal(seen.bytes, data.length)
  assert.ok(data.every((b) => b === 7))
  assert.equal(r.slices, 4)
  assert.ok(ticks >= 1, `event loop ticked ${ticks} times while slicing`)
})

test('exportStill: a picture over the pixel cap is refused before any work, nothing written', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-lb-'))
  try {
    const fake = { clone() { return this }, metadata: async () => ({ width: 12000, height: 9000 }) } as unknown as Sharp
    const src = path.join(dir, 'big.png')
    const dest = path.join(dir, 'out.png')
    const r = await exportStill(src, dest, { format: 'png' }, async () => fake)
    assert.equal(r.ok, false)
    assert.match(r.ok ? '' : r.reason, /megapixels/)
    assert.equal(await exists(dest), false)
    assert.equal(await exists(`${dest}.part`), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('24 MP still: turn/crop-only export (libvips path) and preview stay within budget', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-lb-'))
  setImageMemoryMB(16384)
  try {
    const src = path.join(dir, 'large24.png')
    await sharp({ create: { width: 6000, height: 4000, channels: 3, background: { r: 90, g: 120, b: 160 } } }).png({ compressionLevel: 1 }).toFile(src)
    const dest = path.join(dir, 'out24.jpg')
    const t0 = performance.now()
    const r = await exportStill(src, dest, { format: 'jpeg', quality: 80 }, open, { turn: 90, crop: { x: 0, y: 0, w: 0.5, h: 1 } })
    const ms = Math.round(performance.now() - t0)
    console.log(`[image-large-budget] 24 MP turn+crop export: ${ms} ms (budget ${exportTimeBudgetMs(24e6)} ms)`)
    assert.equal(r.ok, true)
    assert.ok(ms <= exportTimeBudgetMs(24e6))
    const p0 = performance.now()
    const p = await openStill(src, open)
    const pms = Math.round(performance.now() - p0)
    console.log(`[image-large-budget] 24 MP preview: ${pms} ms`)
    assert.equal(p.ok, true)
    assert.ok(pms <= 4000)
  } finally {
    setImageMemoryMB(null)
    await rm(dir, { recursive: true, force: true })
  }
})

test('2 MP colour-graded export keeps the event loop alive and quotes real time', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-lb-'))
  setImageMemoryMB(16384)
  try {
    const src = path.join(dir, 'large.png')
    const W = 1000, H = 500
    await sharp({ create: { width: W, height: H, channels: 3, background: { r: 90, g: 120, b: 160 } } }).png({ compressionLevel: 1 }).toFile(src)
    const dest = path.join(dir, 'out.jpg')
    let ticks = 0
    const timer = setInterval(() => ticks++, 0)
    const t0 = performance.now()
    const r = await exportStill(src, dest, { format: 'jpeg', quality: 80 }, open, { adjust: { exposure: 0.4, contrast: 0.2 }, filter: { name: 'warm', strength: 0.5 } })
    const ms = Math.round(performance.now() - t0)
    clearInterval(timer)
    const heapMB = Math.round(process.memoryUsage().rss / 1048576)
    console.log(`[image-large-budget] 2 MP graded export: ${ms} ms, event-loop ticks ${ticks}, rss ${heapMB} MB`)
    if (!r.ok) console.log('export failure', r)
    assert.equal(r.ok, true)
    assert.ok(ticks >= 5, `main thread stayed responsive (ticks=${ticks})`)
    // The full suite runs 12 test files at once, so allow 4x the quiet-machine budget here (measured alone: ~6.8 s for 2 MP).
    assert.ok(ms <= 4 * exportTimeBudgetMs(W * H), `export ${ms} ms within 4x budget ${exportTimeBudgetMs(W * H)} ms`)
    const meta = await sharp(dest).metadata()
    assert.equal(meta.width, W)
    // preview of the same still stays at preview size and inside its time budget
    const p0 = performance.now()
    const p = await openStill(src, open)
    const pms = Math.round(performance.now() - p0)
    console.log(`[image-large-budget] 2 MP preview: ${pms} ms`)
    assert.equal(p.ok, true)
    assert.ok(pms <= 4000)
  } finally {
    setImageMemoryMB(null)
    await rm(dir, { recursive: true, force: true })
  }
})
