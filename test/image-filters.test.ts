import test from 'node:test'
import assert from 'node:assert/strict'
import {
  IMAGE_FILTERS, IMAGE_FILTER_FAMILIES, IMAGE_FILTER_NAMES, IMAGE_FILTER_TOLERANCE, MAX_IMAGE_FILTERS, applyImageFilters, cleanImageFilters,
  imageFiltersActive, newImageFilter, type ImageFilterEntry, type ImageFilterName
} from '../src/shared/imageFilters'
import { IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL, checkImageBudget } from '../src/shared/imageBudget'
import { cleanQuickEdit, identityQuickEdit, isIdentityQuickEdit } from '../src/shared/imageQuickEdit'
import { IMAGE_FILTER_OPERATIONS } from '../src/shared/vor/imageFilterOps'

/** Smooth gradient plus a bright square, so blur/sharpen/distort have something to do. */
function picture(w: number, h: number): Uint8Array {
  const d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4
    const sq = x > w * 0.4 && x < w * 0.6 && y > h * 0.4 && y < h * 0.6
    d[o] = sq ? 250 : Math.round((x / w) * 200)
    d[o + 1] = sq ? 250 : Math.round((y / h) * 200)
    d[o + 2] = sq ? 250 : 90
    d[o + 3] = 255
  }
  return d
}
const entry = (name: ImageFilterName, params: Record<string, number> = {}): ImageFilterEntry => {
  const e = newImageFilter(name, name)
  return { ...e, params: { ...e.params, ...params } }
}
async function run(w: number, h: number, e: ImageFilterEntry): Promise<Uint8Array> {
  const d = picture(w, h)
  await applyImageFilters(d, w, h, [e])
  return d
}
const meanAbs = (a: Uint8Array, b: Uint8Array): number => {
  let s = 0, n = 0
  for (let i = 0; i < a.length; i += 4) { for (let c = 0; c < 3; c++) { s += Math.abs(a[i + c]! - b[i + c]!); n++ } }
  return s / n
}
/** Box-average downscale by an integer factor (RGBA). */
function down(d: Uint8Array, w: number, h: number, f: number): Uint8Array {
  const ow = w / f, oh = h / f
  const o = new Uint8Array(ow * oh * 4)
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) for (let c = 0; c < 4; c++) {
    let s = 0
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += d[((y * f + j) * w + x * f + i) * 4 + c]!
    o[(y * ow + x) * 4 + c] = Math.round(s / (f * f))
  }
  return o
}

test('the five families all have filters and every filter has typed, in-range defaults', () => {
  for (const f of IMAGE_FILTER_FAMILIES) assert.ok(IMAGE_FILTER_NAMES.some((n) => IMAGE_FILTERS[n].family === f), f)
  for (const n of IMAGE_FILTER_NAMES) for (const p of IMAGE_FILTERS[n].params) assert.ok(p.min <= p.default && p.default <= p.max, `${n}.${p.id}`)
})

test('every filter is declared in VOR with a matching id, group and params', () => {
  assert.equal(IMAGE_FILTER_OPERATIONS.length, IMAGE_FILTER_NAMES.length)
  for (const n of IMAGE_FILTER_NAMES) {
    const op = IMAGE_FILTER_OPERATIONS.find((o) => o.id === `image.${n}`)!
    assert.ok(op, n)
    assert.equal(op.group, 'image')
    assert.deepEqual(op.params.map((p) => p.id), IMAGE_FILTERS[n].params.map((p) => p.id))
    assert.ok(op.params.every((p) => p.drivers.includes('constant')))
  }
})

test('cleanImageFilters drops unknown names, clamps params, caps the list and is undefined when empty', () => {
  assert.equal(cleanImageFilters(undefined), undefined)
  assert.equal(cleanImageFilters([{ name: 'bogus' }, null, 7]), undefined)
  const c = cleanImageFilters([{ id: 'a', name: 'gaussianBlur', params: { radius: 99 } }, { id: 'a', name: 'vignette', enabled: false, params: { amount: 'x' } }])!
  assert.equal(c[0]!.params.radius, 1)
  assert.equal(c[1]!.params.amount, IMAGE_FILTERS.vignette.params[0]!.default)
  assert.equal(c[1]!.enabled, false)
  assert.notEqual(c[0]!.id, c[1]!.id)
  assert.equal(cleanImageFilters(Array.from({ length: 40 }, () => ({ name: 'border' })))!.length, MAX_IMAGE_FILTERS)
  assert.equal(cleanImageFilters([{ name: 'toString' }]), undefined)
})

test('save/reopen round-trip: filters survive JSON through the quick-edit stack, and old stacks still load', () => {
  const s = { ...identityQuickEdit(), filters: [entry('swirl', { amount: -0.5 }), entry('gaussianBlur', { radius: 0.3 })] }
  assert.equal(isIdentityQuickEdit(s), false)
  assert.deepEqual(cleanQuickEdit(JSON.parse(JSON.stringify(s))), cleanQuickEdit(s))
  assert.equal(cleanQuickEdit(s).filters!.length, 2)
  assert.equal(cleanQuickEdit({ version: 1, turn: 0, adjust: {} }).filters, undefined)
  // disabled or neutral entries are not an edit
  assert.equal(isIdentityQuickEdit({ ...identityQuickEdit(), filters: [{ ...entry('vignette'), enabled: false }, entry('gaussianBlur', { radius: 0 })] }), true)
})

