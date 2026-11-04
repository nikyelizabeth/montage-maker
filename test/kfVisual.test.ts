// K1c: visual keyframes of a clip (position, scale, rotation, opacity, crop) in the export: the expression builder,
// the cache key, and a real FFmpeg render sampled at several times against the sampler's expected rectangle.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { segmentKey, segmentPicture } from '../src/main/segmentGraph'
import { perspectiveOptions, visualAt, visualChain, visualCorners, visualKeyframes } from '../src/shared/montage/kfVisual'
import type { KeyframeMap } from '../src/shared/montage/keyframes'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const W = 128
const H = 72
const FPS = 25
const lin = { k: 'linear' as const }
const item: MediaItem = { id: 'v', path: 'C:/a.mp4', name: 'v', kind: 'video', naturalDuration: 5, width: W, height: H, durationOverride: null, filter: 'inherit', panels: [] }
const look = { cw: W, ch: H, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
const clipOf = (kf?: KeyframeMap) => ({ item, start: 0, duration: 1, hold: 0, filter: 'none' as const, ...(kf ? { kf } : {}) })
const s = { ...DEFAULT_RENDER_SETTINGS, fps: FPS }

const KF: KeyframeMap = {
  x: [{ t: 0, v: 0, e: lin }, { t: 1, v: 0.1, e: lin }],
  scale: [{ t: 0, v: 0.8, e: lin }, { t: 1, v: 0.5, e: lin }],
  rotation: [{ t: 0, v: 0, e: lin }, { t: 1, v: 30, e: lin }]
}

test('only the picture keys count; no keys, no filters', () => {
  assert.equal(visualKeyframes({ volume: [{ t: 0, v: 3, e: lin }], fx: [{ t: 0, v: 1, e: lin }] }), undefined)
  assert.deepEqual(Object.keys(visualKeyframes({ ...KF, volume: [{ t: 0, v: 3, e: lin }] })!), ['x', 'scale', 'rotation'])
  assert.equal(visualChain(undefined, W, H, FPS, '#000000'), '')
  const seg = { clip: clipOf(), look, play: 25, skip: 0, lead: 0 }
  assert.ok(!segmentPicture(seg, FPS, () => '').includes('perspective'))
  assert.ok(segmentPicture({ ...seg, clip: clipOf(KF) }, FPS, () => '').includes('perspective'))
})

test('expressions: keyed properties are expressions, unkeyed ones numbers, every corner is built', () => {
  const o = perspectiveOptions(visualKeyframes(KF)!, W, H, FPS)
  for (const c of ['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'x3', 'y3']) assert.ok(o.includes(`${c}='`), c)
  assert.ok(o.includes('((in-1)/25)') && o.includes('lt('))
  const still = perspectiveOptions({ x: [{ t: 0, v: 0.25, e: lin }] }, W, H, FPS)
  assert.ok(!still.includes('lt(') && still.includes('0.25'))
})

test('cache key includes the picture keys, not the sound ones', () => {
  const args = [90, 90, s, look, '1|2', ''] as const
  const plain = segmentKey(clipOf(), ...args)
  const moved = segmentKey(clipOf(KF), ...args)
  const moved2 = segmentKey(clipOf({ ...KF, x: [{ t: 0, v: 0, e: lin }, { t: 1, v: 0.2, e: lin }] }), ...args)
  assert.equal(new Set([plain, moved, moved2]).size, 3)
  assert.equal(segmentKey(clipOf({ volume: [{ t: 0, v: 3, e: lin }] }), ...args), plain)
})

// ---- real FFmpeg ----

const run = (args: string[]): { ok: boolean; out: Buffer; err: string } => {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-hide_banner', ...args], { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0), err: String(r.stderr ?? '') }
}

/** Gray frames of a white W x H source through the clip's real segment picture. */
function render(kf: KeyframeMap, frames = 25): Buffer[] {
  const picture = segmentPicture({ clip: clipOf(kf), look, play: frames, skip: 0, lead: 0 }, FPS, () => '')
  const r = run([
    '-f', 'lavfi', '-i', `color=c=white:s=${W}x${H}:r=${FPS}:d=3`, '-filter_complex', `${picture},format=gray[v]`, '-map', '[v]', '-frames:v', String(frames), '-f', 'rawvideo', '-'
  ])
  assert.ok(r.ok, r.err)
  assert.equal(r.out.length, W * H * frames)
  return Array.from({ length: frames }, (_, i) => r.out.subarray(i * W * H, (i + 1) * W * H))
}
const bbox = (f: Buffer): { x0: number; y0: number; x1: number; y1: number } => {
  let x0 = W, y0 = H, x1 = -1, y1 = -1
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f[y * W + x] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 }
}

test('real render: a clip that moves, scales and rotates lands on the sampler rectangle at several times', (t) => {
  const frames = render(KF)
  for (const n of [0, 6, 12, 18, 24]) {
    const st = visualAt(KF, n / FPS)
    const cs = visualCorners(st, W, H)
    const exp = { x0: Math.min(...cs.map((c) => c[0])), x1: Math.max(...cs.map((c) => c[0])), y0: Math.min(...cs.map((c) => c[1])), y1: Math.max(...cs.map((c) => c[1])) }
    const got = bbox(frames[n])
    t.diagnostic(`frame ${n}: expected ${JSON.stringify(exp)} got ${JSON.stringify(got)}`)
    for (const k of ['x0', 'x1', 'y0', 'y1'] as const) assert.ok(Math.abs(got[k] - exp[k]) <= 3, `frame ${n} ${k}: expected ${exp[k].toFixed(1)}, got ${got[k]}`)
  }
  // It really moves: the rectangle is not the same at the start and the end.
  assert.notDeepEqual(bbox(frames[0]), bbox(frames[24]))
})

test('real render: frame n is sampled at n / fps exactly (perspective counts `in` from 1)', () => {
  const kf: KeyframeMap = { x: [{ t: 0, v: 0, e: lin }, { t: 1, v: 0.5, e: lin }] }
  const frames = render(kf)
  for (const n of [0, 5, 10, 20]) {
    const want = visualAt(kf, n / FPS).x * W
    const got = bbox(frames[n]).x0
    assert.ok(Math.abs(got - want) <= 1, `frame ${n}: expected x0 ${want.toFixed(1)}, got ${got}`)
  }
})

test('real render: opacity fades the picture against the cell colour', () => {
  const frames = render({ opacity: [{ t: 0, v: 1, e: lin }, { t: 1, v: 0, e: lin }] })
  const mean = (f: Buffer): number => f.reduce((a, b) => a + b, 0) / f.length
  for (const n of [0, 12, 24]) {
    const want = 255 * (1 - n / FPS)
    assert.ok(Math.abs(mean(frames[n]) - want) <= 14, `frame ${n}: expected ~${want.toFixed(0)}, got ${mean(frames[n]).toFixed(0)}`)
  }
})

test('real render: crop keys zoom into the picture', () => {
  const kf: KeyframeMap = { cropW: [{ t: 0, v: 1, e: lin }, { t: 1, v: 0.5, e: lin }], cropH: [{ t: 0, v: 1, e: lin }, { t: 1, v: 0.5, e: lin }] }
  // Zooming into a white picture fills the cell the whole time; a crop box that leaves the picture shows the cell colour.
  const frames = render(kf)
  assert.deepEqual(bbox(frames[24]), { x0: 0, y0: 0, x1: W, y1: H })
  const out = render({ cropX: [{ t: 0, v: 0.5, e: lin }] }, 3)
  const b = bbox(out[1])
  assert.ok(b.x0 === 0 && Math.abs(b.x1 - W / 2) <= 3 && b.y1 === H, JSON.stringify(b))
})
