// Main-process call sites that cannot be imported without Electron (proxies, Split, mix-render MP3): in public-safe
// every encoder they name is on the Windows allow-list or the job is refused with a reason; private args are unchanged.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { allowedEncoders, parseEncoderList } from '../src/shared/codecBackends'
import { MP3_NOT_IN_BUILD } from '../src/shared/audioQuality'
import { hardwareSampleArgs, homePreviewVideoArgs, publicSafeKeepAudio, publicSafeKeepVideo } from '../src/main/encoderArgs'
import { encodeArgs } from '../src/main/audioEncode'

process.env.MM_STUB_USERDATA = mkdtempSync(path.join(tmpdir(), 'mm-ps-main-'))
const { videoProxyEncodeArgs } = await import('../src/main/proxies')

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

test('mix render MP3: libmp3lame (private, unchanged) / refused with a reason (public-safe); FLAC in both', () => {
  assert.ok(encodeArgs({ container: 'mp3', bitDepth: 16, kbps: 256 }, 'private').includes('libmp3lame'))
  assert.throws(() => encodeArgs({ container: 'mp3', bitDepth: 16 }, 'public-safe'), { message: MP3_NOT_IN_BUILD })
  assertPublic(encodeArgs({ container: 'flac', bitDepth: 24 }, 'public-safe'), 'mix FLAC')
})
