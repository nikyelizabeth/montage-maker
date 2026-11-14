// Main-process call sites that cannot be imported without Electron (proxies, Split, mix-render MP3): in public-safe
// every encoder they name is on the Windows allow-list or the job is refused with a reason; private args are unchanged.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { INTERNAL_ENCODER_USES, allowedEncoders, parseEncoderList } from '../src/shared/codecBackends'
import { MP3_NOT_IN_BUILD } from '../src/shared/audioQuality'
import {
  GIF_NOT_IN_BUILD,
  assertGifEncoder,
  benchStillArgs,
  hardwareSampleArgs,
  homePreviewVideoArgs,
  jpegQualityFor,
  jpegStillArgs,
  publicSafeKeepAudio,
  publicSafeKeepVideo
} from '../src/main/encoderArgs'
import { encodeArgs } from '../src/main/audioEncode'

process.env.MM_STUB_USERDATA = mkdtempSync(path.join(tmpdir(), 'mm-ps-main-'))
const { videoProxyEncodeArgs } = await import('../src/main/proxies')
const { frameArgs } = await import('../src/main/library/embedder')

const PUBLIC = new Set(allowedEncoders('public-safe', 'win'))
const encodersIn = (args: string[]): string[] => args.flatMap((a, i) => (a === '-c:v' || a === '-c:a' ? [args[i + 1]] : []))
const assertPublic = (args: string[], what: string): void => {
  const names = encodersIn(args)
  assert.ok(names.length, `${what}: no encoder`)
  for (const n of names) assert.ok(PUBLIC.has(n), `${what}: ${n} is not on the public-safe allow-list`)
}

test('video proxies: x264 (private, unchanged) / realtime VP9 in the same .mp4 (public-safe)', () => {
  assert.deepEqual(videoProxyEncodeArgs({ gif: false }, 'private'), [
    '-an', '-sn', '-dn',
    '-vf', 'scale=w=if(gt(ih\\,iw)\\,trunc(min(540\\,iw)/2)*2\\,-2):h=if(gt(ih\\,iw)\\,-2\\,trunc(min(540\\,ih)/2)*2):flags=bilinear,format=yuv420p,setsar=1',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26',
    '-g', '12', '-keyint_min', '12', '-sc_threshold', '0',
    '-fps_mode', 'vfr', '-movflags', '+faststart', '-threads', '2'
  ])
  for (const gif of [false, true]) {
    const pub = videoProxyEncodeArgs({ gif }, 'public-safe')
    assertPublic(pub, `proxy gif=${gif}`)
    assert.equal(pub[pub.indexOf('-g') + 1], '12')
  }
})

test('home preview clips and the hardware decode-test sample', () => {
  assert.deepEqual(homePreviewVideoArgs('private'), ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28'])
  assert.deepEqual(hardwareSampleArgs('private'), ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'])
  assertPublic(homePreviewVideoArgs('public-safe'), 'home preview')
  assertPublic(hardwareSampleArgs('public-safe'), 'hardware sample')
  // The QSV decode test forces the h264_qsv decoder, so the sample must stay H.264.
  assert.equal(hardwareSampleArgs('public-safe')[1], 'h264_mf')
})

test('Split keep-format (public-safe): H.264 -> h264_mf, AV1 on the CPU, AAC -> aac_mf; HEVC/ProRes/MPEG-4/MJPEG/MP3/AC-3/ALAC refused', () => {
  const h264 = publicSafeKeepVideo('h264', 4)!
  assertPublic(h264.codec, 'split H.264')
  assert.equal(h264.label, 'Windows (H.264)')
  assertPublic(publicSafeKeepVideo('av1', 4)!.codec, 'split AV1')
  // VP9/VP8 keep their private (royalty-free) arguments.
  assert.equal(publicSafeKeepVideo('vp9', 4), null)
  for (const c of ['hevc', 'prores', 'mpeg4', 'mjpeg']) assert.throws(() => publicSafeKeepVideo(c, 4), /in this build/)
  assert.deepEqual(publicSafeKeepAudio('aac', 320000, 44100, 2), ['-c:a', 'aac_mf', '-b:a', '192k'])
  assert.deepEqual(publicSafeKeepAudio('aac', 96000, 32000, 6), ['-c:a', 'aac_mf', '-b:a', '96k', '-ar', '44100', '-ac', '2'])
  assert.equal(publicSafeKeepAudio('opus', 160000, 48000, 2), null)
  for (const c of ['mp3', 'ac3', 'eac3', 'alac']) assert.throws(() => publicSafeKeepAudio(c, undefined, undefined, undefined), /in this build/)
})

const root = path.join(import.meta.dirname, '..')
const BIN = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'node_modules/ffmpeg-static/ffmpeg.exe']
  .map((p) => path.join(root, p))
  .find((b) => existsSync(b) && ['h264_mf', 'libvpx-vp9'].every((n) => parseEncoderList(spawnSync(b, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true }).stdout ?? '').includes(n)))
