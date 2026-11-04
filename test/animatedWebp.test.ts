import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import sharp from 'sharp'
import { convertAnimatedWebp, webpAnimation } from '../src/main/animatedWebp'
import { FFPROBE } from '../src/main/ffmpeg'
import { asVideoInput } from '../src/main/protectedPaths'
import { webpTiming } from '../src/shared/animatedWebp'
import { needsImagePipeFor, unsupportedImageNote } from '../src/shared/stillGif'

const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-awebp-'))
after(() => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    /* Windows may hold a file for a moment */
  }
})

async function make(name: string, alpha: boolean, delay: number[]): Promise<string> {
  const bg = (i: number) => ({ r: 60 * i, g: 80, b: 200, alpha: alpha ? 0.5 : 1 })
  const parts = await Promise.all(delay.map((_, i) => sharp({ create: { width: 33, height: 25, channels: 4, background: bg(i) } }).png().toBuffer()))
  const file = path.join(dir, name)
  writeFileSync(file, await sharp(parts, { join: { animated: true } }).webp({ loop: 0, delay, lossless: true }).toBuffer())
  return file
}

const probe = (file: string): { pix: string; frames: number; duration: number } => {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt,nb_read_packets,width,height:format=duration', '-of', 'json', file])
  const j = JSON.parse(String(r.stdout))
  return { pix: j.streams[0].pix_fmt, frames: Number(j.streams[0].nb_read_packets), duration: Number(j.format.duration) }
}

test('timing: common step, repeats, tiny/missing delays become 100 ms', () => {
  const t = webpTiming([100, 200, 300], 3)
  assert.equal(t.fps, 10)
  assert.deepEqual(t.repeats, [1, 2, 3])
  assert.equal(t.duration, 0.6)
  assert.deepEqual(webpTiming([0, undefined as unknown as number], 2).delays, [100, 100])
  assert.equal(webpTiming([40, 60], 2).fps, 50)
  assert.ok(webpTiming([13, 17], 2).fps <= 100)
})

test('a still WebP is not animated; an animated one reports frames, size, length', async () => {
  const still = path.join(dir, 'still.webp')
  writeFileSync(still, await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } }).webp().toBuffer())
  assert.equal(await webpAnimation(still), null)
  const a = await webpAnimation(await make('a.webp', false, [100, 200, 300]))
  assert.deepEqual([a?.frames, a?.width, a?.height, a?.hasAlpha], [3, 33, 25, false])
  assert.ok(Math.abs(a!.duration - 0.6) < 0.001)
})

test('opaque animated WebP converts to an H.264 video with the same length', async () => {
  const file = await make('o.webp', false, [100, 200, 300])
  const out = path.join(dir, 'o.mp4')
  await convertAnimatedWebp(file, (await webpAnimation(file))!, out)
  const p = probe(out)
  assert.equal(p.pix, 'yuv420p')
  assert.equal(p.frames, 6)
  assert.ok(Math.abs(p.duration - 0.6) < 0.05, String(p.duration))
})

test('transparent animated WebP keeps its alpha (RGBA video)', async () => {
  const file = await make('t.webp', true, [100, 100])
  const anim = (await webpAnimation(file))!
  assert.equal(anim.hasAlpha, true)
  const out = path.join(dir, 't.mov')
  await convertAnimatedWebp(file, anim, out)
  assert.match(probe(out).pix, /^(rgba|bgra|argb|abgr|gbrap)/)
})

test('GIF loop options are rewritten for the converted video', () => {
  const play = ['-ss', '1', '-ignore_loop', '0', '-t', '5', '-i']
  asVideoInput(play)
  assert.deepEqual(play, ['-ss', '1', '-stream_loop', '-1', '-t', '5', '-i'])
  const once = ['-ignore_loop', '1', '-i']
  asVideoInput(once)
  assert.deepEqual(once, ['-i'])
  const none = ['-i', 'a.mp4', '-i']
  asVideoInput(none)
  assert.deepEqual(none, ['-i', 'a.mp4', '-i'])
})

test('format audit: TIFF goes through sharp; unsupported pictures are named', () => {
  assert.equal(needsImagePipeFor('.tif'), true)
  assert.equal(needsImagePipeFor('.TIFF'), true)
  assert.equal(needsImagePipeFor('.bmp'), false)
  assert.match(unsupportedImageNote(['C:\\a\\x.JXL', 'b.ico', 'c.txt']), /JPEG XL, icon \(\.ico\) pictures aren't supported/)
  assert.equal(unsupportedImageNote(['c.txt', 'd.mp3']), '')
})
