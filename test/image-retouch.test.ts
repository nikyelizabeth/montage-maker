import test from 'node:test'
import assert from 'node:assert/strict'
import {
  IMAGE_RETOUCH_TOLERANCE, MAX_RETOUCH_OPS, RETOUCH_TOOLS, applyImageRetouch, cleanRetouch, imageRetouchActive, retouchIsNeutral, type RetouchOp, type RetouchTool
} from '../src/shared/imageRetouch'
import { checkImageBudget } from '../src/shared/imageBudget'
import { cleanQuickEdit, identityQuickEdit, isIdentityQuickEdit } from '../src/shared/imageQuickEdit'

/** Flat grey picture with a vertical gradient; optional dark blemish square at the centre. */
function picture(w: number, h: number, blemish = false): Uint8Array {
  const d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4
    const v = 100 + Math.round((y / h) * 60)
    const spot = blemish && Math.abs(x - w / 2) < w * 0.03 && Math.abs(y - h / 2) < h * 0.03
    d[o] = d[o + 1] = d[o + 2] = spot ? 20 : v
    d[o + 3] = 255
  }
  return d
}
const op = (tool: RetouchTool, over: Partial<RetouchOp> = {}): RetouchOp => ({
  id: tool, tool, enabled: true, points: [{ x: 0.5, y: 0.5 }], radius: 0.1, hardness: 0.8, strength: 1,
  ...(tool === 'clone' || tool === 'heal' ? { source: { dx: 0.3, dy: 0 } } : {}), ...over
})
const px = (d: Uint8Array, w: number, x: number, y: number): number => d[(y * w + x) * 4]!
const meanAbs = (a: Uint8Array, b: Uint8Array): number => {
  let s = 0, n = 0
  for (let i = 0; i < a.length; i += 4) { for (let c = 0; c < 3; c++) { s += Math.abs(a[i + c]! - b[i + c]!); n++ } }
  return s / n
}
async function run(w: number, h: number, ops: RetouchOp[], blemish = false): Promise<{ before: Uint8Array; after: Uint8Array }> {
  const before = picture(w, h, blemish)
  const after = Uint8Array.from(before)
  await applyImageRetouch(after, w, h, ops)
  return { before, after }
}

test('all eight tools are declared and clean round-trips', () => {
  assert.deepEqual([...RETOUCH_TOOLS], ['clone', 'heal', 'spotHeal', 'dodge', 'burn', 'blur', 'sharpen', 'smudge'])
  const ops = RETOUCH_TOOLS.map((t) => op(t))
  assert.deepEqual(cleanRetouch(JSON.parse(JSON.stringify(ops))), ops)
})

test('hostile input is dropped or clamped, the list is capped', () => {
  assert.equal(cleanRetouch(undefined), undefined)
  assert.equal(cleanRetouch('x'), undefined)
  assert.equal(cleanRetouch([{ tool: 'liquify', points: [{ x: 0.5, y: 0.5 }] }, { tool: 'blur', points: [] }, null, 4]), undefined)
  const c = cleanRetouch([{ tool: 'dodge', id: 'bad id!', points: [{ x: 9, y: -3, p: 7 }, { x: NaN, y: 0 }], radius: 99, hardness: -1, strength: 5, range: 'nope' }])!
  assert.equal(c.length, 1)
  assert.deepEqual(c[0]!.points, [{ x: 1, y: 0, p: 1 }])
  assert.equal(c[0]!.radius, 0.5); assert.equal(c[0]!.hardness, 0); assert.equal(c[0]!.strength, 1)
  assert.equal(c[0]!.range, undefined); assert.equal(c[0]!.id, 'r1')
  const many = Array.from({ length: MAX_RETOUCH_OPS + 9 }, (_, i) => ({ tool: 'blur', id: `b${i}`, points: [{ x: 0.1, y: 0.1 }] }))
  assert.equal(cleanRetouch(many)!.length, MAX_RETOUCH_OPS)
  const dup = cleanRetouch([{ tool: 'blur', id: 'a', points: [{ x: 0.1, y: 0.1 }] }, { tool: 'blur', id: 'a', points: [{ x: 0.2, y: 0.2 }] }])!
  assert.notEqual(dup[0]!.id, dup[1]!.id)
})

