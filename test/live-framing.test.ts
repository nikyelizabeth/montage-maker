import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyFramingRgba,
  cleanLiveFraming,
  DEFAULT_LIVE_FRAMING,
  FULL_WINDOW,
  initialFramingState,
  LiveFramingRunner,
  stepFraming,
  type FrameWindow,
  type LiveTracker,
  type SubjectBox
} from '../src/shared/live/framing'

const on = cleanLiveFraming({ enabled: true, zoom: 2, smoothing: 0.5, maxSpeed: 0.5 })
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

test('defaults off; settings clamp', () => {
  assert.equal(DEFAULT_LIVE_FRAMING.enabled, false)
  const s = cleanLiveFraming({ enabled: true, zoom: 99, maxSpeed: -1 })
  assert.equal(s.zoom, 3)
  assert.equal(s.maxSpeed, 0.01)
})

test('moving subject: window stays in bounds and speed-limited', () => {
  let st = initialFramingState()
  let prev = st.window
  const dt = 33
  for (let i = 0; i < 300; i++) {
    const cx = 0.5 + 0.45 * Math.sin(i / 20) // sweeps past the edges' reach
    const subj: SubjectBox = { cx, cy: 0.5 }
    st = stepFraming(st, subj, dt, on)
    const w = st.window
    assert.ok(w.x >= 0 && w.y >= 0 && w.x + w.w <= 1 + 1e-9 && w.y + w.h <= 1 + 1e-9, `bounds ${JSON.stringify(w)}`)
    const maxStep = on.maxSpeed * (dt / 1000) + 1e-9
    assert.ok(Math.abs(w.x - prev.x) <= maxStep, 'x speed limit')
    assert.ok(Math.abs(w.w - prev.w) <= maxStep, 'zoom speed limit')
    prev = w
  }
})

test('smoothness: a subject jump does not snap the window', () => {
  let st = initialFramingState({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 })
  st = stepFraming(st, { cx: 0.9, cy: 0.5 }, 33, on)
  assert.ok(st.window.x - 0.25 < 0.05, `moved ${st.window.x - 0.25}`)
})

test('converges toward the subject', () => {
  let st = initialFramingState()
  for (let i = 0; i < 400; i++) st = stepFraming(st, { cx: 0.8, cy: 0.5 }, 33, on)
  assert.ok(Math.abs(st.window.x + st.window.w / 2 - 0.75) < 0.05)
  assert.ok(Math.abs(st.window.w - 0.5) < 0.02)
})

test('subject loss holds the framing', () => {
  let st = initialFramingState()
  for (let i = 0; i < 100; i++) st = stepFraming(st, { cx: 0.7, cy: 0.5 }, 33, on)
  const held = st.window
  for (let i = 0; i < 60; i++) st = stepFraming(st, null, 33, on)
  assert.deepEqual(st.window, held)
  assert.ok(st.lostMs > 1900)
})

test('disable restores the intentional crop exactly', () => {
  const base: FrameWindow = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }
  let st = initialFramingState(base)
  for (let i = 0; i < 50; i++) st = stepFraming(st, { cx: 0.8, cy: 0.5 }, 33, on, base)
  assert.notDeepEqual(st.window, base)
  st = stepFraming(st, { cx: 0.8, cy: 0.5 }, 33, { ...on, enabled: false }, base)
  assert.deepEqual(st.window, base)
})

test('applyFramingRgba zooms into the window', () => {
  const w = 8
  const h = 8
  const f = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) { f[i * 4] = i % w < 4 ? 10 : 250; f[i * 4 + 3] = 255 }
  applyFramingRgba(f, w, h, { x: 0.5, y: 0, w: 0.5, h: 1 })
  assert.equal(f[0], 250)
  assert.equal(f[(w - 1) * 4], 250)
  const full = new Uint8ClampedArray(f)
  applyFramingRgba(f, w, h, FULL_WINDOW)
  assert.deepEqual([...f], [...full])
})

const px = new Uint8ClampedArray(4 * 4 * 4)

test('runner: disabled returns the user crop; missing tracker sets a notice', () => {
  const base: FrameWindow = { x: 0, y: 0.1, w: 1, h: 0.9 }
  const r = new LiveFramingRunner(cleanLiveFraming({ enabled: false }), null, base)
  assert.deepEqual(r.frame(px, 4, 4), base)
  const r2 = new LiveFramingRunner(on, null)
  assert.match(r2.notice!, /no local tracking model/)
  assert.deepEqual(r2.frame(px, 4, 4), FULL_WINDOW)
})

test('runner: tracker timeout skips optional work, frames keep flowing', () => {
  let t = 0
  const tr: LiveTracker = { track: () => new Promise(() => {}) }
  const r = new LiveFramingRunner(on, tr, FULL_WINDOW, 100, () => t)
  r.frame(px, 4, 4)
  t = 300
  const win = r.frame(px, 4, 4)
  assert.deepEqual(win, FULL_WINDOW)
  assert.match(r.notice!, /too slow/)
})

test('runner: follows a tracked subject and recovers after disable', async () => {
  let t = 0
  const tr: LiveTracker = { track: async () => ({ cx: 0.8, cy: 0.5 }) }
  const r = new LiveFramingRunner(on, tr, FULL_WINDOW, 250, () => t)
  for (let i = 0; i < 200; i++) {
    t += 33
    r.frame(px, 4, 4)
    await flush()
  }
  const w = r.frame(px, 4, 4)
  assert.ok(w.x > 0.3)
  r.setSettings(cleanLiveFraming({ enabled: false }))
  assert.deepEqual(r.frame(px, 4, 4), FULL_WINDOW)
})
