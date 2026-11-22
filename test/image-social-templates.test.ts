/**
 * IMG-social-templates: manifest schema, licence checklist, gallery open/edit/export (new file only).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { decoyAllows } from '../src/main/decoy'
import { IMAGE_STUDIO_CHANNELS } from '../src/main/imageStudio'
import { exportSocialTemplate, materializeSocialTemplateDraft, IMAGE_SOCIAL_CHANNELS } from '../src/main/imageSocialTemplates'
import { IMAGE_PLATFORM_SIZES_AS_OF, imagePlatformSizeById } from '../src/shared/imagePlatformSizes'
import {
  IMAGE_SOCIAL_ASSET_LICENCE_TABLE,
  IMAGE_SOCIAL_MANIFEST_VERSION,
  IMAGE_SOCIAL_TEMPLATES,
  IMAGE_SOCIAL_TEMPLATES_AS_OF,
  cleanSocialTemplateEditDoc,
  imageSocialAssetForbids,
  imageSocialTemplateById,
  listImageSocialTemplates,
  openSocialTemplateEditDoc,
  socialTemplateOverlaySvg,
  validateSocialTemplateEntry
} from '../src/shared/imageSocialTemplates'
import { PROTECTED_PREFIX } from '../src/shared/library'

sharp.cache(false)

const fixturePath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'image-social-templates-manifest.json')

test('manifest fixture: schema version, dated sizes, all entries validate', async () => {
  const raw = JSON.parse(await readFile(fixturePath, 'utf8')) as {
    version: number
    asOf: string
    templates: unknown[]
    licenceChecklist: { verdict: string }[]
  }
  assert.equal(raw.version, IMAGE_SOCIAL_MANIFEST_VERSION)
  assert.equal(raw.asOf, IMAGE_SOCIAL_TEMPLATES_AS_OF)
  assert.equal(IMAGE_SOCIAL_TEMPLATES_AS_OF, IMAGE_PLATFORM_SIZES_AS_OF)
  assert.ok(raw.templates.length >= 8)
  assert.equal(raw.templates.length, IMAGE_SOCIAL_TEMPLATES.length)
  for (const entry of raw.templates) {
    const v = validateSocialTemplateEntry(entry)
    assert.equal(v.ok, true, v.ok ? '' : v.reason)
    if (!v.ok) continue
    assert.ok(imagePlatformSizeById(v.value.sizeId), v.value.sizeId)
    assert.equal(imageSocialTemplateById(v.value.id)?.id, v.value.id)
  }
  assert.ok(raw.licenceChecklist.some((r) => r.verdict === 'forbidden'))
  assert.ok(raw.licenceChecklist.some((r) => r.verdict === 'shipped'))
})

test('licence-clean assets: OFL fonts shipped; logos, network, posting forbidden', () => {
  assert.ok(IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some((r) => r.asset.includes('Inter') && r.verdict === 'shipped'))
  assert.ok(IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some((r) => r.asset.includes('Space Grotesk') && r.verdict === 'shipped'))
  assert.ok(IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && /logo/i.test(r.asset)))
  assert.ok(IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && /network/i.test(r.asset)))
  assert.ok(IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some((r) => r.verdict === 'forbidden' && /posting/i.test(r.asset)))
  assert.equal(imageSocialAssetForbids('logo'), true)
  assert.equal(imageSocialAssetForbids('network download'), true)
  assert.equal(imageSocialAssetForbids('posting API'), true)
})

test('gallery lists bundled templates only; category filter; open edit doc', () => {
  assert.equal(listImageSocialTemplates().length, 8)
  assert.ok(listImageSocialTemplates('cover').every((t) => t.category === 'cover'))
  assert.ok(listImageSocialTemplates('banner').length >= 2)
  assert.ok(listImageSocialTemplates('story').length >= 2)
  assert.ok(listImageSocialTemplates('post').length >= 2)
  assert.equal(listImageSocialTemplates('nope' as unknown as string).length, 8)
  const opened = openSocialTemplateEditDoc('post-square', { title: 'Hello' })
  assert.equal(opened.ok, true)
  if (!opened.ok) return
  assert.equal(opened.value.kind, 'social-template')
  assert.equal(opened.value.templateId, 'post-square')
  assert.equal(opened.value.title, 'Hello')
  assert.equal(opened.value.sizeId, 'square-post-1080x1080')
  const bad = openSocialTemplateEditDoc('not-a-template')
  assert.equal(bad.ok, false)
})

test('cleanSocialTemplateEditDoc: hostile input dropped; unknown template refused', () => {
  const badId = cleanSocialTemplateEditDoc({ templateId: 'nope', title: 'x'.repeat(200), quality: 999 })
  assert.equal(badId.ok, false)
  const ok = cleanSocialTemplateEditDoc({
    templateId: 'banner-wide',
    title: 'x'.repeat(200),
    quality: 999,
    sizeId: 'nope'
  })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.ok(ok.value.title.length <= 80)
  assert.equal(ok.value.quality, 100)
  assert.equal(ok.value.sizeId, 'wide-post-1600x900')
  const svg = socialTemplateOverlaySvg(ok.value, 1600, 900)
  assert.ok(svg.includes('<svg'))
})

test('materializeSocialTemplateDraft: new file at platform size; cover source untouched', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-social-'))
  const cover = path.join(dir, 'cover.png')
  const dest = path.join(dir, 'draft.png')
  try {
    await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 40, g: 120, b: 200 } }
    })
      .png()
      .toFile(cover)
    const before = await readFile(cover)
    const doc = openSocialTemplateEditDoc('cover-landscape-watch', { coverSrc: cover, title: 'Draft' })
    assert.equal(doc.ok, true)
    if (!doc.ok) return
    const r = await materializeSocialTemplateDraft(doc.value, dest, async (f) => sharp(f))
    assert.equal(r.ok, true, r.ok ? '' : r.reason)
    if (!r.ok) return
    const meta = await sharp(dest).metadata()
    assert.equal(meta.width, 1280)
    assert.equal(meta.height, 720)
    const after = await readFile(cover)
    assert.ok(before.equals(after), 'cover bytes unchanged')
    const same = await materializeSocialTemplateDraft(doc.value, cover, async (f) => sharp(f))
    assert.equal(same.ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('materialize blank starter (no cover) and exportSocialTemplate', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-social-blank-'))
  try {
    const draft = path.join(dir, 'blank.png')
    const exported = path.join(dir, 'out.jpg')
    const doc = openSocialTemplateEditDoc('post-square', { title: 'Blank', format: 'png' })
    assert.equal(doc.ok, true)
    if (!doc.ok) return
    const m = await materializeSocialTemplateDraft(doc.value, draft, async (f) => sharp(f))
    assert.equal(m.ok, true, m.ok ? '' : m.reason)
    const meta = await sharp(draft).metadata()
    assert.equal(meta.width, 1080)
    assert.equal(meta.height, 1080)
    const expDoc = { ...doc.value, format: 'jpeg' as const, quality: 85 }
    const e = await exportSocialTemplate(expDoc, exported, async (f) => sharp(f))
    assert.equal(e.ok, true, e.ok ? '' : e.reason)
    if (!e.ok) return
    const em = await sharp(exported).metadata()
    assert.equal(em.width, 1080)
    assert.equal(em.format, 'jpeg')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected path refused for draft/export; decoy denies social + studio channels', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-social-prot-'))
  try {
    const dest = path.join(dir, 'leaked.png')
    const doc = openSocialTemplateEditDoc('post-square')
    assert.equal(doc.ok, true)
    if (!doc.ok) return
    const withProtCover = await materializeSocialTemplateDraft(
      { ...doc.value, coverSrc: `${PROTECTED_PREFIX}00000000-0000-4000-8000-000000000099.jpg` },
      dest,
      async () => {
        throw new Error('must not open protected')
      }
    )
    assert.equal(withProtCover.ok, false)
    assert.match(withProtCover.ok ? '' : withProtCover.reason, /protected/i)

    const protDest = await materializeSocialTemplateDraft(
      doc.value,
      `${PROTECTED_PREFIX}draft.png`,
      async (f) => sharp(f)
    )
    assert.equal(protDest.ok, false)
    assert.match(protDest.ok ? '' : protDest.reason, /protected|plaintext/i)

    const exp = await exportSocialTemplate(doc.value, `${PROTECTED_PREFIX}out.png`, async (f) => sharp(f))
    assert.equal(exp.ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  for (const ch of IMAGE_SOCIAL_CHANNELS) {
    assert.ok((IMAGE_STUDIO_CHANNELS as readonly string[]).includes(ch), ch)
    assert.equal(decoyAllows(ch), false, ch)
  }
  for (const ch of IMAGE_STUDIO_CHANNELS) {
    assert.equal(decoyAllows(ch), false, ch)
  }
})
