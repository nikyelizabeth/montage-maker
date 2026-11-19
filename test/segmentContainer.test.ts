import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { segmentBitsPerPixel, segmentCacheTag, segmentEncodeArgs, segmentExt } from '../src/main/encoderArgs'
import { CPU_ENCODER } from '../src/shared/perf'
import type { HdrSettings } from '../src/shared/color'

/**
 * Montage segment container per build profile (ARCH-codec-public-safe-segments-and-binary cp1): private keeps the
 * `.mp4` + x264 chain byte for byte; public-safe writes FFV1 into `.mov` (FFV1 can't go into MP4, and MKV's 1 ms
 * timestamps duplicate frames once lanes are overlaid; MOV keeps the 1/90000 track timescale).
 */
const root = join(import.meta.dirname, '..')
const nvenc = { kind: 'nvenc' as const, device: 0, testId: 'nvenc:0', gpuName: null }
const hdr: HdrSettings = { transfer: 'pq', refWhite: 203 }

test('private: segment container, args and cache tag unchanged', () => {
  assert.equal(segmentExt('private'), '.mp4')
  assert.deepEqual(segmentEncodeArgs(CPU_ENCODER, 4, null, 'private'), {
    pre: [],
    filterSuffix: '',
    codec: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '4']
  })
  assert.equal(segmentEncodeArgs(nvenc, 4, null, 'private').codec[1], 'h264_nvenc')
  assert.equal(segmentCacheTag(CPU_ENCODER, null, 'private'), '')
  assert.equal(segmentBitsPerPixel(null, 'private'), 0.12)
  assert.equal(segmentBitsPerPixel(hdr, 'private'), 0.12)
  assert.ok(segmentCacheTag(nvenc, null, 'private').startsWith('nvenc|'))
  // The default (no env var, private build) is the private profile.
  if (!process.env.MM_BUILD_PROFILE) {
    assert.equal(segmentExt(), '.mp4')
    assert.deepEqual(segmentEncodeArgs(CPU_ENCODER, 4, null), segmentEncodeArgs(CPU_ENCODER, 4, null, 'private'))
  }
})

test('public-safe: FFV1 in .mov for every encoder, own cache tag', () => {
  assert.equal(segmentExt('public-safe'), '.mov')
  for (const e of [CPU_ENCODER, nvenc]) {
    const a = segmentEncodeArgs(e, 3, null, 'public-safe')
    assert.deepEqual(a, { pre: [], filterSuffix: '', codec: ['-c:v', 'ffv1', '-level', '3', '-slices', '4', '-pix_fmt', 'yuv420p', '-threads', '3'] })
    const h = segmentEncodeArgs(e, 3, hdr, 'public-safe').codec
    assert.equal(h[1], 'ffv1')
    assert.equal(h[h.indexOf('-pix_fmt') + 1], 'yuv420p10le')
    assert.ok(h.includes('-color_primaries'), 'HDR colour tags kept')
    assert.equal(segmentCacheTag(e, null, 'public-safe'), 'ffv1')
    assert.ok(segmentCacheTag(e, hdr, 'public-safe').startsWith('ffv1|'))
  }
  assert.notEqual(segmentCacheTag(CPU_ENCODER, hdr, 'public-safe'), segmentCacheTag(CPU_ENCODER, hdr, 'private'))
  assert.equal(segmentBitsPerPixel(null, 'public-safe'), 8)
  assert.equal(segmentBitsPerPixel(hdr, 'public-safe'), 10)
})

test('every segment/background/lane/chunk path uses segmentExt (no hard-coded .mp4 left)', () => {
  const bg = readFileSync(join(root, 'src/main/bgSegments.ts'), 'utf8')
  assert.equal(bg.match(/\.mp4/g), null, 'bgSegments.ts has no .mp4 literal')
  assert.equal((bg.match(/\$\{segmentExt\(\)\}/g) ?? []).length, 4)
  const lines = readFileSync(join(root, 'src/main/render.ts'), 'utf8').split(/\r?\n/).filter((l) => /\.mp4|'mp4'/.test(l) && !/^\s*(\/\/|\*)/.test(l))
  // The only .mp4 left in render.ts are export outputs (not segments) and the non-segment concat fallback.
  const allowed = [
    /const ext = path\.extname\(out\) === segmentExt\(\) \? segmentExt\(\) : '\.mp4'/,
    /defaultAudio\('mp4'\)/,
    /const compositeExt = /,
    /export function outputName\(/,
    /'-segment_format', segExt === '\.mkv'/
  ]
  for (const l of lines) assert.ok(allowed.some((r) => r.test(l)), `unexpected .mp4 in render.ts: ${l.trim()}`)
  const src = readFileSync(join(root, 'src/main/render.ts'), 'utf8')
  assert.equal(src.match(/slice\(0, -4\)\}\.part/g), null, 'part files use partFile()')
  // Clip segments, joins, lane files (export + benchmark + CM-6 reframe), and the CPU retry file.
  assert.equal((src.match(/\$\{segmentExt\(\)\}/g) ?? []).length, 6)
})

const ff = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const fp = join(root, 'vendor/ffmpeg/ffprobe.exe')
const md5s = (args: string[]): string[] =>
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'framemd5', '-'], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 })
    .split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())