test('a clone or heal stroke without a source, or with no strength, is neutral and the stack stays identity', () => {
  assert.equal(retouchIsNeutral(op('clone', { source: undefined })), true)
  assert.equal(retouchIsNeutral(op('heal', { source: { dx: 0, dy: 0 } })), true)
  assert.equal(retouchIsNeutral(op('blur', { strength: 0 })), true)
  assert.equal(imageRetouchActive([op('blur', { strength: 0 })]), false)
  assert.equal(imageRetouchActive([op('blur', { enabled: false })]), false)
  assert.equal(isIdentityQuickEdit({ ...identityQuickEdit(), retouch: [op('blur', { strength: 0 })] }), true)
  assert.equal(isIdentityQuickEdit({ ...identityQuickEdit(), retouch: [op('blur')] }), false)
  assert.deepEqual(cleanQuickEdit({ retouch: [op('burn')] }).retouch, [op('burn')])
})

test('clone copies the source and leaves the rest of the picture alone', async () => {
  const w = 100, h = 100
  const before = picture(w, h)
  for (let y = 60; y < 80; y++) for (let x = 75; x < 85; x++) before[(y * w + x) * 4] = 255 // marker at the source side
  const after = Uint8Array.from(before)
  await applyImageRetouch(after, w, h, [op('clone', { points: [{ x: 0.5, y: 0.7 }], radius: 0.05, source: { dx: 0.3, dy: 0 } })])
  assert.equal(px(after, w, 50, 70), 255, 'the brush centre reads the marker 30 px to the right')
  assert.equal(px(after, w, 10, 10), px(before, w, 10, 10), 'far away is untouched')
  assert.equal(px(after, w, 90, 90), px(before, w, 90, 90))
})

