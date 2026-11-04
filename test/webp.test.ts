import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import sharp from 'sharp'
import { FFMPEG } from '../src/main/ffmpeg'
import { needsImagePipeFor } from '../src/shared/stillGif'

const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-webp-'))
after(() => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    /* Windows may still hold a decoded file for a moment; the temp folder is cleaned later */
  }
})

const base = { create: { width: 64, height: 48, channels: 3 as const, background: '#c03030' } }

test('routing: WebP, HEIC and AVIF go through sharp; PNG/JPEG only when rotated', () => {
  for (const e of ['.webp', '.WEBP', '.heic', '.avif']) assert.equal(needsImagePipeFor(e), true, e)
  assert.equal(needsImagePipeFor('.png'), false)
  assert.equal(needsImagePipeFor('.jpg', 6), true)
})

const kinds: Record<string, () => Promise<Buffer>> = {
  lossy: () => sharp(base).webp({ quality: 70 }).toBuffer(),
  lossless: () => sharp(base).webp({ lossless: true }).toBuffer(),
  alpha: () => sharp({ create: { width: 64, height: 48, channels: 4, background: { r: 0, g: 200, b: 0, alpha: 0.4 } } }).webp().toBuffer()
}

for (const [name, make] of Object.entries(kinds)) {
  test(`WebP ${name}: sharp decodes it and ffmpeg can take the piped decode`, async () => {
    const file = path.join(dir, `${name}.webp`)
    writeFileSync(file, await make())
    const meta = await sharp(file).metadata()
    assert.equal(meta.width, 64)
    assert.equal(meta.hasAlpha, name === 'alpha')
    const piped = await sharp(file).resize(32, 24).png({ compressionLevel: 1 }).toBuffer()
    const r = spawnSync(FFMPEG, ['-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', 'pipe:0', '-frames:v', '1', '-f', 'null', '-'], { input: piped })
    assert.equal(r.status, 0, String(r.stderr))
  })
}

test('animated WebP: frame count and delays are read; the first frame decodes as a still', async () => {
  const file = path.join(dir, 'anim.webp')
  const parts = await Promise.all([0, 1, 2].map((i) => sharp({ create: { width: 32, height: 24, channels: 3, background: { r: 40 * i, g: 80, b: 200 } } }).png().toBuffer()))
  writeFileSync(file, await sharp(parts, { join: { animated: true } }).webp({ loop: 0, delay: [100, 200, 300] }).toBuffer())
  const meta = await sharp(file, { animated: true }).metadata()
  assert.equal(meta.pages, 3)
  assert.deepEqual(meta.delay, [100, 200, 300])
  const still = await sharp(file).metadata()
  assert.equal(still.height, 24)
  assert.equal((await sharp(file).raw().toBuffer()).length, 32 * 24 * 3)
})

test('a file sharp cannot read is rejected (the pre-export check names it)', async () => {
  const file = path.join(dir, 'bad.webp')
  writeFileSync(file, Buffer.from('not an image at all'))
  await assert.rejects(() => sharp(file, { failOn: 'none' }).metadata())
})
