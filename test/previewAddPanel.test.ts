import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, produce, type Patch } from 'immer'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import { autoPanelRect, drawnRect, MIN_PANEL, rawRects } from '../src/shared/montage/layoutEdit'
import { baseOf } from '../src/shared/montage/layoutEdit'
import { parseResolution, type PxRect } from '../src/shared/montage/layouts'
import { addScenePanel, previewAddRefusal, previewDrawRefusal, sceneAddPanelBatch } from '../src/shared/montage/sceneAddPanel'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, MAX_PANELS, type MediaItem, type Project } from '../src/shared/types'

const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const item = (i: number, panels: number[]): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels })
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

function project(layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout }
  const media = Array.from({ length: layout * 2 }, (_, i) => item(i, [i % layout]))
  const r = { media, audio: [], render, panels: normalizePanels([], layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const W = 1920
const H = 1080
const quad: PxRect[] = [
  { x: 0, y: 0, w: 960, h: 540 },
  { x: 960, y: 0, w: 960, h: 540 },
  { x: 0, y: 540, w: 960, h: 540 },
  { x: 960, y: 540, w: 960, h: 540 }
]
const opts = { W, H, snap: false, tol: 0 }

test('drawnRect: exact drag on even pixels, either corner order', () => {
  const r = drawnRect({ x: 101, y: 203 }, { x: 601, y: 503 }, quad, opts).rect
  assert.deepEqual(r, { x: 102, y: 204, w: 500, h: 300 })
  // Dragged up and to the left (a flipped drag) gives the same rectangle.
  assert.deepEqual(drawnRect({ x: 601, y: 503 }, { x: 101, y: 203 }, quad, opts).rect, r)
})

test('drawnRect: clamped to the frame', () => {
  const r = drawnRect({ x: -50, y: -10 }, { x: W + 300, y: H + 99 }, quad, opts).rect
  assert.deepEqual(r, { x: 0, y: 0, w: W, h: H })
})

test('drawnRect: minimum size, grown from the pressed corner and pulled back inside the frame', () => {
  const small = drawnRect({ x: 400, y: 400 }, { x: 405, y: 402 }, quad, opts).rect
  assert.deepEqual([small.x, small.y, small.w, small.h], [400, 400, MIN_PANEL, MIN_PANEL])
  const back = drawnRect({ x: 405, y: 402 }, { x: 400, y: 400 }, quad, opts).rect
  assert.deepEqual([back.x + back.w, back.y + back.h], [406, 402])
  assert.equal(back.w, MIN_PANEL)
  const corner = drawnRect({ x: W - 3, y: H - 3 }, { x: W, y: H }, quad, opts).rect
  assert.deepEqual(corner, { x: W - MIN_PANEL, y: H - MIN_PANEL, w: MIN_PANEL, h: MIN_PANEL })
})

test('drawnRect: edges snap to other panels, the centre and the grid; Alt turns it off', () => {
  const snapped = drawnRect({ x: 955, y: 8 }, { x: 1500, y: 535 }, quad, { W, H, snap: true, tol: 12 })
  assert.equal(snapped.rect.x, 960)
  assert.equal(snapped.rect.y, 0)
  assert.equal(snapped.rect.y + snapped.rect.h, 540)
  assert.ok(snapped.guides.x.includes(960))
  const free = drawnRect({ x: 955, y: 8 }, { x: 1500, y: 535 }, quad, { W, H, snap: false, tol: 12 })
  assert.equal(free.rect.x, 956)
  assert.deepEqual(free.guides, { x: [], y: [] })
})

test('autoPanelRect: the largest free block, else half of the biggest panel', () => {
  const half = quad.slice(0, 2).map((r) => ({ ...r }))
  const free = autoPanelRect(half, W, H)
  assert.deepEqual(free.rects, half)
  assert.deepEqual(free.added, { x: 0, y: 540, w: W, h: 540 })
  const full = autoPanelRect(quad, W, H)
  assert.equal(full.rects.length, 4)
  // The first panel gives up its right half; nothing overlaps.
  assert.deepEqual(full.rects[0], { x: 0, y: 0, w: 480, h: 540 })
  assert.deepEqual(full.added, { x: 480, y: 0, w: 480, h: 540 })
  const all = [...full.rects, full.added]
  for (const a of all) for (const b of all) if (a !== b) assert.equal(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, false)
})

test('batch shape: generated scenes add the recipe panel first, the batch is one validated unit', () => {
  const p = project(4)
  const id = p.arrangement.scenes[0].id
  const b = sceneAddPanelBatch(p, id, { x: 480, y: 270, w: 960, h: 540 })
  assert.deepEqual(b.ops.map((o) => o.op), ['panel.add', 'scene.addPanel'])
  assert.equal(b.label, 'Draw panel')
  assert.deepEqual(b.ops[1].args, { id, keepCurrent: true, x: 0.25, y: 0.25, w: 0.5, h: 0.5 })
  const auto = sceneAddPanelBatch(p, id, null)
  assert.deepEqual(auto.ops[1].args, { id, keepCurrent: true })
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true)
  assert.equal(plan.risk, 'safe')
  // The scene op alone is refused for a generated scene (the recipe has no such panel yet).
  assert.equal(planBatch(p, { ...b, ops: [b.ops[1]] }, 'user', ctx).ok, false)
  // Part of a rectangle is not enough.
  assert.equal(planBatch(p, { ...b, ops: [b.ops[0], { id: 'o2', op: 'scene.addPanel', args: { id, x: 0.1 } }] }, 'user', ctx).ok, false)
})

test('Add panel on a 2x2 scene: 5 panels, custom layout of that scene only, one undo step back to 4', () => {
  const p = project(4)
  // A second scene must stay as it is.
  const second = clone(p.arrangement.scenes[0])
  second.id = 'other'
  p.arrangement.scenes.push(second)
  const id = p.arrangement.scenes[0].id
  const original = clone(p)
  const patches: Patch[] = []
  const inverse: Patch[] = []
  const next = produce(p, (d) => applyProjectBatch(d, sceneAddPanelBatch(p, id, null), ctx), (pa, inv) => { patches.push(...pa); inverse.push(...inv) })
  const s = next.arrangement.scenes[0]
  assert.equal(next.render.layout, 5)
  assert.equal(s.panels.length, 5)
  assert.equal(s.panels[4].index, 4)
  assert.equal(s.panels[4].clips.length, 0)
  assert.equal(s.layout.kind, 'custom')
  assert.ok(baseOf(s.layout), 'remembers the layout it came from')
  const [W0, H0] = parseResolution(next.render.resolution)
  assert.equal(rawRects(s.layout, W0, H0).length, 5)
  assert.deepEqual(next.arrangement.scenes[1], original.arrangement.scenes[1])
  assert.equal(next.arrangement.edited, true)
  assert.deepEqual(p, original)
  assert.deepEqual(applyPatches(next, inverse), original)
})

test('Add panel to a scene does not make the arrangement stale ("Rebuild" banner); an already stale one stays stale', () => {
  const p = project(4)
  const id = p.arrangement.scenes[0].id
  const next = produce(p, (d) => applyProjectBatch(d, sceneAddPanelBatch(p, id, null), ctx))
  assert.equal(next.arrangement.edited, true)
  assert.equal(next.arrangement.generatedFrom, recipeHash(next))
  // Inserted/second panel on the same project keeps it current.
  const again = produce(next, (d) => applyProjectBatch(d, sceneAddPanelBatch(next, id, null), ctx))
  assert.equal(again.arrangement.generatedFrom, recipeHash(again))
  // Stale before (library changed since): still stale, the banner stays honest.
  const stale = clone(p)
  stale.arrangement.generatedFrom = 'old'
  const after = produce(stale, (d) => applyProjectBatch(d, sceneAddPanelBatch(stale, id, null), ctx))
  assert.notEqual(after.arrangement.generatedFrom, recipeHash(after))
})

test('Draw panel: the new panel has exactly the drawn rectangle, in output pixels', () => {
  const p = project(4)
  const id = p.arrangement.scenes[0].id
  const [W0, H0] = parseResolution(p.render.resolution)
  const drawn = { x: Math.round(W0 * 0.1) & ~1, y: Math.round(H0 * 0.2) & ~1, w: 640, h: 360 }
  const next = produce(p, (d) => applyProjectBatch(d, sceneAddPanelBatch(p, id, drawn), ctx))
  const s = next.arrangement.scenes[0]
  assert.equal(s.panels.length, 5)
  const rects = rawRects(s.layout, W0, H0)
  assert.deepEqual(rects[4], drawn)
  // The four panels that were there keep their rectangles.
  assert.deepEqual(rects.slice(0, 4), rawRects(p.arrangement.scenes[0].layout, W0, H0).slice(0, 4))
})

test('refusals: no scene, Automatic allows add, Draw refused, all-open cap', () => {
  const p = project(4)
  const id = p.arrangement.scenes[0].id
  assert.equal(previewAddRefusal(p, id), null)
  assert.ok(previewAddRefusal(p, 'nope'))
  const auto = clone(p)
  auto.render.autoLayout = { ...(auto.render.autoLayout ?? ({} as never)), enabled: true } as never
  assert.equal(previewAddRefusal(auto, id), null)
  assert.match(previewDrawRefusal(auto, id) ?? '', /custom layout/)
  const full = clone(p)
  full.render.layout = MAX_PANELS
  assert.match(previewAddRefusal(full, id) ?? '', /All panels are already open/)
  assert.equal(planBatch(full, sceneAddPanelBatch(full, id, null), 'user', ctx).ok, false)
})

test('a 16-panel scene takes a 17th: all rectangles present, other scenes untouched, one undo step', () => {
  const p = project(16)
  const id = p.arrangement.scenes[0].id
  assert.equal(p.arrangement.scenes[0].panels.length, 16)
  assert.equal(previewAddRefusal(p, id), null)
  const original = clone(p)
  const inverse: Patch[] = []
  const next = produce(p, (d) => applyProjectBatch(d, sceneAddPanelBatch(p, id, null), ctx), (_pa, inv) => { inverse.push(...inv) })
  const s = next.arrangement.scenes[0]
  const [W0, H0] = parseResolution(next.render.resolution)
  assert.equal(next.render.layout, 17)
  assert.equal(s.panels.length, 17)
  const rects = rawRects(s.layout, W0, H0)
  assert.equal(rects.length, 17)
  for (const r of rects) assert.ok(r.w >= MIN_PANEL && r.h >= MIN_PANEL && r.x >= 0 && r.y >= 0 && r.x + r.w <= W0 && r.y + r.h <= H0)
  assert.deepEqual(applyPatches(next, inverse), original)
})

test('a card scene kept fixed by the app refuses a panel, in the check and in the plan', () => {
  const p = project(4)
  const s = p.arrangement.scenes[0]
  s.card = { color: '#102030', owner: { lock: ['edit'] } } as never
  assert.match(previewAddRefusal(p, s.id) ?? '', /kept fixed/)
  const planned = planBatch(p, sceneAddPanelBatch(p, s.id, null), 'user', ctx)
  assert.equal(planned.ok, false)
  // Without the lock a card scene with panels may take one (it owns its panels, the recipe is untouched).
  const open = clone(p)
  open.arrangement.scenes[0].card = { color: '#102030' } as never
  assert.equal(previewAddRefusal(open, s.id), null)
  const batch = sceneAddPanelBatch(open, s.id, null)
  assert.deepEqual(batch.ops.map((o) => o.op), ['scene.addPanel'])
  const next = produce(open, (d) => applyProjectBatch(d, batch, ctx))
  assert.equal(next.render.layout, open.render.layout)
  assert.equal(next.arrangement.scenes[0].panels.length, 5)
})

test('a drawn rectangle partly outside the canvas is refused by the plan, and the gesture clamps it first', () => {
  const p = project(4)
  const id = p.arrangement.scenes[0].id
  const [W0, H0] = parseResolution(p.render.resolution)
  for (const out of [{ x: W0 - 200, y: 100, w: 600, h: 300 }, { x: -100, y: -50, w: 400, h: 300 }, { x: 100, y: H0 - 50, w: 400, h: 300 }]) {
    const plan = planBatch(p, sceneAddPanelBatch(p, id, out), 'user', ctx)
    assert.equal(plan.ok, false, JSON.stringify(out))
  }
  assert.equal(p.arrangement.scenes[0].panels.length, 4)
  // The gesture itself clamps first (drawnRect), so what the Preview sends is already inside.
  const r = drawnRect({ x: W0 - 100, y: H0 - 100 }, { x: W0 + 400, y: H0 + 400 }, quad, opts).rect
  assert.ok(r.x + r.w <= W0 && r.y + r.h <= H0)
})

test('addScenePanel appends the panel with the next recipe number and a free id', () => {
  const p = project(4)
  p.render.layout = 5
  const index = addScenePanel(p, p.arrangement.scenes[0].id, null)
  assert.equal(index, 4)
  assert.deepEqual(p.arrangement.scenes[0].panels.map((q) => q.id), ['p1', 'p2', 'p3', 'p4', 'p5'])
})
