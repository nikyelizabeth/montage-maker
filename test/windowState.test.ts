import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EDITOR_DEFAULT,
  EDITOR_MIN,
  normalBoundsOf,
  parseStartup,
  parseWindowState,
  serializeWindowState,
  startupPlan,
  type DisplayInfo,
  type WindowState
} from '../src/shared/windowState'

const disp = (id: number, x: number, w: number, h: number, scale = 1, primary = false): DisplayInfo => ({
  id,
  workArea: { x, y: 0, width: w, height: h - 40 },
  size: { w, h },
  scale,
  primary
})
const D1 = disp(1, 0, 1920, 1080, 1, true)
const D2 = disp(2, 1920, 2560, 1440, 1.25)
const none: WindowState = { version: 1, firstRunDone: false }
const saved = (over: Partial<NonNullable<WindowState['main']>> = {}): WindowState => ({
  version: 1,
  firstRunDone: true,
  main: {
    bounds: { x: 100, y: 100, width: 1300, height: 800 },
    normalBounds: { x: 100, y: 100, width: 1300, height: 800 },
    maximized: false,
    fullscreen: false,
    displayId: 1,
    display: { w: 1920, h: 1080, scale: 1 },
    ...over
  }
})

test('first run on a new profile opens maximized, never fullscreen; an upgrading install opens as before', () => {
  const first = startupPlan(none, 'last', [D1], true)
  assert.equal(first.fullscreen, false)
  assert.equal(first.maximize, true)
  const up = startupPlan(none, 'last', [D1], false)
  assert.equal(up.fullscreen, false)
  assert.equal(up.maximize, false)
  assert.equal(up.bounds.width, EDITOR_DEFAULT.width)
  assert.equal(up.bounds.height, EDITOR_DEFAULT.height)
  // once recorded it is not first-run any more
  assert.equal(startupPlan(saved(), 'last', [D1], true).fullscreen, false)
})

test('last: fullscreen is restored only with "Restore fullscreen on start"; otherwise it opens maximized', () => {
  assert.deepEqual(startupPlan(saved({ fullscreen: true }), 'last', [D1], false, true), { bounds: saved().main!.normalBounds, maximize: false, fullscreen: true })
  assert.deepEqual(startupPlan(saved({ fullscreen: true }), 'last', [D1], false), { bounds: saved().main!.normalBounds, maximize: true, fullscreen: false })
})

test('taskbar on any edge: windowed and maximized plans stay inside the work area', () => {
  const edges: Array<[string, { x: number; y: number; width: number; height: number }]> = [
    ['bottom 40', { x: 0, y: 0, width: 1920, height: 1040 }],
    ['top 120', { x: 0, y: 120, width: 1920, height: 960 }],
    ['left 80', { x: 80, y: 0, width: 1840, height: 1080 }],
    ['right 60', { x: 0, y: 0, width: 1860, height: 1080 }]
  ]
  for (const [name, wa] of edges) {
    const d: DisplayInfo = { id: 1, workArea: wa, size: { w: 1920, h: 1080 }, scale: 1, primary: true }
    // a saved window that covered the whole screen (including the taskbar strip) is pulled into the work area
    const s = saved({ normalBounds: { x: 0, y: 0, width: 1920, height: 1080 } })
    const b = startupPlan(s, 'windowed', [d], false).bounds
    assert.ok(b.x >= wa.x && b.y >= wa.y && b.x + b.width <= wa.x + wa.width && b.y + b.height <= wa.y + wa.height, name)
  }
})

test('two monitors with different taskbars and a removed monitor: the plan uses the remaining work area', () => {
  const a: DisplayInfo = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, size: { w: 1920, h: 1080 }, scale: 1, primary: true }
  const b: DisplayInfo = { id: 2, workArea: { x: 1920, y: 0, width: 2440, height: 1440 }, size: { w: 2560, h: 1440 }, scale: 1.25 }
  const s = saved({ displayId: 2, display: { w: 2560, h: 1440, scale: 1.25 }, normalBounds: { x: 2000, y: 300, width: 1500, height: 900 } })
  assert.deepEqual(startupPlan(s, 'windowed', [a, b], false).bounds, { x: 2000, y: 300, width: 1500, height: 900 })
  const gone = startupPlan(s, 'windowed', [a], false).bounds
  assert.ok(gone.x + gone.width <= 1920 && gone.y + gone.height <= 1040)
})

test('last: maximized and windowed are restored separately', () => {
  const m = startupPlan(saved({ maximized: true }), 'last', [D1], false)
  assert.equal(m.maximize, true)
  assert.equal(m.fullscreen, false)
  assert.deepEqual(startupPlan(saved(), 'last', [D1], false), { bounds: saved().main!.normalBounds, maximize: false, fullscreen: false })
})

