import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {
  applyLocalAdjustmentsRgba8, cleanLocalAdjustments, defaultLocalAdjustment, localMaskGray, localAdjustmentsActive,
  rasterizePaint, simplifyLasso, PAINT_RASTER_MAX, MAX_LOCAL_ADJUSTMENTS, type LocalAdjustment
} from '../src/shared/imageMasks'
import { cleanQuickEdit, identityQuickEdit, isIdentityQuickEdit } from '../src/shared/imageQuickEdit'
import { applyQuickEdit } from '../src/main/imageStudio'
import { decoyAllows } from '../src/main/decoy'

const grey = (w: number, h: number, v = 100): Uint8ClampedArray => {
  const a = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) { a[i * 4] = v; a[i * 4 + 1] = v; a[i * 4 + 2] = v; a[i * 4 + 3] = 255 }
  return a
}
const bright = (l: LocalAdjustment): LocalAdjustment => ({ ...l, adjust: { ...l.adjust, exposure: 1 } })
const at = (a: Uint8ClampedArray | Uint8Array, w: number, x: number, y: number): number => a[(y * w + x) * 4]!

test('rect selection brightens only inside; alpha and outside untouched', () => {
  const w = 20, h = 20, px = grey(w, h)
  const l = bright({ ...defaultLocalAdjustment('rect'), parts: [{ id: 'p0', combine: 'add', source: { kind: 'shape', shape: { id: 's', shape: 'rect', x: 0, y: 0, w: 0.5, h: 1 } } }] })
  applyLocalAdjustmentsRgba8(px, w, h, [l])
  assert.ok(at(px, w, 2, 10) > 100, 'inside brighter')
  assert.equal(at(px, w, 17, 10), 100, 'outside unchanged')
  assert.equal(px[3], 255)
})

test('add / subtract / intersect / invert combine as documented', () => {
  const w = 20, h = 20
  const rect = (id: string, x: number, wd: number) => ({ kind: 'shape' as const, shape: { id, shape: 'rect' as const, x, y: 0, w: wd, h: 1 } })
  const mk = (parts: LocalAdjustment['parts'], invert = false): LocalAdjustment => ({ id: 'l', parts, invert, adjust: { ...defaultLocalAdjustment('rect').adjust, exposure: 1 } })
  const g = (l: LocalAdjustment) => localMaskGray(l, w, h)
  const idx = (x: number) => 10 * w + x
  const add = g(mk([{ id: 'a', combine: 'add', source: rect('a', 0, 0.5) }, { id: 'b', combine: 'add', source: rect('b', 0.5, 0.25) }]))
  assert.equal(add[idx(2)], 255); assert.equal(add[idx(12)], 255); assert.equal(add[idx(18)], 0)
  const sub = g(mk([{ id: 'a', combine: 'add', source: rect('a', 0, 1) }, { id: 'b', combine: 'subtract', source: rect('b', 0, 0.5) }]))
  assert.equal(sub[idx(2)], 0); assert.equal(sub[idx(15)], 255)
  const inter = g(mk([{ id: 'a', combine: 'add', source: rect('a', 0, 0.6) }, { id: 'b', combine: 'intersect', source: rect('b', 0.4, 0.6) }]))
  assert.equal(inter[idx(2)], 0); assert.equal(inter[idx(10)], 255); assert.equal(inter[idx(18)], 0)
  const inv = g(mk([{ id: 'a', combine: 'add', source: rect('a', 0, 0.5) }], true))
  assert.equal(inv[idx(2)], 0); assert.equal(inv[idx(15)], 255)
})

test('feather softens the edge; linear and radial gradients fall off', () => {
  const w = 40, h = 40
  const feathered = defaultLocalAdjustment('ellipse')
  const g = localMaskGray(feathered, w, h)
  assert.equal(g[20 * w + 20], 255)
  const edge = [...g.subarray(20 * w, 21 * w)].filter((v) => v > 0 && v < 255)
  assert.ok(edge.length > 0, 'soft pixels exist at the edge')
  const lin = localMaskGray(defaultLocalAdjustment('linear'), w, h)
  assert.ok(lin[2 * w + 20]! > lin[20 * w + 20]! && lin[20 * w + 20]! > lin[35 * w + 20]!, 'linear decreases along the line')
  const rad = localMaskGray(defaultLocalAdjustment('radial'), w, h)
  assert.equal(rad[20 * w + 20], 255); assert.equal(rad[0], 0)
})

