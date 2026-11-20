// CE-slowmo-conform: rate math, VFR refusal, preview==export remapping for known rates.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CONFORM_SOURCE_RATES,
  conformChange,
  conformRefusal,
  conformSpeed,
  isConformed,
  realtimeChange
} from '../src/shared/montage/conform'
import { setClipSpeed, speedRefusal } from '../src/shared/montage/edit'
import { clipSpeed, remapTime, SPEED_MIN } from '../src/shared/montage/speed'
import { timeRemap } from '../src/main/segmentGraph'
import type { ClipInstance } from '../src/shared/montage/model'
import type { Clip } from '../src/shared/timeline'
import type { MediaItem } from '../src/shared/types'

const video = (id = 'v'): MediaItem =>
  ({
    id,
    path: `C:\\tmp\\${id}.mp4`,
    name: `${id}.mp4`,
    kind: 'video',
    naturalDuration: 10,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: []
  }) as MediaItem

function clipOf(partial: Partial<ClipInstance> = {}): ClipInstance {
  return {
    id: 'c1',
    sourceId: 'v',
    start: 0,
    duration: 2,
    hold: 0,
    filter: 'none',
    ...partial
  }
}

test('conformSpeed covers the known source rates into common project rates', () => {
  assert.deepEqual(CONFORM_SOURCE_RATES, [23.976, 24, 25, 29.97, 30, 59.94, 60, 120, 240])
  const cases: [number, number, number][] = [
    [24, 120, 0.2],
    [24, 240, 0.1],
    [30, 60, 0.5],
    [23.976, 59.94, 0.4],
    [25, 50, 0.5],
    [29.97, 59.94, 0.5],
    [24, 60, 0.4],
    [30, 120, 0.25],
    [24, 30, 0.8]
  ]
  for (const [proj, src, expect] of cases) {
    assert.equal(conformSpeed(proj, src), expect, `${proj}/${src}`)
  }
  // Every listed source rate into 24 fps is a legal slow-mo when source > 24.
  for (const src of CONFORM_SOURCE_RATES) {
    if (src <= 24) continue
    const s = conformSpeed(24, src)
    assert.ok(s < 1 && s >= 0.05, `24/${src} → ${s}`)
    assert.equal(conformRefusal(24, { fps: src, kind: 'video' }), null)
  }
})

test('conformRefusal: VFR, unknown, not-faster, non-video', () => {
  assert.match(conformRefusal(24, { fps: 120, vfr: true, kind: 'video' }) ?? '', /Variable frame rate/)
  assert.match(conformRefusal(24, { fps: null, kind: 'video' }) ?? '', /unknown/)
  assert.match(conformRefusal(24, { fps: 24, kind: 'video' }) ?? '', /not faster/)
  assert.match(conformRefusal(60, { fps: 30, kind: 'video' }) ?? '', /not faster/)
  assert.match(conformRefusal(24, { fps: 120, kind: 'image' }) ?? '', /videos/)
  assert.equal(conformRefusal(24, { fps: 120, kind: 'video' }), null)
})

test('conformChange / realtimeChange and setClipSpeed keep 0.1 with conform flag', () => {
  const ch = conformChange(24, 240)
  assert.deepEqual(ch, { speed: 0.1, conform: true })
  assert.deepEqual(realtimeChange(), { speed: 1, conform: false })

  const c = clipOf()
  assert.equal(speedRefusal(c, ch, video()), null)
  assert.match(speedRefusal(c, { speed: 0.1 }, video()) ?? '', /0\.25/)
  setClipSpeed(c, ch, true, 24)
  assert.equal(c.speed, 0.1)
  assert.equal(c.conform, true)
  assert.equal(clipSpeed(c), 0.1)
  assert.ok(isConformed(c))
  // Without the flag, the same number is refused / clamped by manual path.
  assert.ok(0.1 < SPEED_MIN)

  setClipSpeed(c, realtimeChange(), true, 24)
  assert.equal(c.speed, undefined)
  assert.equal(c.conform, undefined)
  assert.equal(clipSpeed(c), 1)
})

test('preview remapTime agrees with export timeRemap speed for conformed clips', () => {
  const fps = 24
  const play = 48 // 2 s
  const remap = { speed: 0.2, conform: true as const, in: 0 }
  // Preview source time at output frame k.
  const t0 = remapTime(remap, 0, play, fps, 10)
  const t12 = remapTime(remap, 12, play, fps, 10)
  assert.ok(Math.abs(t12 - t0 - (12 * 0.2) / fps) < 1e-6)

  const exportClip = {
    item: video(),
    start: 0,
    duration: 2,
    hold: 0,
    filter: 'none' as const,
    speed: 0.2,
    conform: true
  } satisfies Clip
  const graph = timeRemap(exportClip, play, fps, 960)
  assert.match(graph, /setpts=\(PTS-STARTPTS\)\/0\.2,/)
  assert.equal(clipSpeed(exportClip), 0.2)
})