test('real encode: public-safe proxy (VP9 in .mp4) and decode-test sample (h264_mf) are valid files', { skip: !BIN && 'no local FFmpeg with h264_mf + libvpx-vp9' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-ps-proxy-'))
  try {
    const run = (args: string[], out: string): string => {
      const r = spawnSync(BIN!, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-t', '1', ...args, out], { encoding: 'utf8', windowsHide: true })
      assert.equal(r.status, 0, (r.stderr ?? '').slice(-400))
      return spawnSync(BIN!, ['-hide_banner', '-i', out], { encoding: 'utf8', windowsHide: true }).stderr ?? ''
    }
    assert.match(run(videoProxyEncodeArgs({ gif: false }, 'public-safe'), path.join(dir, 'p.mp4')), /Video: vp9/)
    assert.match(run(hardwareSampleArgs('public-safe'), path.join(dir, 's.mp4')), /Video: h264/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// ---------- JPEG stills and GIF (public-safe FFmpeg has no mjpeg / gif encoder) ----------

test('JPEG stills: private mjpeg args unchanged; public-safe = PNG on stdout (allow-listed)', () => {
  assert.deepEqual(jpegStillArgs(5, 'x.part.jpg', 'private'), { args: ['-q:v', '5', '-threads', '1', '-update', '1', 'x.part.jpg'], png: false })
  assert.deepEqual(jpegStillArgs(5, 'pipe:1', 'private'), { args: ['-q:v', '5', '-threads', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'], png: false })
  assert.deepEqual(jpegStillArgs(2, 'c.jpg', 'private').args, ['-q:v', '2', '-threads', '1', '-update', '1', 'c.jpg'])
  for (const out of ['x.part.jpg', 'pipe:1']) {
    const p = jpegStillArgs(5, out, 'public-safe')
    assert.equal(p.png, true)
    assert.equal(p.args.at(-1), 'pipe:1')
    assertPublic(p.args, `still ${out}`)
  }
  assert.deepEqual(frameArgs('a.mp4', 'video', 3.5, 'private'), [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-ss', '3.50', '-i', 'a.mp4',
    '-an', '-frames:v', '1', '-vf', "scale='if(gt(iw,ih),-2,448)':'if(gt(iw,ih),448,-2)'", '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '3', 'pipe:1'
  ])
  assertPublic(frameArgs('a.mp4', 'video', 3.5, 'public-safe'), 'library frame')
  assert.deepEqual(benchStillArgs('private'), { codec: ['-q:v', '3'], ext: '.jpg' })
  assertPublic(benchStillArgs('public-safe').codec, 'benchmark photos')
  assert.equal(benchStillArgs('public-safe').ext, '.png')
  assert.throws(() => assertGifEncoder('public-safe'), { message: GIF_NOT_IN_BUILD })
  assert.doesNotThrow(() => assertGifEncoder('private'))
  assert.equal(jpegQualityFor(2), 90)
  assert.equal(jpegQualityFor(5), 75)
})

/** Source lines that make FFmpeg encode JPEG (an mjpeg -q:v or -c:v mjpeg output) or GIF (palette + implicit gif). */
const mainFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mainFiles(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []))
test('every FFmpeg JPEG/GIF output site is routed (stillFrame / profile branch) or refused in public-safe', () => {
  // file -> how its JPEG/GIF encoder use behaves in public-safe (grep-backed: a new site fails this test until listed).
  const SITES: Record<string, string> = {
    'src/main/encoderArgs.ts': 'jpegStillArgs / benchStillArgs private branches; public-safe png',
    'src/main/library/embedder.ts': 'frameArgs private branch; public-safe png',
    'src/main/homeBackground.ts': 'private branch; public-safe ffmpegJpegFile (png + sharp)',
    'src/main/split.ts': 'keep-format MPEG-4 / Motion JPEG video: refused (publicSafeKeepVideo)',
    'src/main/convert.ts': 'videoToGif: refused (assertGifEncoder)',
    'src/main/bgSegments.ts': 'mjpeg DECODER input (-c:v mjpeg before -i pipe:0), not an encoder',
    'src/main/images.ts': 'mjpeg DECODER input args for sharp-made JPEG, not an encoder'
  }
  const found = new Set<string>()
  for (const f of mainFiles(path.join(root, 'src/main'))) {
    const text = readFileSync(f, 'utf8')
    if (/'-q:v'|'-c:v',\s*'mjpeg'|palettegen/.test(text)) found.add(path.relative(root, f).replace(/\\/g, '/'))
  }
  assert.deepEqual([...found].sort(), Object.keys(SITES).sort())
  const convert = readFileSync(path.join(root, 'src/main/convert.ts'), 'utf8')
  assert.ok(convert.indexOf('assertGifEncoder()') > convert.indexOf("case 'videoToGif'"), 'GIF conversion checks the build first')
  // The routed still sites go through stillFrame.ts (no literal mjpeg arguments left there).
  for (const f of ['thumbs.ts', 'frameStrip.ts', 'customThumb.ts', 'projectPreviews.ts']) assert.match(readFileSync(path.join(root, 'src/main', f), 'utf8'), /ffmpegJpeg(File|Buffer)\(/, f)
  for (const u of INTERNAL_ENCODER_USES.filter((x) => x.encoder === 'mjpeg' || x.encoder === 'gif')) {
    assert.ok(existsSync(path.join(root, u.file)), u.file)
    assert.ok(u.publicRoute && (u.publicRoute.startsWith('png') || u.publicRoute.startsWith('refused')), `${u.file}: ${u.publicRoute}`)
  }
})

const PS_BIN = path.join(root, 'vendor/ffmpeg-public-safe/ffmpeg.exe')
test('real public-safe encode of each still path (vendor/ffmpeg-public-safe): PNG out, sharp JPEG; no mjpeg/gif encoder', { skip: !existsSync(PS_BIN) && 'no vendor/ffmpeg-public-safe' }, async () => {
  const sharp = (await import('sharp')).default
  const encs = parseEncoderList(spawnSync(PS_BIN, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true }).stdout ?? '')
  assert.ok(!encs.includes('mjpeg') && !encs.includes('gif') && encs.includes('png'), 'public-safe binary: png yes, mjpeg/gif no')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-ps-stills-'))
  try {
    const clip = path.join(dir, 'c.webm')
    const mk = spawnSync(PS_BIN, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-t', '2', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', clip], { encoding: 'utf8', windowsHide: true })
    assert.equal(mk.status, 0, mk.stderr)
    const isPng = (b: Buffer): boolean => b.subarray(0, 4).toString('hex') === '89504e47'
    const still = async (input: string[], what: string): Promise<void> => {
      const r = spawnSync(PS_BIN, ['-v', 'error', ...input, ...jpegStillArgs(5, 'pipe:1', 'public-safe').args], { windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
      assert.equal(r.status, 0, `${what}: ${r.stderr?.toString().slice(-300)}`)
      assert.ok(isPng(r.stdout), `${what}: PNG on stdout`)
      const jpeg = await sharp(r.stdout).jpeg({ quality: jpegQualityFor(5) }).toBuffer()
      assert.equal(jpeg.subarray(0, 3).toString('hex'), 'ffd8ff', `${what}: sharp JPEG`)
    }
    await still(['-ss', '1', '-i', clip, '-frames:v', '1', '-vf', 'scale=320:-2'], 'thumbnail')
    await still(['-ss', '0.500', '-i', clip, '-frames:v', '1', '-vf', 'scale=-2:72'], 'frame strip tile')
    await still(['-ss', '0', '-i', clip, '-frames:v', '1'], 'custom thumbnail')
    await still(['-y', '-ss', '1', '-i', clip, '-frames:v', '1', '-vf', 'scale=480:-2'], 'home preview frame')
    await still(['-y', '-ss', '1', '-i', clip, '-frames:v', '1', '-vf', "scale='min(2560,iw)':'min(2560,ih)':force_original_aspect_ratio=decrease"], 'home background')
    const lib = spawnSync(PS_BIN, frameArgs(clip, 'video', 1, 'public-safe'), { windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
    assert.equal(lib.status, 0, lib.stderr?.toString())
    assert.ok(isPng(lib.stdout), 'library frame: PNG')
    assert.equal((await sharp(lib.stdout).metadata()).height, 448)
    const b = benchStillArgs('public-safe')
    const bench = spawnSync(PS_BIN, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=1', '-frames:v', '3', ...b.codec, path.join(dir, `photo_%03d${b.ext}`)], { encoding: 'utf8', windowsHide: true })
    assert.equal(bench.status, 0, bench.stderr)
    for (const n of ['photo_001.png', 'photo_003.png']) assert.ok(isPng(readFileSync(path.join(dir, n))), n)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('mix render MP3: libmp3lame (private, unchanged) / refused with a reason (public-safe); FLAC in both', () => {
  assert.ok(encodeArgs({ container: 'mp3', bitDepth: 16, kbps: 256 }, 'private').includes('libmp3lame'))
  assert.throws(() => encodeArgs({ container: 'mp3', bitDepth: 16 }, 'public-safe'), { message: MP3_NOT_IN_BUILD })
  assertPublic(encodeArgs({ container: 'flac', bitDepth: 24 }, 'public-safe'), 'mix FLAC')
})
