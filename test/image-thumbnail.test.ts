/**
 * IMG-thumbnail (IM-1): dated platform sizes, licence-clean assets, templates, A/B, export new file only.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { decoyAllows } from '../src/main/decoy'
import { IMAGE_STUDIO_CHANNELS } from '../src/main/imageStudio'
import { exportThumbnail } from '../src/main/imageThumbnail'
import {
  IMAGE_PLATFORM_SIZES,
  IMAGE_PLATFORM_SIZES_AS_OF,
  imagePlatformSizeById
} from '../src/shared/imagePlatformSizes'
import {
  IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE,
  IMAGE_THUMBNAIL_TEMPLATE_INFO,
  IMAGE_THUMBNAIL_TEXT_PRESET_INFO,
  buildAbVariants,
  cleanImageThumbnailSpec,
  imageThumbnailAssetForbids,
  thumbnailLayout,
  thumbnailOverlaySvg
} from '../src/shared/imageThumbnail'
import { PROTECTED_PREFIX } from '../src/shared/library'

sharp.cache(false)

test('dated platform size table: six entries, positive dims, as-of stamp', () => {
  assert.equal(IMAGE_PLATFORM_SIZES_AS_OF, '2026-11-22')
  assert.equal(IMAGE_PLATFORM_SIZES.length, 6)
  for (const s of IMAGE_PLATFORM_SIZES) {
    assert.ok(s.width >= 640 && s.height >= 360, s.id)
    assert.ok(s.label.length > 0)
    assert.ok(!/logo/i.test(s.label))
    assert.equal(imagePlatformSizeById(s.id)?.id, s.id)
  }
  assert.equal(imagePlatformSizeById('nope'), null)
})

test('licence-clean assets: OFL fonts shipped; logos and network forbidden', () => {
  assert.ok(IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE.some((r) => r.asset.includes('Inter') && r.verdict === 'shipped'))
  assert.ok(IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE.some((r) => r.asset.includes('Space Grotesk') && r.verdict === 'shipped'))
  assert.ok(IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && /logo/i.test(r.asset)))
  assert.ok(IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && /network/i.test(r.asset)))
  assert.equal(imageThumbnailAssetForbids('logo'), true)
  assert.equal(imageThumbnailAssetForbids('network'), true)
})

test('templates and text presets: four layouts, three presets, A/B differ', () => {
  assert.equal(IMAGE_THUMBNAIL_TEMPLATE_INFO.length, 4)
  assert.equal(IMAGE_THUMBNAIL_TEXT_PRESET_INFO.length, 3)
  const a = thumbnailLayout('subject-center', 'A', 1280, 720)
  const b = thumbnailLayout('subject-center', 'B', 1280, 720)
  assert.ok(b.titleScale > a.titleScale)
  const pair = buildAbVariants({
    sizeId: 'video-thumb-1280x720',
    template: 'subject-left',
    textPreset: 'bold-fill',
    variant: 'A',
    title: 'Hello',
    subtitle: 'World',
    font: 'Inter',
    format: 'jpeg',
    quality: 90
  })
  assert.equal(pair.A.variant, 'A')
  assert.equal(pair.B.variant, 'B')
  assert.equal(pair.B.textPreset, 'outline')
})

test('cleanImageThumbnailSpec: hostile input dropped; size required from table', () => {
  const bad = cleanImageThumbnailSpec({ sizeId: 'nope', title: 'x'.repeat(200), quality: 999 })
  assert.equal(bad.ok, true)
  if (!bad.ok) return
  assert.equal(bad.value.sizeId, 'video-thumb-1280x720')
  assert.ok(bad.value.title.length <= 80)
  assert.equal(bad.value.quality, 100)
  const svg = thumbnailOverlaySvg(bad.value, 1280, 720)
  assert.ok(svg.includes('<svg'))
  assert.ok(svg.includes(bad.value.title.slice(0, 20)) || svg.includes('&'))
})

test('exportThumbnail: writes new file at platform size; source untouched; same path refused', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-thumb-'))
  const src = path.join(dir, 'photo.png')
  const dest = path.join(dir, 'out.jpg')
  try {
    await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 40, g: 120, b: 200 } }
    })
      .png()
      .toFile(src)
    const before = await readFile(src)
    const r = await exportThumbnail(
      src,
      dest,
      {
        sizeId: 'video-thumb-1280x720',
        template: 'subject-center',
        textPreset: 'outline',
        variant: 'A',
        title: 'Test Title',
        subtitle: 'Sub',
        font: 'Inter',
        format: 'jpeg',
        quality: 85
      },
      async (file) => sharp(file)
    )
    assert.equal(r.ok, true, r.ok ? '' : r.reason)
    if (!r.ok) return
    const meta = await sharp(dest).metadata()
    assert.equal(meta.width, 1280)
    assert.equal(meta.height, 720)
    const after = await readFile(src)
    assert.ok(before.equals(after), 'source bytes unchanged')
    const same = await exportThumbnail(src, src, { sizeId: 'video-thumb-1280x720', format: 'png' }, async (f) => sharp(f))
    assert.equal(same.ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('exportThumbnail: protected path refused; decoy denies thumbnail channels', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-thumb-prot-'))
  try {
    const dest = path.join(dir, 'leaked.jpg')
    const r = await exportThumbnail(
      `${PROTECTED_PREFIX}00000000-0000-4000-8000-000000000099.jpg`,
      dest,
      { sizeId: 'video-thumb-1280x720', format: 'jpeg' },
      async () => {
        throw new Error('must not open protected')
      }
    )
    assert.equal(r.ok, false)
    assert.match(r.ok ? '' : r.reason, /protected/i)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  assert.ok(IMAGE_STUDIO_CHANNELS.includes('image:studio-thumbnail'))
  assert.ok(IMAGE_STUDIO_CHANNELS.includes('image:studio-thumbnail-save'))
  for (const ch of IMAGE_STUDIO_CHANNELS) {
    assert.equal(decoyAllows(ch), false, ch)
  }
})

test('A/B export: two files with different default names possible', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-thumb-ab-'))
  const src = path.join(dir, 'photo.png')
  try {
    await sharp({
      create: { width: 200, height: 200, channels: 3, background: { r: 10, g: 10, b: 10 } }
    })
      .png()
      .toFile(src)
    const pair = buildAbVariants({
      sizeId: 'square-post-1080x1080',
      template: 'text-heavy',
      textPreset: 'shadow-outline',
      title: 'AB',
      format: 'png',
      quality: 90
    })
    const destA = path.join(dir, 'a.png')
    const destB = path.join(dir, 'b.png')
    const ra = await exportThumbnail(src, destA, pair.A, async (f) => sharp(f))
    const rb = await exportThumbnail(src, destB, pair.B, async (f) => sharp(f))
    assert.equal(ra.ok, true, ra.ok ? '' : ra.reason)
    assert.equal(rb.ok, true, rb.ok ? '' : rb.reason)
    const ma = await sharp(destA).metadata()
    const mb = await sharp(destB).metadata()
    assert.equal(ma.width, 1080)
    assert.equal(mb.width, 1080)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
