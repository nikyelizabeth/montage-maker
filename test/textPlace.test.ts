import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Recipe, TextScript } from '../src/shared/montage/model'
import { cueAt, DEFAULT_STYLE, insertCard, scriptCues, textAlpha } from '../src/shared/montage/text'
import { boxAtPoint, boxFromDrag, CLICK_BOX, MIN_BOX, newTextFadeIn, newTextTiming, sizeForTarget, type Frac } from '../src/shared/montage/textPlace'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FRAME = { x: 0, y: 0, w: 1, h: 1 }
// Panel 2 of a 2×2 grid (top right).
const P2 = { x: 0.5, y: 0, w: 0.5, h: 0.5 }

const close = (a: Frac, b: Frac): void => {
  for (const k of ['x', 'y', 'w', 'h'] as const) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${a[k]} vs ${b[k]}`)
}

test('a click centres the default box on the point', () => {
  close(boxAtPoint(0.5, 0.5, FRAME, CLICK_BOX.frame), { x: 0.25, y: 0.4, w: 0.5, h: 0.2 })
  // Inside a panel: the point in panel terms (0.75, 0.25 of the frame is the panel's centre).
  close(boxAtPoint(0.75, 0.25, P2, CLICK_BOX.panel), { x: 0.1, y: 0.35, w: 0.8, h: 0.3 })
})

test('a click near an edge moves the box inside its target without shrinking it', () => {
  close(boxAtPoint(0.01, 0.99, FRAME, CLICK_BOX.frame), { x: 0, y: 0.8, w: 0.5, h: 0.2 })
  close(boxAtPoint(0.99, 0.01, P2, CLICK_BOX.panel), { x: 0.2, y: 0, w: 0.8, h: 0.3 })
  // A point outside the target (on a gutter) still gives a box inside it.
  const b = boxAtPoint(0.49, 0.6, P2, CLICK_BOX.panel)
  assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9)
  // Oversized: at most the whole target.
  close(boxAtPoint(0.5, 0.5, FRAME, { w: 3, h: 2 }), { x: 0, y: 0, w: 1, h: 1 })
})

test('a drag gives its rectangle in target terms, in either direction, cut to the target', () => {
  close(boxFromDrag(0.1, 0.2, 0.6, 0.5, FRAME), { x: 0.1, y: 0.2, w: 0.5, h: 0.3 })
  close(boxFromDrag(0.6, 0.5, 0.1, 0.2, FRAME), { x: 0.1, y: 0.2, w: 0.5, h: 0.3 })
  close(boxFromDrag(0.6, 0.1, 0.9, 0.4, P2), { x: 0.2, y: 0.2, w: 0.6, h: 0.6 })
  // Past the panel's edges: cut there.
  close(boxFromDrag(0.4, -0.1, 1.2, 0.3, P2), { x: 0, y: 0, w: 1, h: 0.6 })
})

test('a thin drag grows to the minimum size, staying inside', () => {
  const b = boxFromDrag(0.3, 0.3, 0.3005, 0.6, FRAME)
  assert.ok(Math.abs(b.w - MIN_BOX) < 1e-9)
  assert.ok(Math.abs(b.x + b.w / 2 - 0.30025) < 1e-9, 'centred on the drag')
  const e = boxFromDrag(1, 1, 1, 1, FRAME)
  close(e, { x: 1 - MIN_BOX, y: 1 - MIN_BOX, w: MIN_BOX, h: MIN_BOX })
})

test('a new text starts at the playhead for 4 s, earlier near the end so it covers the playhead', () => {
  assert.deepEqual(newTextTiming(30, 30, 0, 44), { start: 1, span: 4, into: 0 })
  // 43 s into a 44 s montage: 40–44 s.
  assert.deepEqual(newTextTiming(43 * 30, 30, 0, 44), { start: 40, span: 4, into: 3 })
  // Inside a scene from 10 s, 3 s long: the whole scene.
  assert.deepEqual(newTextTiming(11 * 30, 30, 10, 3), { start: 0, span: 3, into: 1 })
  // Scene from 10 s, 8 s long, playhead at 12.5 s: 2.5 s into the scene.
  assert.deepEqual(newTextTiming(375, 30, 10, 8), { start: 2.5, span: 4, into: 0 })
  // Whole frames only.
  const t = newTextTiming(37, 30, 0, 44)
  assert.equal(Math.round(t.start * 30 * 1e6) / 1e6, 37)
})

test('a lead starts the new text before the playhead (whole frames), never before its stretch', () => {
  assert.deepEqual(newTextTiming(300, 30, 0, 44, 4, 0.5), { start: 9.5, span: 4, into: 0.5 })
  // Rounded up to a whole frame at 25 fps: 13 frames.
  const t = newTextTiming(250, 25, 0, 44, 4, 0.5)
  assert.equal(Math.round(t.start * 25), 237)
  assert.ok(t.into >= 0.5)
  // At the start: no room.
  assert.deepEqual(newTextTiming(0, 30, 0, 44, 4, 0.5), { start: 0, span: 4, into: 0 })
  assert.deepEqual(newTextTiming(6, 30, 0, 44, 4, 0.5), { start: 0, span: 4, into: 0.2 })
  // Scene from 10 s: playhead 0.2 s in starts at the scene's start.
  assert.deepEqual(newTextTiming(306, 30, 10, 8, 4, 0.5), { start: 0, span: 4, into: 0.2 })
  // Scene from 10 s, playhead 3 s in: 2.5 s into the scene.
  assert.deepEqual(newTextTiming(390, 30, 10, 8, 4, 0.5), { start: 2.5, span: 4, into: 0.5 })
  // Near the end: still covers the playhead.
  const e = newTextTiming(Math.round(43.9 * 30), 30, 0, 44, 4, 0.5)
  assert.deepEqual([e.start, e.span], [40, 4])
  assert.ok(e.start * 30 <= Math.round(43.9 * 30) && Math.round(43.9 * 30) < (e.start + e.span) * 30)
  // The fade-in: kept with room for it, none without.
  assert.equal(newTextFadeIn(0.5, 0.5), 0.5)
  assert.equal(newTextFadeIn(15 / 30, 0.5), 0.5)
  assert.equal(newTextFadeIn(0.2, 0.5), 0)
  assert.equal(newTextFadeIn(0, 0.5), 0)
})

// ---- The playhead frame of a new text is fully shown (the 6a fix) ----

const FPS = 30
const item = (id: string): MediaItem => ({
  id,
  path: `C:/m/${id}.jpg`,
  name: id,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function arrangement(): Arrangement {
  const media = Array.from({ length: 40 }, (_, i) => item(`m${i}`))
  const r: Recipe = { media, audio: [], render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720', layout: 4, photoDuration: 2 }, panels: normalizePanels([], 8), seed: 5 }
  return generateArrangement(r)
}

/** A new text made the way the store makes one at output frame F, and its opacity on frame F. */
function alphaAtPlayhead(a: Arrangement, F: number, scene?: Arrangement['scenes'][number]): { t: TextScript; alpha: number } {
  const { start, span, into } = scene ? newTextTiming(F, FPS, scene.start, scene.duration, 4, 0.5) : newTextTiming(F, FPS, 0, a.duration, 4, 0.5)
  const t: TextScript = {
    id: 'T1',
    name: 'Text',
    kind: 'title',
    ...(scene ? { target: 'panel', scene: scene.id, panel: scene.panels[0].index } : { target: 'frame' }),
    start,
    span,
    x: 0.1,
    y: 0.4,
    w: 0.5,
    h: 0.2,
    blocks: [{ id: 'b1', text: 'Your text' }],
    perBlock: span,
    gap: 0,
    fadeIn: newTextFadeIn(into, 0.5),
    fadeOut: 0.5,
    style: DEFAULT_STYLE
  }
  const c = cueAt(scriptCues(t, a, FPS), F)
  assert.ok(c, `a cue covers frame ${F}`)
  return { t, alpha: textAlpha(t, F - c.f0, c.f1 - c.f0, FPS) }
}

test('a new text is fully shown on the playhead frame: mid-montage, at 0, near the end, in a scene', () => {
  const a = arrangement()
  // Mid-montage: from F − 0.5 s, full on F.
  const mid = alphaAtPlayhead(a, 10 * FPS)
  assert.equal(mid.t.start, 9.5)
  assert.equal(mid.t.fadeIn, 0.5)
  assert.equal(mid.alpha, 1)
  // At 0: from 0 with no fade-in.
  const zero = alphaAtPlayhead(a, 0)
  assert.deepEqual([zero.t.start, zero.t.fadeIn, zero.alpha], [0, 0, 1])
  // Near the end: the span still covers the playhead.
  const endF = Math.round(a.duration * FPS) - 30
  const end = alphaAtPlayhead(a, endF)
  assert.ok(end.t.start * FPS <= endF && endF < (end.t.start + end.t.span!) * FPS)
  assert.equal(end.alpha, 1)
  // In a panel of a later scene: timed from the scene's start, full on F.
  // (A 2 s title card first, so the panels' scene starts at 2 s.)
  insertCard(a, 0, 2, '#000000', FPS)
  const s = a.scenes[1]
  assert.ok(s.start === 2 && s.panels.length && s.duration > 1.1)
  const inScene = alphaAtPlayhead(a, Math.round((s.start + 1) * FPS), s)
  assert.ok(Math.abs(inScene.t.start - 0.5) < 1e-9)
  assert.equal(inScene.alpha, 1)
  // At the scene's very start: from the scene's start with no fade-in.
  const sceneStart = alphaAtPlayhead(a, Math.round(s.start * FPS), s)
  assert.deepEqual([sceneStart.t.start, sceneStart.t.fadeIn, sceneStart.alpha], [0, 0, 1])
})

test('title size shrinks inside small panels', () => {
  assert.equal(sizeForTarget(110, FRAME), 110)
  assert.equal(sizeForTarget(110, P2), 110)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.25, h: 0.25 }), 55)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.125, h: 0.125 }), 28)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.01, h: 0.01 }), 8)
})