test('Always options override last (and first run)', () => {
  for (const s of [saved(), saved({ maximized: true }), saved({ fullscreen: true })]) {
    assert.equal(startupPlan(s, 'fullscreen', [D1], false).fullscreen, true)
    const mx = startupPlan(s, 'maximized', [D1], false)
    assert.equal(mx.maximize, true)
    assert.equal(mx.fullscreen, false)
    const w = startupPlan(s, 'windowed', [D1], false)
    assert.equal(w.maximize, false)
    assert.equal(w.fullscreen, false)
    assert.deepEqual(w.bounds, s.main!.normalBounds)
  }
  assert.equal(startupPlan(none, 'windowed', [D1], true).fullscreen, false)
})

test('windowed without saved bounds is the default size, centred on the primary work area', () => {
  const p = startupPlan(none, 'windowed', [D2, D1], false)
  assert.equal(p.bounds.x, Math.round((1920 - EDITOR_DEFAULT.width) / 2))
  assert.equal(p.bounds.y, Math.round((1040 - EDITOR_DEFAULT.height) / 2))
})

test('missing display: bounds move to the primary display; changed id is found by size+scale', () => {
  const onSecond = saved({ bounds: { x: 2200, y: 100, width: 1300, height: 800 }, normalBounds: { x: 2200, y: 100, width: 1300, height: 800 }, displayId: 2, display: { w: 2560, h: 1440, scale: 1.25 } })
  const gone = startupPlan(onSecond, 'last', [D1], false)
  assert.ok(gone.bounds.x + gone.bounds.width <= 1920)
  const renumbered = startupPlan(onSecond, 'last', [D1, { ...D2, id: 9 }], false)
  assert.deepEqual(renumbered.bounds, onSecond.main!.normalBounds)
})

test('never off-screen and never below the minimum unless the display is smaller', () => {
  const far = saved({ normalBounds: { x: 9000, y: 9000, width: 1300, height: 800 } })
  const p = startupPlan(far, 'last', [D1], false).bounds
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.width <= 1920 && p.y + p.height <= 1040)
  const tiny = saved({ normalBounds: { x: 0, y: 0, width: 400, height: 300 } })
  const t = startupPlan(tiny, 'last', [D1], false).bounds
  assert.ok(t.width >= EDITOR_MIN.width && t.height >= EDITOR_MIN.height)
  // saved size bigger than the new display: shrinks to the work area
  const big = saved({ normalBounds: { x: 0, y: 0, width: 3000, height: 2000 } })
  const b = startupPlan(big, 'last', [D1], false).bounds
  assert.deepEqual([b.width, b.height], [1920, 1040])
  // a display smaller than the minimum: maximize
  const small = disp(5, 0, 1024, 768, 1, true)
  const s = startupPlan(saved({ displayId: 5, display: null }), 'windowed', [small], false)
  assert.equal(s.maximize, true)
  assert.ok(s.bounds.width <= 1024 && s.bounds.height <= 728)
})

test('normal bounds are tracked only while neither maximized nor fullscreen', () => {
  const a = { x: 10, y: 10, width: 1200, height: 800 }
  const full = { x: 0, y: 0, width: 1920, height: 1080 }
  assert.deepEqual(normalBoundsOf(undefined, a, false, false, false), a)
  assert.deepEqual(normalBoundsOf(a, full, true, false, false), a)
  assert.deepEqual(normalBoundsOf(a, full, false, true, false), a)
  assert.deepEqual(normalBoundsOf(a, { x: -32000, y: -32000, width: 160, height: 28 }, false, false, true), a)
  assert.deepEqual(normalBoundsOf(undefined, full, true, false, false, a), a)
})

test('serialize leaves preset names out unless an old plaintext list is being carried', () => {
  const p = { id: 'p1', name: 'Secret layout', mode: 'editing', layout: {}, windows: [] }
  const s = { ...saved(), presets: [p] } as unknown as ReturnType<typeof saved>
  assert.ok(!serializeWindowState(s).includes('Secret layout'))
  assert.ok(serializeWindowState(s, true).includes('Secret layout'))
})

test('parse is defensive and round-trips', () => {
  assert.deepEqual(parseWindowState('not json'), { version: 1, firstRunDone: false })
  assert.deepEqual(parseWindowState('{"main":{"bounds":{"x":"a"}}}'), { version: 1, firstRunDone: false })
  assert.equal(parseWindowState(JSON.stringify({ main: { bounds: { x: 0, y: 0, width: 5, height: 5 } } })).main, undefined)
  const s = saved()
  assert.deepEqual(parseWindowState(serializeWindowState(s)), s)
  assert.equal(parseWindowState('{"firstRunDone":1}').firstRunDone, false)
  assert.equal(parseStartup('maximized'), 'maximized')
  assert.equal(parseStartup('x'), 'last')
})