test('lasso polygon and painted strokes select; eraser removes; paint raster is bounded', () => {
  const w = 20, h = 20
  const tri = { id: 'l', adjust: { ...defaultLocalAdjustment('rect').adjust, exposure: 1 }, parts: [{ id: 'p', combine: 'add' as const, source: { kind: 'shape' as const, shape: { id: 's', shape: 'polygon' as const, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }] } } }] }
  const t = localMaskGray(tri, w, h)
  assert.equal(t[2 * w + 2], 255); assert.equal(t[18 * w + 18], 0)
  const stroke = { points: [{ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }], radius: 0.1, hardness: 1 }
  const painted = { id: 'l', adjust: tri.adjust, parts: [{ id: 'p', combine: 'add' as const, source: { kind: 'paint' as const, strokes: [stroke] } }] }
  assert.equal(localMaskGray(painted, w, h)[10 * w + 10], 255)
  assert.equal(localMaskGray(painted, w, h)[0], 0)
  const erased = { ...painted, parts: [{ ...painted.parts[0]!, source: { kind: 'paint' as const, strokes: [stroke, { ...stroke, erase: true, radius: 0.2 }] } }] }
  assert.equal(localMaskGray(erased, w, h)[10 * w + 10], 0)
  const big = rasterizePaint([stroke], 60_000, 40_000)
  assert.ok(Math.max(big.w, big.h) <= PAINT_RASTER_MAX)
  assert.equal(simplifyLasso(Array.from({ length: 500 }, (_, i) => ({ x: i / 500, y: 0 })), 64).length, 64)
})

test('hostile input is cleaned; stack round-trips JSON; identity stays identity', () => {
  assert.equal(cleanLocalAdjustments('x'), undefined)
  assert.equal(cleanLocalAdjustments([{ parts: [{ source: { kind: 'nope' } }] }]), undefined)
  const many = Array.from({ length: 30 }, () => bright(defaultLocalAdjustment('radial')))
  assert.equal(cleanLocalAdjustments(many)!.length, MAX_LOCAL_ADJUSTMENTS)
  const wild = cleanLocalAdjustments([{ ...bright(defaultLocalAdjustment('radial')), adjust: { exposure: 99, contrast: NaN }, opacity: 7 }])!
  assert.equal(wild[0]!.adjust.exposure, 5); assert.equal(wild[0]!.adjust.contrast, 0); assert.equal(wild[0]!.opacity, undefined)
  const stack = { ...identityQuickEdit(), local: [bright(defaultLocalAdjustment('linear'))] }
  assert.ok(!isIdentityQuickEdit(stack))
  const again = cleanQuickEdit(JSON.parse(JSON.stringify(stack)))
  assert.deepEqual(again, cleanQuickEdit(stack))
  assert.ok(localAdjustmentsActive(again.local))
  assert.ok(isIdentityQuickEdit({ ...identityQuickEdit(), local: [defaultLocalAdjustment('radial')] }), 'a local adjustment that changes nothing is identity')
  assert.equal(cleanQuickEdit({ version: 1, turn: 0 }).local, undefined, 'old stacks have no local field')
})

test('applyQuickEdit renders the local adjustment through the shared pipeline; the source buffer is untouched', async () => {
  const w = 40, h = 40
  const src = Buffer.alloc(w * h * 3, 100)
  const stack = { ...identityQuickEdit(), local: [bright({ ...defaultLocalAdjustment('rect'), parts: [{ id: 'p', combine: 'add', source: { kind: 'shape', shape: { id: 's', shape: 'rect', x: 0, y: 0, w: 0.5, h: 1 } } }] })] }
  const out = await (await applyQuickEdit(sharp(src, { raw: { width: w, height: h, channels: 3 } }), stack)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.ok(out.data[(20 * w + 5) * 4]! > 100)
  assert.equal(out.data[(20 * w + 35) * 4], 100)
  assert.equal(src[0], 100)
})

test('masks add no decoy channel', () => {
  for (const ch of ['image:masks', 'image:studio:masks']) assert.equal(decoyAllows(ch), false)
})
