// Every former hard-coded libx264/AAC call site in the owned main-process files picks an encoder that is in the
// public-safe Windows allow-list when the profile is public-safe, and keeps its exact private arguments otherwise.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { allowedEncoders, parseEncoderList } from '../src/shared/codecBackends'
import { benchSourceArgs, demoMediaArgs, videoEncodeArgs, webpConvertArgs } from '../src/main/encoderArgs'
import { CPU_ENCODER, X264_CRF } from '../src/shared/perf'
import { aacArgs, audioBitrate, audioEncodeArgs, audioFileFormats, audioPresets, MP3_NOT_IN_BUILD } from '../src/shared/audioQuality'

const PUBLIC = new Set(allowedEncoders('public-safe', 'win'))
const encodersIn = (args: string[]): string[] => args.flatMap((a, i) => (a === '-c:v' || a === '-c:a' ? [args[i + 1]] : []))
const assertPublic = (args: string[], what: string): void => {
  const names = encodersIn(args)
  assert.ok(names.length, `${what}: no encoder`)
  for (const n of names) assert.ok(PUBLIC.has(n), `${what}: ${n} is not on the public-safe allow-list`)
}

test('CPU-kind H.264 export: libx264 (private, unchanged) / h264_mf (public-safe)', () => {
  const o = { quality: 'standard' as const, preset: 'medium' as const, threads: 4 }
  assert.deepEqual(videoEncodeArgs(CPU_ENCODER, o, false, 'private').codec, ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(X264_CRF.standard), '-pix_fmt', 'yuv420p', '-threads', '4'])
  const pub = videoEncodeArgs(CPU_ENCODER, o, false, 'public-safe')
  assert.equal(pub.codec[1], 'h264_mf')
  assertPublic(pub.codec, 'H.264 export')
})

test('benchmark sources: x264 MP4 (private, unchanged) / VP9 MKV (public-safe)', () => {
  assert.deepEqual(benchSourceArgs(16, 'private'), { codec: ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '16', '-pix_fmt', 'yuv420p'], ext: '.mp4' })
  const pub = benchSourceArgs(16, 'public-safe')
  assert.equal(pub.ext, '.mkv')
  assertPublic(pub.codec, 'benchmark source')
})

test('demo media: x264 MP4 + AAC M4A (private, unchanged) / VP9 WebM + Opus (public-safe)', () => {
  const priv = demoMediaArgs('private')
  assert.deepEqual(priv.video, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'])
  assert.deepEqual(priv.music, ['-c:a', 'aac', '-b:a', '160k'])
  assert.equal(priv.videoExt + priv.musicExt, '.mp4.m4a')
  const pub = demoMediaArgs('public-safe')
  assert.equal(pub.videoExt + pub.musicExt, '.webm.opus')
  assertPublic(pub.video, 'demo video')
  assertPublic(pub.music, 'demo music')
})

// Real encode with the public-safe arguments. Prefers the public-safe binary; any local FFmpeg with the needed encoders
// proves the arguments (the npm ffmpeg-static build has Media Foundation; our private self-built one does not).
const root = path.join(import.meta.dirname, '..')
const CANDIDATES = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe', 'node_modules/ffmpeg-static/ffmpeg.exe'].map((p) => path.join(root, p)).filter((p) => existsSync(p))
const encodersOf = (bin: string): Set<string> => new Set(parseEncoderList(spawnSync(bin, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true }).stdout ?? ''))
const binWith = (names: string[]): string | null => CANDIDATES.find((b) => { const e = encodersOf(b); return names.every((n) => e.has(n)) }) ?? null
const encodeAndProbe = (bin: string, input: string[], codec: string[], out: string): string => {
  const r = spawnSync(bin, ['-v', 'error', '-y', ...input, ...codec, out], { encoding: 'utf8', windowsHide: true })
  assert.equal(r.status, 0, `${path.basename(out)}: ${(r.stderr ?? '').slice(-400)}`)
  return spawnSync(bin, ['-hide_banner', '-i', out], { encoding: 'utf8', windowsHide: true }).stderr ?? ''
}
const H264_BIN = binWith(['h264_mf'])
test('real encode: public-safe H.264 export args make an H.264 MP4 through Media Foundation', { skip: !H264_BIN && 'no local FFmpeg with h264_mf' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-ps-h264-'))
  try {
    const { codec } = videoEncodeArgs(CPU_ENCODER, { quality: 'standard', preset: 'medium', threads: 2 }, false, 'public-safe')
    console.log(`h264_mf via ${H264_BIN}`)
    assert.match(encodeAndProbe(H264_BIN!, ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30', '-t', '1'], codec, path.join(dir, 'o.mp4')), /Video: h264/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
const RF_BIN = binWith(['libvpx-vp9', 'libopus', 'png'])
test('real encode: public-safe demo (VP9 WebM + Opus), benchmark source (VP9 MKV) and WebP (PNG MOV) args', { skip: !RF_BIN && 'no local FFmpeg with libvpx-vp9/libopus/png' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-ps-rf-'))
  try {
    const src = ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30', '-t', '1']
    const demo = demoMediaArgs('public-safe')
    assert.match(encodeAndProbe(RF_BIN!, src, demo.video, path.join(dir, `d${demo.videoExt}`)), /Video: vp9/)
    assert.match(encodeAndProbe(RF_BIN!, ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '1'], demo.music, path.join(dir, `m${demo.musicExt}`)), /Audio: opus/)
    const bench = benchSourceArgs(16, 'public-safe')
    assert.match(encodeAndProbe(RF_BIN!, src, bench.codec, path.join(dir, `b${bench.ext}`)), /Video: vp9/)
    const webp = webpConvertArgs(false, 'public-safe')
    assert.match(encodeAndProbe(RF_BIN!, [...src, '-vf', webp.vf], webp.codec, path.join(dir, `w${webp.ext}`)), /Video: png/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('AAC: FFmpeg aac (private, unchanged) / aac_mf with accepted bitrate, rate and channels (public-safe)', () => {
  const mix = { rate: 48000, channels: 2, bits: 24 }
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 320 }, mix, 'private'), ['-c:a', 'aac', '-b:a', '320k'])
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 192 }, { rate: 96000, channels: 6 }, 'private'), ['-c:a', 'aac', '-b:a', '192k'])
  assert.deepEqual(aacArgs(160, 'private'), ['-c:a', 'aac', '-b:a', '160k'])
  assert.deepEqual(aacArgs(96, 'private'), ['-c:a', 'aac', '-b:a', '96k'])
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 320 }, mix, 'public-safe'), ['-c:a', 'aac_mf', '-b:a', '192k'])
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 128 }, mix, 'public-safe'), ['-c:a', 'aac_mf', '-b:a', '128k'])
  // 96 kHz 5.1 source: resampled to 48 kHz and downmixed to stereo, which aac_mf accepts.
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 192 }, { rate: 96000, channels: 6 }, 'public-safe'), ['-c:a', 'aac_mf', '-b:a', '192k', '-ar', '48000', '-ac', '2'])
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 192, rate: 96000 }, { rate: 96000, channels: 2 }, 'public-safe'), ['-c:a', 'aac_mf', '-b:a', '192k', '-ar', '48000'])
  assertPublic(aacArgs(160, 'public-safe'), 'fixed AAC')
  assert.deepEqual(audioPresets('mp4', { profile: 'public-safe' }).map((p) => p.q.bitrate), [128, 160, 192])
  assert.equal(audioBitrate({ codec: 'aac', bitrate: 320 }, mix, 'public-safe').bps, 192000)
})

