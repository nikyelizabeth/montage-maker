// PERF-4k-export-speed: same-size panels skip scale/pad/crop in framedGraph (output unchanged, cheaper at 4K).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { framedGraph, type Look } from '../src/main/graphs'
import type { Clip } from '../src/shared/timeline'
import type { MediaItem } from '../src/shared/types'

const item = (w: number, h: number): MediaItem => ({
  id: 'm1',
  path: 'C:/lib/clip.mp4',
  name: 'clip',
  kind: 'video',
  naturalDuration: 10,
  width: w,
  height: h,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

const look = (cw: number, ch: number, fit: Look['fit'] = 'contain'): Look => ({
  cw,
  ch,
  fit,
  focusX: 0.5,
  focusY: 0.5,
  letterbox: 'color',
  background: '#000000'
})

const clipOf = (w: number, h: number, crop?: Clip['crop']): Clip => ({
  item: item(w, h),
  start: 0,
  duration: 3,
  hold: 0,
  filter: 'none',
  ...(crop ? { crop } : {})
})

test('framedGraph: 4K source into 4K panel skips scale (contain and cover)', () => {
  const clip = clipOf(3840, 2160)
  const l = look(3840, 2160, 'contain')
  assert.equal(framedGraph(clip, l, () => '', false), '[0:v]format=yuv420p')
  assert.equal(framedGraph(clip, { ...l, fit: 'cover' }, () => '', false), '[0:v]format=yuv420p')
})

test('framedGraph: mismatched size still scales', () => {
  const clip = clipOf(1920, 1080)
  const l = look(3840, 2160, 'contain')
  assert.match(framedGraph(clip, l, () => '', false), /scale=3840:2160/)
  assert.match(framedGraph(clip, { ...l, fit: 'cover' }, () => '', false), /scale=3840:2160:force_original_aspect_ratio=increase/)
})

test('framedGraph: crop that changes size still scales', () => {
  const clip = clipOf(3840, 2160, { x: 0, y: 0, w: 0.5, h: 0.5 })
  const l = look(3840, 2160, 'contain')
  assert.match(framedGraph(clip, l, () => '', false), /scale=3840:2160/)
})

test('framedGraph: same-size still applies look filters', () => {
  const clip = clipOf(1920, 1080)
  const l = look(1920, 1080, 'contain')
  assert.equal(framedGraph(clip, l, (w, h) => `,eq=brightness=0.1:${w}x${h}`, false), '[0:v]format=yuv420p,eq=brightness=0.1:1920x1080')
})