test('heal matches the surrounding tone where a clone would not', async () => {
  const w = 100, h = 100
  const mk = (): Uint8Array => { const d = picture(w, h); for (let y = 0; y < h; y++) for (let x = 60; x < w; x++) { const o = (y * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = 200 } return d }
  const stroke = { points: [{ x: 0.4, y: 0.5 }], radius: 0.06, source: { dx: 0.35, dy: 0 } }
  const cloned = mk(); await applyImageRetouch(cloned, w, h, [op('clone', stroke)])
  const healed = mk(); await applyImageRetouch(healed, w, h, [op('heal', stroke)])
  const want = px(mk(), w, 40, 50)
  assert.ok(Math.abs(px(cloned, w, 40, 50) - want) > 50, 'clone brings the bright patch')
  assert.ok(Math.abs(px(healed, w, 40, 50) - want) < 12, `heal blends it into the local tone (got ${px(healed, w, 40, 50)}, want ${want})`)
})

test('spot heal removes a dark blemish without a source point', async () => {
  const w = 120, h = 120
  const { before, after } = await run(w, h, [op('spotHeal', { radius: 0.06, strength: 1 })], true)
  const smooth = px(picture(w, h), w, 60, 60)
  assert.ok(px(before, w, 60, 60) < 30)
  assert.ok(Math.abs(px(after, w, 60, 60) - smooth) < 14, `blemish gone (got ${px(after, w, 60, 60)}, want ~${smooth})`)
  const again = Uint8Array.from(before); await applyImageRetouch(again, w, h, [op('spotHeal', { radius: 0.06, strength: 1 })])
  assert.deepEqual(again, after, 'deterministic')
})

test('dodge lightens, burn darkens, range limits the tones, alpha is untouched', async () => {
  const w = 60, h = 60
  const d = await run(w, h, [op('dodge', { range: 'midtones' })])
  const b = await run(w, h, [op('burn', { range: 'midtones' })])
  assert.ok(px(d.after, w, 30, 30) > px(d.before, w, 30, 30))
  assert.ok(px(b.after, w, 30, 30) < px(b.before, w, 30, 30))
  assert.equal(px(d.after, w, 2, 2), px(d.before, w, 2, 2))
  assert.equal(d.after[3], 255)
  // a mid-grey pixel is changed more by midtones than by highlights
  const mid = await run(w, h, [op('dodge', { range: 'midtones' })]), hi = await run(w, h, [op('dodge', { range: 'highlights' })])
  assert.ok(px(mid.after, w, 30, 30) - px(mid.before, w, 30, 30) > px(hi.after, w, 30, 30) - px(hi.before, w, 30, 30))
})

test('blur softens an edge and sharpen steepens it, only under the brush', async () => {
  const w = 80, h = 80
  const edge = (): Uint8Array => { const d = picture(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = x < 40 ? 60 : 200 } return d }
  const blurred = edge(); await applyImageRetouch(blurred, w, h, [op('blur', { radius: 0.15 })])
  const sharp = edge(); await applyImageRetouch(sharp, w, h, [op('sharpen', { radius: 0.15 })])
  const flat = edge()
  const dBlur = Math.abs(px(blurred, w, 38, 40) - px(blurred, w, 42, 40)), dFlat = Math.abs(px(flat, w, 38, 40) - px(flat, w, 42, 40))
  assert.ok(dBlur < dFlat, `edge contrast falls with blur (${dBlur} < ${dFlat})`)
  assert.ok(px(sharp, w, 38, 40) < px(flat, w, 38, 40) && px(sharp, w, 42, 40) > px(flat, w, 42, 40), 'overshoot on both sides of the edge')
  assert.equal(px(blurred, w, 2, 2), px(flat, w, 2, 2))
})

test('smudge drags colour along the stroke', async () => {
  const w = 100, h = 100
  const before = picture(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < 30; x++) { const o = (y * w + x) * 4; before[o] = before[o + 1] = before[o + 2] = 250 }
  const after = Uint8Array.from(before)
  await applyImageRetouch(after, w, h, [op('smudge', { points: [{ x: 0.25, y: 0.5 }, { x: 0.45, y: 0.5 }, { x: 0.65, y: 0.5 }], radius: 0.08, strength: 0.9 })])
  assert.ok(px(after, w, 45, 50) > px(before, w, 45, 50) + 30, 'bright colour was pulled into the dark side')
  assert.equal(px(after, w, 90, 5), px(before, w, 90, 5))
})

test('undo: removing a stroke from the list restores the exact original pixels', async () => {
  const w = 50, h = 50
  const list = [op('burn'), op('blur', { id: 'b2', points: [{ x: 0.3, y: 0.3 }] })]
  const a = await run(w, h, list)
  const withoutLast = await run(w, h, list.slice(0, 1))
  assert.notDeepEqual(a.after, withoutLast.after)
  const none = await run(w, h, [])
  assert.deepEqual(none.after, none.before)
  assert.deepEqual((await run(w, h, [{ ...list[0]!, enabled: false }])).after, none.before)
})

test('preview and export agree: a 200 px preview vs the 800 px picture stays inside the documented tolerance', async () => {
  const small = 200, big = 800
  const list = [op('dodge'), op('blur', { points: [{ x: 0.3, y: 0.3 }, { x: 0.4, y: 0.35 }] }), op('sharpen', { points: [{ x: 0.7, y: 0.6 }] }), op('smudge', { points: [{ x: 0.2, y: 0.8 }, { x: 0.5, y: 0.8 }] })]
  const a = await run(small, small, list), b = await run(big, big, list)
  const down = new Uint8Array(small * small * 4)
  const f = big / small
  for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) for (let c = 0; c < 4; c++) {
    let s = 0
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += b.after[((y * f + j) * big + x * f + i) * 4 + c]!
    down[(y * small + x) * 4 + c] = Math.round(s / (f * f))
  }
  const diff = meanAbs(a.after, down)
  assert.ok(diff <= IMAGE_RETOUCH_TOLERANCE.meanAbsDiff, `mean abs diff ${diff.toFixed(2)} <= ${IMAGE_RETOUCH_TOLERANCE.meanAbsDiff}`)
})

test('retouched exports are gated by the large-image memory budget', () => {
  assert.equal(checkImageBudget(8000, 6000, 16384, true, true).ok, true)
  assert.equal(checkImageBudget(10_000, 10_000, 512, true, true).ok, false)
})