test('MP3: libmp3lame (private, unchanged) / refused with a reason and hidden (public-safe)', () => {
  assert.deepEqual(audioEncodeArgs({ codec: 'mp3', bitrate: 192 }, { rate: 44100, channels: 2 }, 'private'), ['-c:a', 'libmp3lame', '-b:a', '192k'])
  assert.throws(() => audioEncodeArgs({ codec: 'mp3', bitrate: 192 }, { rate: 44100, channels: 2 }, 'public-safe'), { message: MP3_NOT_IN_BUILD })
  assert.deepEqual(audioFileFormats('private').map((f) => f.id), ['m4a', 'mp3', 'wav', 'flac'])
  assert.deepEqual(audioFileFormats('public-safe').map((f) => f.id), ['m4a', 'wav', 'flac'])
  assert.equal(audioPresets('mp3', { profile: 'public-safe' }).length, 0)
})

const MP4_BIN = binWith(['h264_mf', 'aac_mf'])
test('real encode: public-safe H.264 + AAC args make an H.264/AAC MP4 through Media Foundation', { skip: !MP4_BIN && 'no local FFmpeg with h264_mf + aac_mf' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-ps-mp4-'))
  try {
    const { codec } = videoEncodeArgs(CPU_ENCODER, { quality: 'standard', preset: 'medium', threads: 2 }, false, 'public-safe')
    const audio = audioEncodeArgs({ codec: 'aac', bitrate: 192 }, { rate: 48000, channels: 2, bits: 24 }, 'public-safe')
    console.log(`h264_mf + aac_mf via ${MP4_BIN}`)
    const input = ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '1']
    const probe = encodeAndProbe(MP4_BIN!, input, [...codec, ...audio], path.join(dir, 'o.mp4'))
    assert.match(probe, /Video: h264/)
    assert.match(probe, /Audio: aac/)
    // Fixed-bitrate AAC from a mono 44.1 kHz source (proxies, Convert).
    assert.match(encodeAndProbe(MP4_BIN!, ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '1'], aacArgs(160, 'public-safe'), path.join(dir, 'a.m4a')), /Audio: aac.*48000 Hz, stereo/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('animated WebP conversion: opaque x264 MP4 (private, unchanged) / PNG MOV (alpha, or any public-safe)', () => {
  const priv = webpConvertArgs(false, 'private')
  assert.deepEqual(priv.codec, ['-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p'])
  assert.equal(priv.ext, '.mp4')
  assert.deepEqual(webpConvertArgs(true, 'private'), webpConvertArgs(true, 'public-safe'))
  for (const alpha of [false, true]) {
    const pub = webpConvertArgs(alpha, 'public-safe')
    assert.equal(pub.ext, '.mov')
    assertPublic(pub.codec, `webp alpha=${alpha}`)
  }
})
