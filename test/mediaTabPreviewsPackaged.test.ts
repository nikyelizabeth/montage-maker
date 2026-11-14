/**
 * FIX-media-tab-previews: preview pipeline must work with the packaged-layout FFmpeg
 * (resources/ffmpeg from vendor/ffmpeg), not only node_modules/ffmpeg-static.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// MM_TEST_RESOURCES=vendor runs the same checks against the private vendor/ffmpeg binary (resources/ffmpeg layout).
const packagedResources = process.env.MM_TEST_RESOURCES ? path.resolve(root, process.env.MM_TEST_RESOURCES) : path.join(root, 'dist', 'win-unpacked', 'resources')
const packagedFf = path.join(packagedResources, 'ffmpeg', 'ffmpeg.exe')

const stub = mkdtempSync(path.join(tmpdir(), 'mm-media-previews-'))
process.env.MM_STUB_USERDATA = stub
Object.defineProperty(process, 'resourcesPath', { value: packagedResources, configurable: true })

const { resolveTool, FFMPEG, FFPROBE } = await import('../src/main/ffmpeg')
const { parseEncoderList } = await import('../src/shared/codecBackends')
// A public-safe package bakes its profile in; here the binary tells which one it is (no mjpeg = public-safe).
const publicSafeBinary = !parseEncoderList(spawnSync(FFMPEG, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true }).stdout ?? '').includes('mjpeg')
if (publicSafeBinary) process.env.MM_BUILD_PROFILE = 'public-safe'
const { thumbnail } = await import('../src/main/thumbs')
const { waveform } = await import('../src/main/proxies')
const { ffmpegJpegFile } = await import('../src/main/stillFrame')
const isJpeg = (b: Buffer): boolean => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff

let mediaDir = ''
let video = ''
let image = ''
let audio = ''

before(() => {
  mediaDir = path.join(stub, 'media')
  mkdirSync(mediaDir, { recursive: true })
  video = path.join(mediaDir, 'clip.mp4')
  // PNG + VP9: encoders every profile has (a public-safe dist/ FFmpeg has no mpeg4/mjpeg/x264 for the defaults).
  image = path.join(mediaDir, 'photo.png')
  audio = path.join(mediaDir, 'tone.wav')
  const bin = existsSync(packagedFf) ? packagedFf : resolveTool('ffmpeg')
  const mk = (args: string[], out: string): void => {
    const r = spawnSync(bin, ['-y', ...args, out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr?.slice(-400) || `failed ${out}`)
    assert.ok(existsSync(out), out)
  }
  mk(['-f', 'lavfi', '-i', 'testsrc=s=320x240:d=2', '-frames:v', '50', '-pix_fmt', 'yuv420p', '-c:v', 'libvpx-vp9', '-deadline', 'realtime'], video)
  mk(['-f', 'lavfi', '-i', 'color=c=green:s=160x120', '-frames:v', '1', '-update', '1'], image)
  mk(['-f', 'lavfi', '-i', 'sine=f=440:d=1', '-c:a', 'pcm_s16le'], audio)
})

after(() => {
  rmSync(stub, { recursive: true, force: true })
})

test('resolveTool prefers packaged resources/ffmpeg when present', (t) => {
  t.diagnostic(`ffmpeg ${FFMPEG} profile ${publicSafeBinary ? 'public-safe' : 'private'}`)
  if (!existsSync(packagedFf)) {
    // Clone without a packaged build: still assert vendor/artifacts preference when present.
    const resolved = resolveTool('ffmpeg')
    assert.ok(existsSync(resolved), resolved)
    return
  }
  const ff = resolveTool('ffmpeg')
  const fp = resolveTool('ffprobe')
  const dir = path.join(packagedResources, 'ffmpeg')
  assert.equal(ff, path.join(dir, 'ffmpeg.exe'))
  assert.equal(fp, path.join(dir, 'ffprobe.exe'))
  assert.ok(existsSync(ff))
  assert.ok(existsSync(fp))
  assert.equal(FFMPEG, ff)
})

test('image and video stills are produced with packaged-layout ffmpeg', async () => {
  assert.ok(existsSync(FFMPEG), FFMPEG)
  const imgThumb = await thumbnail(image)
  const vidThumb = await thumbnail(video)
  assert.ok(imgThumb && existsSync(imgThumb), `image thumb missing: ${imgThumb}`)
  assert.ok(vidThumb && existsSync(vidThumb), `video thumb missing: ${vidThumb}`)
  assert.ok(readFileSync(imgThumb).length > 50)
  assert.ok(readFileSync(vidThumb).length > 50)
  assert.match(path.basename(imgThumb), /\.jpg(\.enc)?$/)
  assert.match(path.basename(vidThumb), /\.jpg(\.enc)?$/)
  // Real JPEG bytes in every profile (public-safe: FFmpeg PNG re-encoded by sharp), unless sealed (.enc).
  if (!vidThumb.endsWith('.enc')) assert.ok(isJpeg(readFileSync(vidThumb)), `video thumb is not a JPEG (public-safe=${publicSafeBinary})`)
})

test('audio waveform peaks are produced (Media tab audio preview)', async () => {
  const peaks = await waveform(audio)
  assert.ok(peaks && peaks.length > 10, `waveform missing/short: ${peaks?.length}`)
})

test('single-frame still write (private: mjpeg with -update 1 for FFmpeg 6 image2; public-safe: PNG via sharp)', async () => {
  const out = path.join(stub, 'still-update.part.jpg')
  await ffmpegJpegFile(['-ss', '0', '-i', video, '-frames:v', '1'], 5, out)
  assert.ok(existsSync(out) && readFileSync(out).length > 50)
  assert.ok(isJpeg(readFileSync(out)))
})
