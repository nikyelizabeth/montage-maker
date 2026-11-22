import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { exportStill, openStill } from '../src/main/imageStudio'
import { applyGradeRgba8 } from '../src/shared/colour/bake'
import { identityGrade } from '../src/shared/colour/gradeSpec'
import { applyQuickEditColourRgba8, cleanQuickEdit, cropToPixels, identityQuickEdit, isIdentityQuickEdit } from '../src/shared/imageQuickEdit'
import { editedOutputSize } from '../src/renderer/src/components/image/editedOutputSize'

sharp.cache(false)
const open = async (f: string) => sharp(f)

async function fixture(): Promise<{ dir: string; src: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-qe-'))
  const src = path.join(dir, 'src.png')
  // 8 x 4: left half red, right half blue, so turns and crops are visible in the pixels
  const raw = Buffer.alloc(8 * 4 * 3)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const o = (y * 8 + x) * 3; raw[o] = x < 4 ? 200 : 20; raw[o + 1] = 60; raw[o + 2] = x < 4 ? 20 : 200 }
  await sharp(raw, { raw: { width: 8, height: 4, channels: 3 } }).png().toFile(src)
  return { dir, src }
}

test('cleanQuickEdit: hostile input becomes identity, values clamp, unknown filter dropped', () => {
  assert.ok(isIdentityQuickEdit(cleanQuickEdit(null)))
  assert.ok(isIdentityQuickEdit(cleanQuickEdit('x')))
  const c = cleanQuickEdit({ turn: 45, adjust: { exposure: 99, contrast: 'a', saturation: -3 }, crop: { x: 2, y: -1, w: 5, h: 0 }, filter: { name: 'nope', strength: 1 } })
  assert.equal(c.turn, 0)
  assert.equal(c.adjust.exposure, 5)
  assert.equal(c.adjust.contrast, 0)
  assert.equal(c.adjust.saturation, -1)
  assert.equal(c.filter, undefined)
  assert.ok(c.crop && c.crop.x < 1 && c.crop.w > 0 && c.crop.x + c.crop.w <= 1 && c.crop.y === 0)
  assert.deepEqual(cropToPixels({ x: 0.25, y: 0, w: 0.5, h: 1 }, 8, 4), { left: 2, top: 0, width: 4, height: 4 })
})

test('adjust is the shared grade maths, not a copy; identity stack changes nothing', () => {
  const px = new Uint8ClampedArray([100, 150, 200, 255, 10, 20, 30, 128])
  const viaStack = new Uint8ClampedArray(px)
  const stack = { ...identityQuickEdit(), adjust: { ...identityQuickEdit().adjust, exposure: 1, saturation: -0.5 } }
  applyQuickEditColourRgba8(viaStack, stack)
  const direct = new Uint8ClampedArray(px)
  applyGradeRgba8(direct, { ...identityGrade(), adjustments: stack.adjust })
  assert.deepEqual([...viaStack], [...direct])
  assert.notDeepEqual([...viaStack], [...px])
  const same = new Uint8ClampedArray(px)
  applyQuickEditColourRgba8(same, identityQuickEdit())
  assert.deepEqual([...same], [...px])
})

test('filters: negative inverts, black and white equalises channels, alpha kept', () => {
  const inv = new Uint8ClampedArray([10, 100, 250, 77])
  applyQuickEditColourRgba8(inv, { ...identityQuickEdit(), filter: { name: 'invert', strength: 1 } })
  assert.deepEqual([...inv], [245, 155, 5, 77])
  const bw = new Uint8ClampedArray([200, 60, 20, 255])
  applyQuickEditColourRgba8(bw, { ...identityQuickEdit(), filter: { name: 'bwContrast', strength: 1 } })
  assert.ok(bw[0] === bw[1] && bw[1] === bw[2] && bw[3] === 255)
})

test('export applies turn + crop + colour to a NEW file; source bytes unchanged; no edits = old behaviour', async () => {
  const { dir, src } = await fixture()
  try {
    const before = await readFile(src)
    const out = path.join(dir, 'edit.png')
    const stack = { turn: 90, crop: { x: 0, y: 0, w: 1, h: 0.5 }, adjust: {}, filter: { name: 'invert', strength: 1 } }
    const r = await exportStill(src, out, { format: 'png' }, open, stack)
    assert.deepEqual(r, { ok: true, path: out })
    const meta = await sharp(out).metadata()
    assert.equal(meta.width, 4, 'turned 8x4 -> 4x8, cropped to the top half -> 4x4')
    assert.equal(meta.height, 4)
    // 90 deg clockwise: the left (red) half ends up on top; inverted red (200,60,20) -> (55,195,235)
    const px = await sharp(out).removeAlpha().raw().toBuffer()
    assert.deepEqual([px[0], px[1], px[2]], [55, 195, 235])
    assert.ok(before.equals(await readFile(src)), 'source bytes unchanged')
    const plain = path.join(dir, 'plain.png')
    assert.equal((await exportStill(src, plain, { format: 'png' }, open)).ok, true)
    assert.equal((await sharp(plain).metadata()).width, 8)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('preview shows the edit stack; identity stack gives a normal preview', async () => {
  const { dir, src } = await fixture()
  try {
    const a = await openStill(src, open, identityQuickEdit())
    assert.ok(a.ok && a.preview.startsWith('data:image/jpeg;base64,'))
    const b = await openStill(src, open, { turn: 90 })
    assert.ok(b.ok && b.width === 8, 'reported size is the original size')
    const buf = Buffer.from((b.ok ? b.preview : '').split(',')[1]!, 'base64')
    assert.equal((await sharp(buf).metadata()).width, 4, 'preview is turned')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('editedOutputSize: caption uses turn + crop, not the source alone', () => {
  const src = { width: 448, height: 312 }
  assert.deepEqual(editedOutputSize(src, identityQuickEdit()), { width: 448, height: 312 })
  // Turn right 90: 448x312 -> 312x448; full crop keeps that.
  assert.deepEqual(editedOutputSize(src, { ...identityQuickEdit(), turn: 90 }), { width: 312, height: 448 })
  // Turn + half-height crop (same as export test geometry on 8x4 → 4x4).
  assert.deepEqual(
    editedOutputSize(
      { width: 8, height: 4 },
      { ...identityQuickEdit(), turn: 90, crop: { x: 0, y: 0, w: 1, h: 0.5 } }
    ),
    { width: 4, height: 4 }
  )
})
