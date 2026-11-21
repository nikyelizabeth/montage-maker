import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyBackgroundRgba,
  cleanLiveBackground,
  DEFAULT_LIVE_BACKGROUND,
  LiveBackgroundRunner,
  type LiveMask,
  type LiveSegmenter
} from '../src/shared/live/background'

const W = 16
const H = 16
/** Left half red subject, right half white-and-black checker background. */
function frame(): Uint8ClampedArray {
  const f = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4
      const v = x < W / 2 ? [200, 0, 0] : (x + y) % 2 ? [255, 255, 255] : [0, 0, 0]
      f[o] = v[0]!
      f[o + 1] = v[1]!
      f[o + 2] = v[2]!
      f[o + 3] = 255
    }
  return f
}
const mask = (): LiveMask => {
  const m = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) m[y * W + x] = 255
  return m
}
const on = (over: Record<string, unknown> = {}) => cleanLiveBackground({ enabled: true, edgeFeather: 0, ...over })
const flush = () => new Promise((r) => setTimeout(r, 0))

test('defaults are off and settings are clamped', () => {
  assert.equal(DEFAULT_LIVE_BACKGROUND.enabled, false)
  const s = cleanLiveBackground({ enabled: true, mode: 'bogus', strength: 9, quality: 'x' })
  assert.equal(s.mode, 'blur')
  assert.equal(s.strength, 1)
  assert.equal(s.quality, 'balanced')
  assert.equal(cleanLiveBackground(null).enabled, false)
})

test('blur keeps the subject and smooths the background', () => {
  const f = frame()
  const before = Uint8ClampedArray.from(f)
  applyBackgroundRgba(f, W, H, mask(), on({ strength: 1 }))
  // subject pixel (x=2) unchanged
  assert.deepEqual([...f.slice((5 * W + 2) * 4, (5 * W + 2) * 4 + 4)], [...before.slice((5 * W + 2) * 4, (5 * W + 2) * 4 + 4)])
  // background checker now mid-grey instead of 0/255
  const px = f[(8 * W + 13) * 4]!
  assert.ok(px > 60 && px < 200, `blurred background value ${px}`)
})

test('remove clears alpha outside the subject only', () => {
  const f = frame()
  applyBackgroundRgba(f, W, H, mask(), on({ mode: 'remove' }))
  assert.equal(f[(3 * W + 2) * 4 + 3], 255)
  assert.equal(f[(3 * W + 12) * 4 + 3], 0)
})

test('quality modes order blur strength (high flattens at least as much as low)', () => {
  const spread = (q: string) => {
    const f = frame()
    applyBackgroundRgba(f, W, H, mask(), on({ strength: 1, quality: q }))
    let lo = 255
    let hi = 0
    for (let y = 0; y < H; y++) for (let x = 10; x < W; x++) { const v = f[(y * W + x) * 4]!; lo = Math.min(lo, v); hi = Math.max(hi, v) }
    return hi - lo
  }
  assert.ok(spread('high') <= spread('low'))
})

test('runner applies the mask from the next frame and never blocks the first', async () => {
  const seg: LiveSegmenter = { segment: async () => mask() }
  const r = new LiveBackgroundRunner(on({ strength: 1 }), { segmenter: seg })
  const f1 = frame()
  const orig = Uint8ClampedArray.from(f1)
  r.process(f1, W, H)
  assert.deepEqual([...f1], [...orig], 'first frame untouched (no mask yet)')
  await flush()
  const f2 = frame()
  const st = r.process(f2, W, H)
  assert.notDeepEqual([...f2], [...orig])
  assert.equal(st.active, true)
  assert.equal(st.notice, null)
})

test('missing model: off with a notice, frames pass through', () => {
  const r = new LiveBackgroundRunner(on(), { segmenter: null })
  const f = frame()
  const orig = Uint8ClampedArray.from(f)
  const st = r.process(f, W, H)
  assert.deepEqual([...f], [...orig])
  assert.equal(st.active, false)
  assert.match(st.notice!, /no local model/)
})

test('failing and empty-mask models switch off with a notice', async () => {
  for (const seg of [
    { segment: async () => { throw new Error('boom') } },
    { segment: async () => null }
  ] as LiveSegmenter[]) {
    const r = new LiveBackgroundRunner(on(), { segmenter: seg })
    r.process(frame(), W, H)
    await flush()
    const f = frame()
    const orig = Uint8ClampedArray.from(f)
    const st = r.process(f, W, H)
    assert.deepEqual([...f], [...orig])
    assert.equal(st.active, false)
    assert.ok(st.notice)
  }
})

test('stalled inference times out to off without touching frames', () => {
  let t = 0
  const seg: LiveSegmenter = { segment: () => new Promise(() => {}) }
  const r = new LiveBackgroundRunner(on(), { segmenter: seg, timeoutMs: 100, now: () => t })
  r.process(frame(), W, H)
  t = 50
  assert.equal(r.process(frame(), W, H).active, true)
  t = 200
  const f = frame()
  const orig = Uint8ClampedArray.from(f)
  const st = r.process(f, W, H)
  assert.equal(st.active, false)
  assert.match(st.notice!, /too slow/)
  assert.deepEqual([...f], [...orig])
})

test('preview and program with the same runner state give identical pixels', async () => {
  const seg: LiveSegmenter = { segment: async () => mask() }
  const r = new LiveBackgroundRunner(on({ strength: 0.7 }), { segmenter: seg })
  r.process(frame(), W, H)
  await flush()
  const a = frame()
  const b = frame()
  r.process(a, W, H)
  r.process(b, W, H)
  assert.deepEqual([...a], [...b])
})

test('disabling resets state and clears the notice', () => {
  const r = new LiveBackgroundRunner(on(), { segmenter: null })
  assert.ok(r.status().notice)
  r.setSettings(cleanLiveBackground({ enabled: false }))
  assert.equal(r.status().notice, null)
})