test('neutral and disabled filters change nothing; the original array is only changed by active ones', async () => {
  const ref = picture(64, 48)
  for (const e of [entry('gaussianBlur', { radius: 0 }), { ...entry('swirl'), enabled: false }, entry('vignette', { amount: 0 })]) {
    assert.deepEqual(await run(64, 48, e), ref, e.name)
  }
  assert.equal(imageFiltersActive([entry('border', { width: 0 })]), false)
})

test('blur smooths, sharpen steepens edges, reduce-noise lowers noise', async () => {
  const w = 120, h = 90
  const ref = picture(w, h)
  const grad = (d: Uint8Array): number => { let s = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) s += Math.abs(d[(y * w + x + 1) * 4]! - d[(y * w + x - 1) * 4]!); return s }
  assert.ok(grad(await run(w, h, entry('gaussianBlur', { radius: 0.5 }))) < grad(ref))
  assert.ok(grad(await run(w, h, entry('motionBlur', { length: 0.5, angle: 0 }))) < grad(ref))
  assert.ok(grad(await run(w, h, entry('unsharpMask', { amount: 0.8 }))) > grad(ref))
  const noisy = picture(w, h)
  await applyImageFilters(noisy, w, h, [entry('addNoise', { amount: 0.6 })])
  const cleaned = Uint8Array.from(noisy)
  await applyImageFilters(cleaned, w, h, [entry('reduceNoise', { strength: 1 })])
  assert.ok(meanAbs(cleaned, ref) < meanAbs(noisy, ref), 'closer to the clean picture after reduce noise')
})

test('noise is seeded: same seed and size give identical bytes, another seed differs, mean stays near zero', async () => {
  const a = await run(80, 60, entry('addNoise', { amount: 0.5, seed: 3 }))
  const b = await run(80, 60, entry('addNoise', { amount: 0.5, seed: 3 }))
  const c = await run(80, 60, entry('addNoise', { amount: 0.5, seed: 4 }))
  assert.deepEqual(a, b)
  assert.notDeepEqual(a, c)
  const ref = picture(80, 60)
  let s = 0
  for (let i = 0; i < ref.length; i += 4) s += a[i + 1]! - ref[i + 1]!
  assert.ok(Math.abs(s / (ref.length / 4)) < 3, 'zero mean')
})

test('distort and render filters move/shade pixels, keep alpha and the picture size', async () => {
  const ref = picture(100, 80)
  for (const n of ['pinch', 'swirl', 'ripple', 'vignette', 'border'] as const) {
    const o = await run(100, 80, entry(n, { amount: 0.8, width: 0.6 }))
    assert.equal(o.length, ref.length)
    assert.ok(meanAbs(o, ref) > 0.2, `${n} changes the picture`)
    for (let i = 3; i < o.length; i += 4) assert.equal(o[i], 255)
  }
  const v = await run(100, 80, entry('vignette', { amount: 1, size: 0 }))
  assert.ok(v[(40 * 100 + 50) * 4]! >= 240, 'centre stays')
  assert.ok(v[0]! < 5, 'corner goes dark')
  const bd = await run(100, 80, entry('border', { width: 0.5, shade: 0 }))
  assert.equal(bd[0], 0)
  assert.equal(bd[(40 * 100 + 50) * 4], picture(100, 80)[(40 * 100 + 50) * 4])
})

test('preview vs export agreement: a 2x smaller render matches the downscaled full render within the documented tolerance', async () => {
  const W = 320, H = 240
  for (const e of [entry('gaussianBlur', { radius: 0.4 }), entry('motionBlur', { length: 0.4, angle: 30 }), entry('unsharpMask'), entry('pinch'), entry('swirl'), entry('ripple'), entry('vignette'), entry('border', { width: 0.3 })]) {
    const big = down(await run(W, H, e), W, H, 2)
    const small = await run(W / 2, H / 2, e)
    const err = meanAbs(big, small)
    assert.ok(err <= IMAGE_FILTER_TOLERANCE.meanAbsDiff, `${e.name}: mean abs diff ${err.toFixed(2)} > ${IMAGE_FILTER_TOLERANCE.meanAbsDiff}`)
  }
})

test('large-image budget: a 4 MP picture takes the 5 filter families stays within three transient copies (the gate surcharge) and yields to the event loop', async () => {
  const w = 2000, h = 2000
  const d = picture(w, h)
  let yields = 0
  const timer = setInterval(() => { yields++ }, 1)
  const before = process.memoryUsage().arrayBuffers
  let peak = 0
  const poll = setInterval(() => { peak = Math.max(peak, process.memoryUsage().arrayBuffers - before) }, 5)
  await applyImageFilters(d, w, h, [entry('gaussianBlur', { radius: 0.3 }), entry('unsharpMask'), entry('addNoise'), entry('swirl'), entry('vignette')])
  clearInterval(timer); clearInterval(poll)
  assert.ok(yields > 0, 'the event loop ran during the filters')
  assert.ok(peak <= IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL * w * h + 4 * w * h, `peak extra ${peak} bytes`)
  assert.ok(checkImageBudget(w, h, 64, true, true).estimatedBytes > checkImageBudget(w, h, 64, true).estimatedBytes)
})
