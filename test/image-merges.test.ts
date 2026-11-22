/**
 * IMG-merges (IM-10): panorama / HDR / focus stack via existing job queue.
 * Licence-clean first-party + sharp only; GPL refused; originals untouched; decoy deny.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { decoyAllows } from '../src/main/decoy'
import { IMAGE_STUDIO_CHANNELS } from '../src/main/imageStudio'
import {
  enqueueImageMerge,
  initImageMerges,
  listImageMergeJobs,
  resetImageMergesForTests
} from '../src/main/imageMerges'
import { mergeFocusRgba, mergeHdrRgba, mergePanoramaRgba, type RgbaFrame } from '../src/main/imageMergeOps'
import {
  IMAGE_MERGE_LICENCE_TABLE,
  IMAGE_MERGE_MODE_INFO,
  cleanImageMergeRequest,
  imageMergeLicenceForbids
} from '../src/shared/imageMerges'

sharp.cache(false)

test('licence table: three modes available; GPL / paid forbidden; no new dep required', () => {
  assert.equal(IMAGE_MERGE_MODE_INFO.length, 3)
  assert.ok(IMAGE_MERGE_MODE_INFO.every((m) => m.available))
  assert.equal(imageMergeLicenceForbids('Hugin'), true)
  assert.equal(imageMergeLicenceForbids('enblend'), true)
  assert.equal(imageMergeLicenceForbids('Paid stitch'), true)
  assert.ok(IMAGE_MERGE_LICENCE_TABLE.some((r) => r.verdict === 'preferred' && r.candidate.includes('First-party')))
  assert.ok(IMAGE_MERGE_LICENCE_TABLE.some((r) => r.candidate.includes('OpenCV') && r.verdict === 'deferred'))
  assert.ok(!IMAGE_MERGE_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && r.licence.toLowerCase().includes('mit')))
})

test('cleanImageMergeRequest: hostile input dropped; min sources enforced', () => {
  assert.equal(cleanImageMergeRequest({ mode: 'nope' }).ok, false)
  assert.equal(cleanImageMergeRequest({ mode: 'hdr', sources: ['a.png'], dest: 'out.jpg' }).ok, false)
  const ok = cleanImageMergeRequest({
    mode: 'hdr',
    sources: ['a.png', 'b.png', '', 'a.png', 3],
    dest: 'out.jpg',
    format: 'jpeg'
  })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.deepEqual(ok.value.sources, ['a.png', 'b.png'])
})

function solid(w: number, h: number, rgb: [number, number, number]): RgbaFrame {
  const data = Buffer.alloc(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[0]
    data[i * 4 + 1] = rgb[1]
    data[i * 4 + 2] = rgb[2]
    data[i * 4 + 3] = 255
  }
  return { width: w, height: h, data }
}

test('HDR exposure fusion: dark+bright brackets produce mid tones (sources unchanged buffers)', async () => {
  const dark = solid(8, 4, [20, 20, 20])
  const bright = solid(8, 4, [220, 220, 220])
  const before = Buffer.from(dark.data)
  const out = await mergeHdrRgba([dark, bright])
  assert.equal(out.width, 8)
  assert.equal(out.height, 4)
  const mid = out.data[0]!
  assert.ok(mid > 40 && mid < 200, `expected blended mid, got ${mid}`)
  assert.ok(before.equals(dark.data), 'source buffer untouched')
})

test('focus stack: sharp patch wins over blur patch', async () => {
  const blur = solid(16, 16, [80, 80, 80])
  const sharpF = solid(16, 16, [80, 80, 80])
  // Checker on sharp frame centre
  for (let y = 4; y < 12; y++) {
    for (let x = 4; x < 12; x++) {
      const v = (x + y) % 2 === 0 ? 240 : 20
      const i = (y * 16 + x) * 4
      sharpF.data[i] = sharpF.data[i + 1] = sharpF.data[i + 2] = v
    }
  }
  const out = await mergeFocusRgba([blur, sharpF])
  const c = out.data[(8 * 16 + 8) * 4]!
  assert.ok(c === 240 || c === 20, `centre should come from sharp frame, got ${c}`)
})

test('panorama: two side panels become wider than either alone', async () => {
  const left = solid(20, 10, [40, 80, 120])
  const right = solid(20, 10, [200, 160, 40])
  // Shared overlap colour on right edge of left / left edge of right
  for (let y = 0; y < 10; y++) {
    for (let x = 14; x < 20; x++) {
      const i = (y * 20 + x) * 4
      left.data[i] = 100
      left.data[i + 1] = 100
      left.data[i + 2] = 100
    }
    for (let x = 0; x < 6; x++) {
      const i = (y * 20 + x) * 4
      right.data[i] = 100
      right.data[i + 1] = 100
      right.data[i + 2] = 100
    }
  }
  const out = await mergePanoramaRgba([left, right])
  assert.ok(out.width > 20, `stitched width ${out.width}`)
  assert.equal(out.height, 10)
})

test('enqueueImageMerge: job type image-merge; writes NEW file; sources unchanged; cancel safe', async () => {
  resetImageMergesForTests()
  initImageMerges({
    notifyJobs: () => {},
    registerExternalJobs: () => {},
    openImage: (file) => Promise.resolve(sharp(file))
  })
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-merge-'))
  const a = path.join(dir, 'a.png')
  const b = path.join(dir, 'b.png')
  const dest = path.join(dir, 'out.jpg')
  await sharp({ create: { width: 12, height: 8, channels: 3, background: '#102030' } }).png().toFile(a)
  await sharp({ create: { width: 12, height: 8, channels: 3, background: '#e0e0e0' } }).png().toFile(b)
  const beforeA = await readFile(a)
  const beforeB = await readFile(b)
  try {
    const r = enqueueImageMerge({ mode: 'hdr', sources: [a, b], dest, format: 'jpeg' })
    assert.equal(r.ok, true)
    if (!r.ok) return
    assert.equal(r.dest, dest)
    const listed = listImageMergeJobs().filter((j) => j.id === r.id)
    assert.equal(listed.length, 1)
    assert.equal(listed[0]!.type, 'image-merge')

    for (let i = 0; i < 80; i++) {
      const j = listImageMergeJobs().find((x) => x.id === r.id)
      if (j && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled')) break
      await new Promise((res) => setTimeout(res, 25))
    }
    const done = listImageMergeJobs().find((x) => x.id === r.id)
    assert.ok(done, 'merge job missing')
    assert.equal(done.status, 'done', done.error ?? 'merge failed')
    assert.equal(done.outputs[0], dest)
    const refuseProt = enqueueImageMerge({
      mode: 'focus',
      sources: [a, 'mmlib:abc.png'],
      dest: path.join(dir, 'p.jpg'),
      format: 'jpeg'
    })
    assert.equal(refuseProt.ok, false)
    const outBytes = await readFile(dest)
    assert.ok(outBytes.length > 32)
    assert.ok(beforeA.equals(await readFile(a)), 'source A unchanged')
    assert.ok(beforeB.equals(await readFile(b)), 'source B unchanged')

    const overwrite = enqueueImageMerge({ mode: 'hdr', sources: [a, b], dest, format: 'jpeg' })
    assert.equal(overwrite.ok, true)
    if (overwrite.ok) {
      for (let i = 0; i < 80; i++) {
        const j = listImageMergeJobs().find((x) => x.id === overwrite.id)
        if (j && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled')) break
        await new Promise((res) => setTimeout(res, 25))
      }
      const j = listImageMergeJobs().find((x) => x.id === overwrite.id)
      assert.equal(j?.status, 'failed')
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('decoy cannot reach Image Studio merge channels', () => {
  for (const ch of IMAGE_STUDIO_CHANNELS) {
    if (ch.includes('merge') || ch.startsWith('image:studio-')) {
      assert.equal(decoyAllows(ch), false, ch)
    }
  }
  assert.equal(decoyAllows('image:studio-merge'), false)
  assert.equal(decoyAllows('image:studio-merge-pick'), false)
  assert.equal(decoyAllows('image:studio-merge-save'), false)
})
