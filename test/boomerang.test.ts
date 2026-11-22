// TL-freeze-reverse: boomerang recipe (forward leg then back, seam shown once, silent, refusals).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { timeRemap } from '../src/main/segmentGraph'
import { boomerangRefusal, setClipBoomerang } from '../src/shared/montage/edit'
import { clipAudible, isRemapped, remapTime, sourceSpan, speedBadge } from '../src/shared/montage/speed'

const FPS = 10
const video = { id: 'm', kind: 'video', naturalDuration: 10 } as never

test('boomerang goes forward then back and repeats; seam frame is not doubled', () => {
  const c = { in: 1, boomerang: 1 }
  const t = (k: number): number => remapTime(c, k, 100, FPS, 10)
  const times = Array.from({ length: 19 }, (_, k) => +t(k).toFixed(3))
  // 10 source frames (1.0..1.9): forward 0..9, back 8..1 (period 18), then repeats.
  assert.deepEqual(times.slice(0, 10), [1.05, 1.15, 1.25, 1.35, 1.45, 1.55, 1.65, 1.75, 1.85, 1.95].map((v) => +(v - 0.0005).toFixed(3)))
  assert.notEqual(times[9], times[10], 'turn-around frame is not doubled')
  assert.equal(times[10], times[8])
  assert.equal(times[18], times[0], 'cycle repeats')
})

test('boomerang is remapped, silent, badge honest, span capped', () => {
  const c = { in: 0, boomerang: 3 }
  assert.equal(isRemapped(c), true)
  assert.equal(clipAudible(c), false)
  assert.equal(speedBadge(c), 'Boomerang')
  assert.equal(sourceSpan(c, 9, 2), 2)
})

test('boomerangRefusal / setClipBoomerang', () => {
  const c = { id: 'c', sourceId: 'm', start: 0, duration: 4, hold: 0, filter: 'none' } as never
  assert.equal(boomerangRefusal(c, 2, video), null)
  assert.match(boomerangRefusal(c, 0.01, video) ?? '', /at least/)
  assert.match(boomerangRefusal(c, 25, video) ?? '', /at most/)
  assert.match(boomerangRefusal(c, 2, undefined) ?? '', /videos/)
  assert.match(boomerangRefusal({ ...(c as object), reverse: true } as never, 2, video) ?? '', /reversed/)
  assert.match(boomerangRefusal({ ...(c as object), freeze: true } as never, 2, video) ?? '', /freeze/)
  setClipBoomerang(c, 2)
  assert.equal((c as { boomerang?: number }).boomerang, 2)
  setClipBoomerang(c, null)
  assert.equal((c as { boomerang?: number }).boomerang, undefined)
})

// Export agreement: the FFmpeg chain (timeRemap) shows the same source frames, in the same order, as remapTime (preview).
test('export chain ping-pongs the same source frames as remapTime', { skip: !existsSync(FFMPEG) && 'no FFmpeg binary' }, () => {
  const clip = { in: 0, boomerang: 0.5, item: { kind: 'video', naturalDuration: 2, width: 64, height: 64 } } as never
  const play = 14
  const chain = timeRemap(clip, play, FPS, 64)
  const graph = `[0:v]${chain}trim=end_frame=${play},format=gray[o]`
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-f', 'lavfi', '-i', `color=c=black:s=64x64:r=${FPS}:d=2,format=gray,geq=lum='10*N'`, '-filter_complex', graph, '-map', '[o]', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { maxBuffer: 1 << 24 }
  )
  assert.equal(r.status, 0, String(r.stderr))
  const frame = 64 * 64
  assert.equal(r.stdout.length, play * frame)
  const got = Array.from({ length: play }, (_, k) => Math.round(r.stdout[k * frame] / 10))
  const want = Array.from({ length: play }, (_, k) => Math.floor(remapTime(clip as never, k, play, FPS, 2) * FPS))
  assert.deepEqual(got, want)
  assert.deepEqual(got, [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3])
})
