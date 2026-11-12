import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { batchSpace, emptyClasses, fileSize, SEG_KINDS, SEGMENT_BYTES_PER_MPF, SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE, segBytesKey, segmentBytesPerMpf, type BatchWorkload } from '../src/shared/estimate'
import { segmentBitsPerPixel, segmentEncodeArgs, segmentExt } from '../src/main/encoderArgs'
import { CPU_ENCODER } from '../src/shared/perf'

/**
 * ARCH-codec-public-safe-binary-and-estimates cp1: public-safe (FFV1) segment size priors and learned key. Private
 * priors and keys stay byte-identical; public-safe disk estimates cover a real FFV1 segment.
 */
const root = join(import.meta.dirname, '..')

function withProfile<T>(profile: string | undefined, fn: () => T): T {
  const before = process.env['MM_BUILD_PROFILE']
  if (profile === undefined) delete process.env['MM_BUILD_PROFILE']
  else process.env['MM_BUILD_PROFILE'] = profile
  try {
    return fn()
  } finally {
    if (before === undefined) delete process.env['MM_BUILD_PROFILE']
    else process.env['MM_BUILD_PROFILE'] = before
  }
}

function workload(W: number, H: number, frames: number): BatchWorkload {
  const fresh = emptyClasses()
  const mpf = (frames * W * H) / 1e6
  fresh.video = { count: 1, outMpf: mpf, srcMpf: mpf }
  const all = { video: mpf, gif: 0, image: 0, imagePipe: 0, black: 0, join: 0 }
  return {
    label: 'Video', W, H, fps: 30, outFrames: frames, montageFrames: frames, format: 'mp4-h264', container: 'mp4', video: 'h264', audioCodec: 'aac',
    quality: 'standard', segEncoder: 'x264', finalEncoder: 'x264', scenes: 1, multiScene: false, panels: 1, streams: 1,
    segments: { total: 1, cached: 0, shared: 0, fresh, blurred: 0, filtered: 0, codecs: { h264: mpf }, allMpf: all },
    lanes: { files: 1, entries: 1, mpfByKind: all, maxSegments: 1, maxMpf: mpf },
    compose: { composites: 1, cached: 0, layoutMpf: mpf, inMpf: mpf, encodeMpf: mpf, panelFrames: frames, passes: 1 },
    final: 'single', joinedMpf: 0, overlays: { layers: 0, moving: 0, textImages: 0, mpf: 0 }, audio: { mode: 'none', inputs: 0, events: 0, partials: 0, sums: 0, trackSeconds: 0 }
  }
}

const freshClips = (w: BatchWorkload) => batchSpace(w, fileSize(w, null), null, null).find((i) => i.label === 'New prepared clips')!.bytes

test('private: segment priors and learned key are byte-identical to before', () => {
  assert.deepEqual(SEGMENT_BYTES_PER_MPF, { video: 0.12e6 / 8, gif: 0.1e6 / 8, image: 0.03e6 / 8, imagePipe: 0.03e6 / 8, black: 0.0005e6 / 8, join: 0.1e6 / 8 })
  assert.equal(segmentBytesPerMpf('private'), SEGMENT_BYTES_PER_MPF)
  assert.equal(withProfile(undefined, () => segmentBytesPerMpf()), SEGMENT_BYTES_PER_MPF)
  assert.equal(segBytesKey('x264', 'private'), 'segbytes|x264')
  assert.equal(segBytesKey('nvenc', 'private'), 'segbytes|nvenc')
  assert.equal(withProfile(undefined, () => segBytesKey('x264')), 'segbytes|x264')
  const w = workload(1920, 1080, 600)
  const bytes = withProfile(undefined, () => freshClips(w))
  const base = w.segments.fresh.video.outMpf * (0.12e6 / 8)
  assert.deepEqual(bytes, { low: base * 0.4, mid: base, high: base * 2.5 })
})

test('public-safe: FFV1 priors match segmentBitsPerPixel and use their own learned key', () => {
  for (const k of SEG_KINDS) if (k !== 'black') assert.equal(SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE[k], (segmentBitsPerPixel(null, 'public-safe') * 1e6) / 8, k)
  assert.ok(SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE.black > SEGMENT_BYTES_PER_MPF.black)
  assert.equal(withProfile('public-safe', () => segmentBytesPerMpf()), SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE)
  assert.equal(withProfile('public-safe', () => segBytesKey('x264')), 'segbytes|ffv1|x264')
  assert.notEqual(segBytesKey('x264', 'public-safe'), segBytesKey('x264', 'private'))
})

const ff = join(root, 'vendor/ffmpeg/ffmpeg.exe')

test('public-safe: disk estimate covers a real FFV1 segment (clean and noisy pictures)', { skip: !existsSync(ff) && 'no vendor ffmpeg' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-segprior-'))
  try {
    const W = 1280
    const H = 720
    const frames = 30
    const w = workload(W, H, frames)
    const est = withProfile('public-safe', () => freshClips(w))
    for (const [name, src, bound] of [
      ['clean', `testsrc2=size=${W}x${H}:rate=30`, 'mid'],
      ['noisy', `testsrc2=size=${W}x${H}:rate=30,noise=alls=30:allf=t+u`, 'high'] // worst case (~8.4 bits/px measured): the disk check uses need.high
    ] as const) {
      const out = join(dir, `${name}${segmentExt('public-safe')}`)
      execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', src, '-an', '-frames:v', String(frames), ...segmentEncodeArgs(CPU_ENCODER, 2, null, 'public-safe').codec, '-r', '30', '-video_track_timescale', '90000', out], { windowsHide: true })
      const actual = statSync(out).size
      console.log(`${name}: FFV1 ${actual} B (${((actual * 8) / (W * H * frames)).toFixed(2)} bits/px), estimate mid ${Math.round(est.mid)} high ${Math.round(est.high)}`)
      assert.ok(est[bound] >= actual, `${name}: estimate ${bound} ${est[bound]} < real FFV1 ${actual}`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