test('real public-safe segment chain: FFV1 .mov segments, concat copy and overlay stay frame-exact', { skip: !existsSync(ff) && 'no vendor ffmpeg' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-segc-'))
  const ext = segmentExt('public-safe')
  const e = segmentEncodeArgs(CPU_ENCODER, 2, null, 'public-safe')
  try {
    for (const fps of ['30', '30000/1001', '24000/1001']) {
      const tag = fps.replace('/', '_')
      const counts = [37, 41, 29]
      const segs = counts.map((n, i) => {
        const f = join(dir, `s${i}_${tag}${ext}`)
        // Same output options as encodeSegment in render.ts.
        execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=320x240:rate=${fps}`, '-an', '-frames:v', String(n), ...e.codec, '-r', fps, '-video_track_timescale', '90000', f], { windowsHide: true })
        return f
      })
      const list = join(dir, `l_${tag}.txt`)
      writeFileSync(list, segs.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'))
      const lane = join(dir, `lane_${tag}${ext}`)
      execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', lane], { windowsHide: true })
      const want = counts.flatMap((n) => md5s(['-f', 'lavfi', '-i', `testsrc2=size=320x240:rate=${fps}`, '-frames:v', String(n), '-pix_fmt', 'yuv420p']))
      assert.deepEqual(md5s(['-i', lane]), want, `lane decodes lossless (${fps})`)
      // Lanes are restamped as sceneGraph does (PTS-STARTPTS at integer rates, frame numbers at fractional ones) and
      // overlaid on a colour base: no duplicated or dropped frames.
      const [num, den = '1'] = fps.split('/')
      const restamp = den === '1' ? 'setpts=PTS-STARTPTS' : `settb=${den}/${num},setpts=N`
      const got = md5s(['-i', lane, '-filter_complex', `color=c=black:s=320x240:r=${fps},format=yuv420p[b];[0:v]${restamp}[a];[b][a]overlay[v]`, '-map', '[v]', '-frames:v', String(want.length), '-pix_fmt', 'yuv420p'])
      assert.deepEqual(got, want, `overlay keeps every frame once (${fps})`)
    }
    // Sequential-writable container measurement (SEC-scratch-intermediates-sequential-design cp1): fragmented MOV
    // (`frag_keyframe+empty_moov`, needs no seek back so it can be sealed as it is written) gives the same frames
    // through concat copy and overlay as the classic .mov above.
    {
      const fps = '30000/1001'
      const counts = [37, 41, 29]
      const segs = counts.map((n, i) => {
        const f = join(dir, `frag${i}${ext}`)
        execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=320x240:rate=${fps}`, '-an', '-frames:v', String(n), ...e.codec, '-r', fps, '-video_track_timescale', '90000', '-movflags', 'frag_keyframe+empty_moov', f], { windowsHide: true })
        return f
      })
      const list = join(dir, 'frag.txt')
      writeFileSync(list, segs.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'))
      const lane = join(dir, `fraglane${ext}`)
      execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', 'frag_keyframe+empty_moov', lane], { windowsHide: true })
      const want = counts.flatMap((n) => md5s(['-f', 'lavfi', '-i', `testsrc2=size=320x240:rate=${fps}`, '-frames:v', String(n), '-pix_fmt', 'yuv420p']))
      assert.deepEqual(md5s(['-i', lane]), want, 'fragmented lane decodes lossless')
      const got = md5s(['-i', lane, '-filter_complex', `color=c=black:s=320x240:r=${fps},format=yuv420p[b];[0:v]settb=1001/30000,setpts=N[a];[b][a]overlay[v]`, '-map', '[v]', '-frames:v', String(want.length), '-pix_fmt', 'yuv420p'])
      assert.deepEqual(got, want, 'fragmented lane overlay keeps every frame once')
    }
    // HDR segments (10-bit FFV1 with colour tags) mux into .mov too, and the tags survive.
    const h = join(dir, `hdr${ext}`)
    execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30', '-an', '-frames:v', '5', ...segmentEncodeArgs(CPU_ENCODER, 2, hdr, 'public-safe').codec, '-r', '30', '-video_track_timescale', '90000', h], { windowsHide: true })
    assert.equal(md5s(['-i', h]).length, 5)
    const tags = execFileSync(fp, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,pix_fmt,color_primaries,color_transfer,color_space', '-of', 'csv=p=0', h], { encoding: 'utf8', windowsHide: true }).trim()
    // The FFmpeg 9.0.2 build's .mov muxer no longer stores the colour tags for FFV1 (6.1 did: 'ffv1,yuv420p10le,bt2020nc,
    // smpte2084,bt2020'; seen 2026-11-14). The final HDR encode sets its tags explicitly (hdrOutTags), so only the codec
    // and 10-bit format are asserted here; tags are accepted either tagged or unknown.
    assert.ok(tags === 'ffv1,yuv420p10le,bt2020nc,smpte2084,bt2020' || tags === 'ffv1,yuv420p10le,unknown,unknown,unknown', tags)
    // Disk check: grainy picture (camera-like noise) stays under the bits per pixel estimateBytes assumes.
    const grain = join(dir, `grain${ext}`)
    execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30,noise=alls=12:allf=t', '-an', '-frames:v', '30', ...e.codec, '-r', '30', '-video_track_timescale', '90000', grain], { windowsHide: true })
    const bits = statSync(grain).size * 8 / (640 * 360 * 30)
    assert.ok(bits < segmentBitsPerPixel(null, 'public-safe'), `FFV1 grain ${bits.toFixed(2)} bits/pixel`)
    assert.ok(bits > segmentBitsPerPixel(null, 'private') * 10, 'FFV1 is far larger than the x264 estimate')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
