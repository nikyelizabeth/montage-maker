import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { sceneGraph } from '../src/main/sceneGraph'
import { plainStack } from '../src/main/graphs'
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { panelRects } from '../src/shared/montage/layouts'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { drawOrder, inDrawOrder, normalizeStacking, restack, restackRefusal, restackWhy } from '../src/shared/montage/panelLook'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { scenePlans } from './sceneFixture'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [i % 3] })

/** Three panels: 0 and 1 overlap, 2 is apart. */
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout: 3 }
  const r = { media: Array.from({ length: 6 }, (_, i) => item(i)), audio: [], render, panels: normalizePanels([], 3), seed: 3 }
  const p = { version: 4, ...r, arrangement: generateArrangement(r) } as Project
  return produce(p, (d) => {
    arr(d as Project).scenes[0].layout = { kind: 'custom', rects: [{ x: 0, y: 0, w: 0.6, h: 0.6 }, { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, { x: 0.7, y: 0, w: 0.2, h: 0.2 }] }
  })
}
const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement
const rects = (p: Project) => panelRects(arr(p).scenes[0].layout, 1920, 1080, 0)
const ids = (p: Project): string[] => {
  const s = arr(p).scenes[0]
  return drawOrder(s.panels).map((i) => s.panels[i].id)
}

test('stacking: no z means list order (old projects draw as before)', () => {
  assert.deepEqual(drawOrder([{}, {}, {}]), [0, 1, 2])
  const same = inDrawOrder([{}, {}], ['a', 'b'])
  assert.deepEqual(same.parallel, ['a', 'b'])
  assert.deepEqual(ids(project()), ['p1', 'p2', 'p3'])
})

test('stacking: forward passes the next overlapping panel, front/back pass all; disabled when nothing overlaps or at the end', () => {
  const p = project()
  const s = arr(p).scenes[0]
  assert.match(restackRefusal(s, rects(p), 'p3', 'forward') ?? '', /does not overlap/)
  assert.match(restackRefusal(s, rects(p), 'p2', 'forward') ?? '', /already in front/)
  assert.match(restackRefusal(s, rects(p), 'p1', 'backward') ?? '', /already behind/)
  const up = produce(p, (d) => void restack(arr(d as Project).scenes[0], rects(p), 'p1', 'forward'))
  assert.deepEqual(ids(up), ['p2', 'p1', 'p3'])
  assert.equal(arr(up).scenes[0].panels.find((q) => q.id === 'p1')!.z, 1)
  // back to the natural order drops every z
  const down = produce(up, (d) => void restack(arr(d as Project).scenes[0], rects(up), 'p1', 'back'))
  assert.deepEqual(ids(down), ['p1', 'p2', 'p3'])
  assert.ok(arr(down).scenes[0].panels.every((q) => !('z' in q)))
  // the other scene is untouched
  assert.ok(arr(up).scenes.slice(1).every((sc) => sc.panels.every((q) => !('z' in q))))
})

test('stacking: lanes carry z; export order = Preview order; the plain stack is not used', () => {
  const p = produce(project(), (d) => void restack(arr(d as Project).scenes[0], rects(project()), 'p1', 'front'))
  const tl = sceneTimeline(arr(p), p.media, 0)
  // p1 to the front of the panels it overlaps (p2): order p2, p1, p3 -> z 1, 0, 2
  assert.deepEqual(tl.lanes.map((l) => l.z), [1, 0, 2])
  const stacked = inDrawOrder(tl.lanes, rects(p))
  assert.deepEqual(stacked.items.map((l) => l.panel), [1, 0, 2])
  assert.deepEqual(stacked.parallel[0], rects(p)[1])
  assert.equal(plainStack({ mediaBackground: false, plainGrid: true, background: '#000000', rects: [{ w: 1, h: 1 }], lanes: tl.lanes, panels: 3 }), false)
})

test('stacking: the filter graph overlays panels in the stacking order', () => {
  const { project: pr, plans, files } = scenePlans({}, ['2x1'], 2)
  const plan = plans[0]
  const lanes = plan.timeline.lanes.map((l, i) => ({ ...l, z: i === 0 ? 1 : 0 }))
  const order = inDrawOrder(lanes, plan.rects)
  const g = sceneGraph({ ...plan, timeline: { ...plan.timeline, lanes: order.items }, rects: order.parallel }, files[0], pr.render).graph
  const overlays = [...g.matchAll(/\[b\d+\]\[p(\d+)\]overlay/g)].map((m) => Number(m[1]))
  assert.deepEqual(overlays, [lanes[1].panel, lanes[0].panel])
  const plain = sceneGraph(plan, files[0], pr.render).graph
  assert.ok(!plain.includes('overlay='))
})

test('stacking: junk z in a file is dropped; old file without z opens unchanged', () => {
  const p = project()
  const a = arr(p)
  assert.equal(normalizeStacking(a), a)
  const bad = produce(a, (d) => {
    ;(d.scenes[0].panels[0] as { z?: unknown }).z = 'x'
    d.scenes[0].panels[1].z = 2.4
  })
  const fixed = normalizeStacking(bad)
  assert.ok(!('z' in fixed.scenes[0].panels[0]))
  assert.equal(fixed.scenes[0].panels[1].z, 2)
  const loaded = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(arr(loaded).scenes[0].panels.map((q) => 'z' in q), [false, false, false])
  const withJunk = JSON.parse(JSON.stringify(p))
  withJunk.arrangement.scenes[0].panels[0].z = 'x'
  assert.ok(!('z' in arr(normalizeProject(withJunk)).scenes[0].panels[0]))
})

test('stacking: the op restacks, refuses without overlap and is one undo step', () => {
  const p = project()
  assert.match(restackWhy(p, arr(p).scenes[0].id, 'p3', 'forward') ?? '', /does not overlap/)
  const batch = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.restack', args: { scene: arr(p).scenes[0].id, panel: 'p1', how: 'forward' } }] }
  assert.equal(planBatch(p, batch, 'user', ctx, 0).ok, true)
  const next = produce(p, (d) => applyProjectBatch(d, batch as never, ctx))
  assert.deepEqual(ids(next), ['p2', 'p1', 'p3'])
  assert.deepEqual(ids(p), ['p1', 'p2', 'p3'])
  const refused = { ...batch, ops: [{ id: 'o1', op: 'panel.restack', args: { scene: arr(p).scenes[0].id, panel: 'p3', how: 'front' } }] }
  assert.equal(planBatch(p, refused, 'user', ctx, 0).ok, false)
})
