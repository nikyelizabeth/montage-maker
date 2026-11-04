import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeBackgrounds, sceneBaseColor, type BackgroundRule } from '../src/shared/montage/background'
import { areaLines, dragArea } from '../src/shared/montage/bgAreaDrag'
import { areaLabel, areaPx, matchPanelAreas, MIN_AREA, normalizeArea, presetAreas } from '../src/shared/montage/bgAreas'
import { colorLayer, layerList, patchLayer, splitLayers } from '../src/shared/montage/bgLayers'
import { resolveEffects } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { planBackground, stackJob, type BgContext } from '../src/main/bgSegments'
import { opByName } from '../src/shared/oplayer/defs'

;(globalThis as unknown as { window: unknown }).window = {
  api: { ops: { audit: async () => undefined, policy: async () => ({ allowProtected: false }), approve: async () => '', redeem: async () => true }, library: { op: async () => ({}) } }
}
const store = await import('../src/renderer/src/store/project')
const { applyProjectOps } = await import('../src/renderer/src/store/ops')

const FPS = 30
const W = 1920
const H = 1080
const vid = (id: string): MediaItem => ({ id, path: `C:/bg/${id}.mp4`, name: id, kind: 'video', naturalDuration: 10, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [] })

function scenes(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: `${W}x${H}` as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const media = Array.from({ length: 4 }, (_, i): MediaItem => ({ ...vid(`m${i}`), kind: 'image', naturalDuration: null }))
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [vid('va'), vid('vb')] }
}
const media = (kind: 'video' | 'image', id: string): BackgroundRule => ({ pick: 'single', options: [{ kind: 'media', sourceId: id }] })
const withRule = (p: Project, rule: BackgroundRule): Project => ({ ...p, render: { ...p.render, effects: { background: { mode: 'override', value: rule } } } })
const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement
const ctxOf = (p: Project, s: Arrangement['scenes'][number]): BgContext => ({
  W,
  H,
  fps: FPS,
  base: sceneBaseColor(s, p.render.background),
  media: new Map((p.layerMedia ?? []).map((m) => [m.id, m])),
  signatures: new Map([['C:/bg/va.mp4', '1|1'], ['C:/bg/vb.mp4', '2|2']]),
  colors: new Map(),
  tag: '',
  cache: 'C:/cache'
})

test('area defaults: none, full frame and junk are the same as no area; old rules are unchanged', () => {
  assert.equal(normalizeArea(undefined), undefined)
  assert.equal(normalizeArea({ x: 0, y: 0, w: 1, h: 1 }), undefined)
  assert.equal(normalizeArea({ x: 'a', y: 0, w: 1, h: 1 }), undefined)
  assert.equal(normalizeArea({ x: 0, y: 0, w: NaN, h: 1 }), undefined)
  // Migration: a rule without an area resolves with none; a junk or full-frame one is repaired away.
  const p = scenes()
  const plain = withRule(p, media('video', 'va'))
  assert.ok(resolved(plain).scenes.every((s) => s.bg && !s.bgLayers))
  const junk = withRule(p, { ...media('video', 'va'), area: { x: 0, y: 0, w: 1, h: 1 } })
  const fixed = normalizeBackgrounds(junk.render, junk.arrangement)
  assert.equal(fixed.render.effects?.background?.value?.area, undefined)
  const kept = withRule(p, { ...media('video', 'va'), area: { x: 0.5, y: 0, w: 0.5, h: 1 } })
  assert.deepEqual(normalizeBackgrounds(kept.render, kept.arrangement).render.effects?.background?.value?.area, { x: 0.5, y: 0, w: 0.5, h: 1 })
})

test('clamp and minimum size', () => {
  assert.deepEqual(normalizeArea({ x: -1, y: 0.9, w: 0.5, h: 0.5 }), { x: 0, y: 0.5, w: 0.5, h: 0.5 })
  const tiny = normalizeArea({ x: 0.2, y: 0.2, w: 0, h: -3 })!
  assert.equal(tiny.w, MIN_AREA)
  assert.equal(tiny.h, MIN_AREA)
  // Pixels are even and inside the frame.
  const px = areaPx({ x: 0.3333, y: 0.5, w: 0.3333, h: 0.5 }, W, H)
  assert.ok([px.x, px.y, px.w, px.h].every((v) => v % 2 === 0))
  assert.ok(px.x + px.w <= W && px.y + px.h <= H)
  assert.deepEqual(areaPx({ x: 0.5, y: 0, w: 0.5, h: 1 }, W, H), { x: 960, y: 0, w: 960, h: 1080 })
})

