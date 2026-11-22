/**
 * IMG-metadata-privacy: opt-in-clear strip vs keep of camera/GPS EXIF on Image Studio still export.
 * Named fixture: fixture-cam-gps.jpg (synthetic JPEG with Make + GPSLatitudeRef via sharp.withExif).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { exportStill } from '../src/main/imageStudio'
import { cleanImageExportOptions } from '../src/shared/imageStudio'
import { PROTECTED_PREFIX } from '../src/shared/library'
import { decoyAllows } from '../src/main/decoy'

sharp.cache(false)

const open = async (f: string) => sharp(f)

const CAM = 'MontageTestCam'
const GPS_REF = 'N'

/** fixture-cam-gps.jpg — camera Make + GPS latitude ref in EXIF. */
async function writeCamGpsFixture(dir: string): Promise<string> {
  const src = path.join(dir, 'fixture-cam-gps.jpg')
  await sharp({ create: { width: 24, height: 16, channels: 3, background: '#224466' } })
    .jpeg({ quality: 92 })
    .withExif({
      IFD0: { Make: CAM, Model: 'MM-Privacy-1', Software: 'IMG-metadata-privacy-fixture' },
      IFD3: { GPSLatitudeRef: GPS_REF, GPSLongitudeRef: 'W' }
    })
    .toFile(src)
  return src
}

function exifLatin(buf: Buffer | undefined): string {
  return buf ? buf.toString('latin1') : ''
}

test('default keep path copies camera + GPS EXIF; strip path removes them; source unchanged', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-meta-'))
  try {
    const src = await writeCamGpsFixture(dir)
    const before = await readFile(src)
    const srcExif = exifLatin((await sharp(src).metadata()).exif)
    assert.ok(srcExif.includes(CAM), 'fixture has camera Make')
    assert.ok(srcExif.includes(GPS_REF), 'fixture has GPSLatitudeRef')

    const keepOut = path.join(dir, 'keep.jpg')
    const keep = await exportStill(src, keepOut, { format: 'jpeg', quality: 90, stripMetadata: false }, open)
    assert.deepEqual(keep, { ok: true, path: keepOut })
    const keepExif = exifLatin((await sharp(keepOut).metadata()).exif)
    assert.ok(keepExif.includes(CAM), 'keep export retains camera Make')
    assert.ok(keepExif.includes(GPS_REF), 'keep export retains GPS ref')

    const stripOut = path.join(dir, 'strip.jpg')
    const strip = await exportStill(src, stripOut, { format: 'jpeg', quality: 90, stripMetadata: true }, open)
    assert.deepEqual(strip, { ok: true, path: stripOut })
    const stripMeta = await sharp(stripOut).metadata()
    assert.equal(stripMeta.exif, undefined, 'strip export has no EXIF block')
    const stripLatin = exifLatin(stripMeta.exif)
    assert.ok(!stripLatin.includes(CAM) && !stripLatin.includes(GPS_REF))

    assert.ok(before.equals(await readFile(src)), 'original fixture bytes unchanged')
    assert.equal(cleanImageExportOptions({}).stripMetadata, false, 'strip is opt-in (default keep)')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('edited export (crop + adjust) keeps camera + GPS EXIF with Orientation 1 unless strip is chosen', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-meta-edit-'))
  try {
    const src = await writeCamGpsFixture(dir)
    const before = await readFile(src)
    const edits = { version: 1, turn: 0, crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, adjust: { exposure: 0.5 } }

    const keepOut = path.join(dir, 'edit-keep.jpg')
    const keep = await exportStill(src, keepOut, { format: 'jpeg', quality: 90, stripMetadata: false }, open, edits)
    assert.deepEqual(keep, { ok: true, path: keepOut })
    const keepMeta = await sharp(keepOut).metadata()
    assert.ok(keepMeta.width! < 24 && keepMeta.height! < 16, 'the crop was applied')
    const keepExif = exifLatin(keepMeta.exif)
    assert.ok(keepExif.includes(CAM), 'edited keep export retains camera Make')
    assert.ok(keepExif.includes(GPS_REF), 'edited keep export retains GPS ref')
    assert.ok(keepMeta.orientation === undefined || keepMeta.orientation === 1, 'Orientation is 1 (never turned twice)')

    const stripOut = path.join(dir, 'edit-strip.jpg')
    const strip = await exportStill(src, stripOut, { format: 'jpeg', quality: 90, stripMetadata: true }, open, edits)
    assert.deepEqual(strip, { ok: true, path: stripOut })
    assert.equal((await sharp(stripOut).metadata()).exif, undefined, 'edited strip export has no EXIF block')

    assert.ok(before.equals(await readFile(src)), 'original fixture bytes unchanged')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected source: refuse export; no plaintext EXIF dump, sidecar or output file', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-meta-prot-'))
  try {
    const dest = path.join(dir, 'leaked.jpg')
    const r = await exportStill(
      `${PROTECTED_PREFIX}00000000-0000-4000-8000-000000000001.jpg`,
      dest,
      { format: 'jpeg', quality: 90, stripMetadata: false },
      open
    )
    assert.equal(r.ok, false)
    assert.match(r.ok ? '' : r.reason, /protected/i)
    const names = await readdir(dir)
    assert.deepEqual(names, [], 'no export, .part, .exif, .xmp or sidecar written for protected source')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('decoy cannot reach Image Studio metadata/export channels', () => {
  for (const ch of [
    'image:studio-pick',
    'image:studio-open',
    'image:studio-export',
    'image:metadata-strip',
    'image:exif-dump'
  ]) {
    assert.equal(decoyAllows(ch), false, ch)
  }
})
