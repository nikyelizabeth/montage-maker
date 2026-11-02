import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TextScript } from '../src/shared/montage/model'
import { cueAt, defaultTextBox, reorderText, SAFE_AREAS, scriptCues, textAlpha, TEXT_PLACEMENTS } from '../src/shared/montage/text'
import { newTextFadeIn, newTextFadeOut, newTextTiming } from '../src/shared/montage/textPlace'
import { fromFrame, nudgeBy, nudgeKey, SNAP_PX, snapBox, snapLines, toFrame } from '../src/shared/montage/textSnap'
import type { Arrangement } from '../src/shared/montage/model'

const FRAME = { x: 0, y: 0, w: 1, h: 1 }
const P2 = { x: 0.5, y: 0, w: 0.5, h: 0.5 }
const near = (a: number, b: number, msg?: string): void => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ''} ${a} vs ${b}`)

// A 960×540 picture on screen: 6 px is 1/160 of the width, 1/90 of the height.
const tol = { x: SNAP_PX / 960, y: SNAP_PX / 540 }

test('snap lines: target edges and centres, safe areas for frame texts only, other texts', () => {
  const f = snapLines(FRAME, true)
  for (const v of [0, 0.5, 1, SAFE_AREAS.title, 1 - SAFE_AREAS.title, SAFE_AREAS.action, 1 - SAFE_AREAS.action]) assert.ok(f.x.includes(v) && f.y.includes(v), `${v}`)
  const p = snapLines(P2, false, [{ x: 0.1, y: 0.2, w: 0.2, h: 0.1 }])
  for (const v of [0.5, 0.75, 1, 0.1, 0.2, 0.3]) assert.ok(p.x.some((x) => Math.abs(x - v) < 1e-12), `x ${v}`)
  for (const v of [0, 0.25, 0.5, 0.2, 0.25, 0.3]) assert.ok(p.y.some((y) => Math.abs(y - v) < 1e-12), `y ${v}`)
  assert.ok(!p.x.includes(SAFE_AREAS.title), 'panel texts ignore the frame safe areas')
})

test('moving: the nearest edge or centre within the threshold snaps; further away nothing does', () => {
  const lines = snapLines(FRAME, true)
  // Centre 0.003 off the middle (under 1/160): snaps to 0.5 both ways.
  const r = snapBox({ x: 0.253, y: 0.398, w: 0.5, h: 0.2 }, 'move', lines, tol)
  near(r.box.x, 0.25)
  near(r.box.y, 0.4)
  assert.deepEqual(r.guides, [
    { axis: 'x', at: 0.5 },
    { axis: 'y', at: 0.5 }
  ])
  // Left edge near the title-safe margin.
  const s = snapBox({ x: 0.052, y: 0.3, w: 0.2, h: 0.13 }, 'move', lines, tol)
  near(s.box.x, SAFE_AREAS.title)
  // 10 px away on a 960 px picture: no snap.
  const n = snapBox({ x: 0.25 + 10 / 960, y: 0.3, w: 0.5, h: 0.13 }, 'move', lines, tol)
  near(n.box.x, 0.25 + 10 / 960)
  assert.equal(n.guides.filter((g) => g.axis === 'x').length, 0)
  // The size never changes on a move.
  near(r.box.w, 0.5)
  near(r.box.h, 0.2)
})

test('the threshold is in screen pixels: a smaller preview snaps from further (in frame terms)', () => {
  const lines = snapLines(FRAME, true)
  const box = { x: 0.25 + 0.01, y: 0.3, w: 0.5, h: 0.13 }
  assert.equal(snapBox(box, 'move', lines, tol).guides.length, 0, '0.01 is 9.6 px at 960')
  const small = { x: SNAP_PX / 480, y: SNAP_PX / 270 }
  near(snapBox(box, 'move', lines, small).box.x, 0.25, '0.01 is 4.8 px at 480')
})

test('snaps to another text and to a panel', () => {
  const other = { x: 0.6, y: 0.1, w: 0.2, h: 0.1 }
  const lines = snapLines(FRAME, true, [other])
  const r = snapBox({ x: 0.302, y: 0.5, w: 0.3, h: 0.1 }, 'move', lines, tol)
  near(r.box.x + r.box.w, 0.6, 'right edge onto the other text\'s left edge')
  // A panel text (frame terms) snaps to the panel's centre; back in panel terms it's centred.
  const pl = snapLines(P2, false)
  const b = toFrame({ x: 0.252, y: 0.1, w: 0.5, h: 0.2 }, P2)
  const local = fromFrame(snapBox(b, 'move', pl, tol).box, P2)
  near(local.x, 0.25)
})

test('resizing snaps only the right and bottom edges and keeps the minimum', () => {
  const lines = snapLines(FRAME, true)
  const r = snapBox({ x: 0.2, y: 0.2, w: 0.297, h: 0.301 }, 'size', lines, tol)
  near(r.box.x, 0.2)
  near(r.box.w, 0.3, 'right edge onto the centre')
  near(r.box.h, 0.3, 'bottom edge onto the centre')
  // Never under the minimum.
  const m = snapBox({ x: 0.497, y: 0.2, w: 0.004, h: 0.1 }, 'size', { x: [0.5], y: [] }, tol, 0.01)
  near(m.box.w, 0.004)
  assert.equal(m.guides.length, 0)
})

test('frame/target conversion round-trips', () => {
  const b = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 }
  const f = toFrame(b, P2)
  near(f.x, 0.55)
  near(f.w, 0.15)
  const back = fromFrame(f, P2)
  for (const k of ['x', 'y', 'w', 'h'] as const) near(back[k], b[k], k)
})

test('nudging: 1 output pixel (Shift 10) in target terms', () => {
  assert.deepEqual(nudgeKey('ArrowLeft', false), { dx: -1, dy: 0 })
  assert.deepEqual(nudgeKey('ArrowDown', true), { dx: 0, dy: 10 })
  assert.equal(nudgeKey('a', false), null)
  const f = nudgeBy(1, 10, FRAME, 1920, 1080)
  near(f.x, 1 / 1920)
  near(f.y, 10 / 1080)
  // In a half-size panel a pixel is twice the fraction.
  const p = nudgeBy(-1, 1, P2, 1920, 1080)
  near(p.x, -1 / 960)
  near(p.y, 1 / 540)
  assert.deepEqual(nudgeBy(1, 1, { x: 0, y: 0, w: 0, h: 0 }, 1920, 1080), { x: 0, y: 0 })
})

const tx = (id: string): TextScript => ({ id, name: id, kind: 'title', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b1', text: id }], perBlock: 1, gap: 0, style: {} as never })

test('layer order: forward, backward, front, back; unchanged list when it can\'t move', () => {
  const ts = ['A', 'B', 'C', 'D'].map(tx)
  const ids = (l: TextScript[]): string => l.map((t) => t.id).join('')
  assert.equal(ids(reorderText(ts, 'B', 'up')), 'ACBD')
  assert.equal(ids(reorderText(ts, 'B', 'down')), 'BACD')
  assert.equal(ids(reorderText(ts, 'B', 'front')), 'ACDB')
  assert.equal(ids(reorderText(ts, 'C', 'back')), 'CABD')
  for (const [id, to] of [['D', 'up'], ['D', 'front'], ['A', 'down'], ['A', 'back'], ['X', 'up']] as const) assert.equal(reorderText(ts, id, to), ts, `${id} ${to}`)
  assert.equal(ids(ts), 'ABCD', 'the input is not changed')
})

test('default box for Reset position follows the kind of text', () => {
  const box = (id: string): unknown => TEXT_PLACEMENTS.find((p) => p.id === id)!.box
  assert.deepEqual(defaultTextBox(tx('A')), box('centre'))
  assert.deepEqual(defaultTextBox({ kind: 'script', blocks: [{ id: 'b1', text: 'x' }] }), box('lower'))
  assert.deepEqual(defaultTextBox({ kind: 'script', blocks: [{ id: 'b1', text: 'x', at: 2 }] }), box('subtitle'))
  const b = defaultTextBox(tx('A'))
  b.x = 9
  assert.notEqual(TEXT_PLACEMENTS[0].box.x, 9, 'a copy, not the shared placement')
})

test('a text made in the last 0.5 s of its stretch has no fade-out, so the playhead frame shows it', () => {
  const fps = 30
  const len = 20
  const a = { scenes: [], duration: len } as unknown as Arrangement
  for (const F of [len * fps - 1, len * fps - 10, len * fps - 15, len * fps - 16, 10 * fps]) {
    const { start, span, into } = newTextTiming(F, fps, 0, len, 4, 0.5)
    const fadeOut = newTextFadeOut(into, span, 0.5)
    const t = { ...tx('A'), start, span, perBlock: span, fadeIn: newTextFadeIn(into, 0.5), fadeOut }
    const c = cueAt(scriptCues(t, a, fps), F)
    assert.ok(c, `shows at ${F}`)
    assert.equal(textAlpha(t, F - c.f0, c.f1 - c.f0, fps), 1, `opacity 1 at frame ${F} (fadeOut ${fadeOut})`)
    if (F === 10 * fps) assert.equal(fadeOut, 0.5, 'mid-montage keeps its fade-out')
    if (F === len * fps - 1) assert.equal(fadeOut, 0)
  }
  assert.equal(newTextFadeOut(3.5, 4, 0.5), 0.5)
  assert.equal(newTextFadeOut(3.6, 4, 0.5), 0)
})