test('preset maths and Match panel layout (with gaps)', () => {
  assert.deepEqual(presetAreas('cols2'), [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }])
  assert.equal(presetAreas('rows2')[1].y, 0.5)
  assert.equal(presetAreas('cols3').length, 3)
  const g = presetAreas('grid2x2')
  assert.deepEqual(g.map((a) => [a.x, a.y]), [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]])
  assert.equal(areaLabel(g[0]), 'top left')
  assert.equal(areaLabel(presetAreas('cols2')[0]), 'left half')
  assert.equal(areaLabel(undefined), 'full frame')
  const layout = { kind: 'grid', cols: 2, rows: 2 } as const
  const flush = matchPanelAreas(layout, W, H, 0, 4)
  assert.deepEqual(flush, g)
  // A gutter leaves gaps between the cells: the areas shrink to the cells and no two overlap.
  const gap = matchPanelAreas(layout, W, H, 40, 4)
  assert.equal(gap.length, 4)
  assert.ok(gap[0].w < 0.5 && gap[1].x > 0.5)
  assert.ok(gap[0].x + gap[0].w < gap[1].x)
})

test('fit modes: stretch is a rule fit that survives the file reader and resolves to the item', () => {
  const p = withRule(scenes(), { ...media('video', 'va'), fit: 'stretch', area: { x: 0, y: 0, w: 0.5, h: 1 } })
  assert.equal(normalizeBackgrounds(p.render, p.arrangement).render.effects?.background?.value?.fit, 'stretch')
  assert.equal(resolved(p).scenes[0].bgLayers![0].items[0].fit, 'stretch')
  const bad = withRule(scenes(), { ...media('video', 'va'), fit: 'zoom' as never })
  assert.equal(normalizeBackgrounds(bad.render, bad.arrangement).render.effects?.background?.value?.fit, undefined)
})

test('compositor graph for two side-by-side video areas', () => {
  const split = splitLayers([media('video', 'va')], 0, presetAreas('cols2'), '#000000')
  const second = { ...split.list[1], pick: 'single' as const, options: [{ kind: 'media' as const, sourceId: 'vb' }] }
  const p = withRule(scenes(), { ...split.list[0], layers: [second] })
  const s = resolved(p).scenes[0]
  assert.equal(s.bgLayers?.length, 2)
  assert.deepEqual(s.bgLayers!.map((l) => l.area), presetAreas('cols2'))
  const plan = planBackground(s, ctxOf(p, s))!
  const comp = plan.pieces[0]
  assert.equal(comp.comp?.layers.length, 2)
  // Each layer is made at the size of its area.
  assert.deepEqual(comp.comp!.layers.map((l) => [l.plan.pieces[0].w, l.plan.pieces[0].h]), [[960, 1080], [960, 1080]])
  assert.deepEqual(comp.comp!.layers.map((l) => l.area), [{ x: 0, y: 0, w: 960, h: 1080 }, { x: 960, y: 0, w: 960, h: 1080 }])
  const job = stackJob(comp, comp.comp!.layers, W, H, FPS)
  // The base colour is the start (the first layer has an area), each layer is cropped under, mixed and put back in place.
  assert.ok(job.inputs.includes('-f'))
  assert.match(job.graph, /crop=960:1080:0:0/)
  assert.match(job.graph, /crop=960:1080:960:0/)
  assert.match(job.graph, /overlay=960:0:format=gbrp/)
  assert.ok(job.inputs.includes(comp.comp!.layers[0].plan.file) && job.inputs.includes(comp.comp!.layers[1].plan.file))
  // Moving the area changes the key; the same area is the same key.
  const key = plan.key
  const moved = withRule(scenes(), { ...split.list[0], layers: [{ ...second, area: { x: 0.5, y: 0, w: 0.4, h: 1 } }] })
  const ms = resolved(moved).scenes[0]
  assert.notEqual(planBackground(ms, ctxOf(moved, ms))!.key, key)
  // A lone layer with an area is not "plain": it is composited (and a full-frame one still is the old background).
  const lone = withRule(scenes(), { ...media('video', 'va'), area: { x: 0, y: 0, w: 0.5, h: 1 } })
  assert.equal(resolved(lone).scenes[0].bgLayers?.length, 1)
})

test('split and area edits through the operation layer: one undo step each, clamped, locked layers refuse', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: [vid('m0'), vid('m1')], layerMedia: [vid('va')] }, 'C:/p.montage.json')
  const op = (name: string, args: Record<string, unknown>): unknown => ({ v: 1, label: name, ops: [{ id: 'a', op: name, args }] })
  const stack = (): ReturnType<typeof layerList> => layerList(store.getState().project.render.effects?.background)
  assert.equal(opByName('background.split')!.destructive, false)
  // Splitting with no background yet starts from the base colour.
  assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset: 'cols3' }), 'user').ok, true)
  assert.equal(stack().length, 3)
  assert.deepEqual(stack().map((l) => l.area), presetAreas('cols3'))
  store.undo()
  assert.equal(stack().length, 0)
  store.redo()
  assert.equal(stack().length, 3)
  // Area edits are clamped; a partial box is refused; fullFrame clears.
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 1, areaX: 0.9, areaY: 0, areaW: 0.5, areaH: 1 }), 'user').ok, true)
  assert.deepEqual(stack()[1].area, { x: 0.5, y: 0, w: 0.5, h: 1 })
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 1, areaX: 0.1 }), 'user').ok, false)
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 1, fullFrame: true, fit: 'stretch' }), 'user').ok, true)
  assert.equal(stack()[1].area, undefined)
  assert.equal(stack()[1].fit, 'stretch')
  store.undo()
  assert.equal(stack()[1].fit, undefined)
  // A locked layer cannot be split or re-areaed.
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 0, locked: true }), 'user').ok, true)
  assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset: 'cols2', index: 0 }), 'user').ok, false)
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 0, areaX: 0, areaY: 0, areaW: 0.3, areaH: 1 }), 'user').ok, false)
  // The stack limit.
  store.load({ ...p, media: [vid('m0')], layerMedia: [] }, 'C:/p.montage.json')
  assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset: 'grid2x2' }), 'user').ok, true)
  assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset: 'grid2x2' }), 'user').ok, true)
  assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset: 'grid2x2' }), 'user').ok, false)
  assert.equal(patchLayer(colorLayer('#112233'), { area: { x: 0, y: 0, w: 1, h: 1 } }).area, undefined)
})

test('dragging an area: move and corners snap to lines, Alt frees it, nothing leaves the frame or gets too small', () => {
  const start = { x: 0.1, y: 0.1, w: 0.4, h: 0.4 }
  const lines = areaLines([{ x: 0.5, y: 0.5, w: 0.5, h: 0.5 }], [])
  const tol = { x: 0.01, y: 0.01 }
  // Moving so its right edge comes near 0.5 snaps to it.
  const m = dragArea(start, 'move', 0.005, 0, lines, tol, false)
  assert.ok(Math.abs(m.area.x + m.area.w - 0.5) < 1e-9)
  assert.ok(m.guides.length >= 1)
  const free = dragArea(start, 'move', 0.005, 0, lines, tol, true)
  assert.ok(Math.abs(free.area.x - 0.105) < 1e-9)
  assert.deepEqual(free.guides, [])
  // Out of the frame is stopped.
  const out = dragArea(start, 'move', 5, 5, lines, tol, true)
  assert.ok(out.area.x + out.area.w <= 1 + 1e-9 && out.area.y + out.area.h <= 1 + 1e-9)
  // A corner resizes only its own edges and never under the minimum.
  const se = dragArea(start, 'se', 0.2, 0.2, lines, tol, true)
  assert.deepEqual([se.area.x, se.area.y], [0.1, 0.1])
  const squeeze = dragArea(start, 'se', -5, -5, lines, tol, true)
  assert.ok(squeeze.area.w >= MIN_AREA - 1e-9 && squeeze.area.h >= MIN_AREA - 1e-9)
  const nw = dragArea(start, 'nw', 5, 5, lines, tol, true)
  assert.ok(nw.area.w >= MIN_AREA - 1e-9)
  assert.ok(Math.abs(nw.area.x + nw.area.w - 0.5) < 1e-9)
})
