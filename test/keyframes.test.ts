import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce } from 'immer'
import { allRefs, splitClip, trimClipStart } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeKeyframes } from '../src/shared/montage/keyframeHolders'
import {
  BEZIER_HANDLE_Y_MAX,
  bezierEase,
  cleanEasing,
  cleanKeyframeMap,
  cleanKeys,
  ease,
  easingFromHandles,
  sampleKeys,
  sampleProp,
  sampleSpeed,
  sampleValueGraph,
  segmentHandles,
  shiftKeyframes,
  type Keyframe,
  type KeyframeMap
} from '../src/shared/montage/keyframes'
import { normalizeProject } from '../src/shared/montage/migrate'
import { applyProjectBatch, batchPatches, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const k = (t: number, v: number, e: Keyframe['e'] = { k: 'linear' }): Keyframe => ({ t, v, e })
const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`)

test('endpoints, clamping and no keys', () => {
  const keys = [k(1, 10), k(3, 20)]
  assert.equal(sampleKeys(undefined, 2, 7), 7)
  assert.equal(sampleKeys([], 2, 7), 7)
  assert.equal(sampleKeys(keys, -5, 0), 10)
  assert.equal(sampleKeys(keys, 1, 0), 10)
  assert.equal(sampleKeys(keys, 2, 0), 15)
  assert.equal(sampleKeys(keys, 3, 0), 20)
  assert.equal(sampleKeys(keys, 99, 0), 20)
  assert.equal(sampleKeys([k(2, 4)], 0, 0), 4)
})

test('easings: in/out/inOut, hold, bezier', () => {
  for (const e of ['linear', 'in', 'out', 'inOut', 'bezier'] as const) {
    const ez = e === 'bezier' ? { k: e, b: [0.42, 0, 0.58, 1] as [number, number, number, number] } : { k: e }
    near(ease(ez, 0), 0)
    near(ease(ez, 1), 1)
  }
  near(ease({ k: 'in' }, 0.5), 0.25)
  near(ease({ k: 'out' }, 0.5), 0.75)
  near(ease({ k: 'inOut' }, 0.5), 0.5)
  assert.equal(ease({ k: 'hold' }, 0.99), 0)
  const held = [k(0, 1, { k: 'hold' }), k(2, 5)]
  assert.equal(sampleKeys(held, 1.99, 0), 1)
  assert.equal(sampleKeys(held, 2, 0), 5)
  // A bezier equal to the linear diagonal is linear; ease-in-out is symmetric; control y beyond 1 overshoots.
  near(bezierEase(0.3, 1 / 3, 1 / 3, 2 / 3, 2 / 3), 0.3, 1e-6)
  near(bezierEase(0.5, 0.42, 0, 0.58, 1), 0.5, 1e-6)
  assert.ok(bezierEase(0.2, 0, 0, 0.5, 1.8) > 0.2)
  const bez = [k(0, 0, { k: 'bezier', b: [0.25, 0.1, 0.25, 1] }), k(1, 100)]
  assert.ok(sampleKeys(bez, 0.5, 0) > 50)
})

test('cleanKeys sorts, merges equal times, clamps values and drops junk', () => {
  const keys = cleanKeys('opacity', [k(2, 5), { t: 0, v: -3, e: { k: 'nonsense' } }, k(2.0001, 0.5), { t: 'x', v: 1 }, null])
  assert.deepEqual(keys.map((x) => [x.t, x.v]), [[0, 0], [2.0001, 0.5]])
  assert.equal(keys[0].e.k, 'linear')
  assert.equal(cleanKeyframeMap({ opacity: [], bogus: [k(0, 1)] }), undefined)
  assert.deepEqual(cleanKeyframeMap({ volume: [k(0, 99)] }, ['opacity']), undefined)
  assert.equal(cleanKeys('scale', Array.from({ length: 500 }, (_, i) => k(i, 1))).length, 200)
  // Finite input: Inf/NaN dropped; bezier y limited.
  assert.deepEqual(cleanKeys('opacity', [k(0, Number.POSITIVE_INFINITY), k(1, Number.NaN), k(2, 0.5)]), [k(2, 0.5)])
  const badBez = cleanEasing({ k: 'bezier', b: [0.2, 99, 0.8, -99] })
  assert.equal(badBez.k, 'bezier')
  assert.ok(badBez.b![1] <= BEZIER_HANDLE_Y_MAX && badBez.b![3] >= -2)
})

test('SF-2 value/speed graph: handles, hold, overshoot clamp, speed', () => {
  const lin = [k(0, 0), k(2, 10)]
  const h = segmentHandles(lin[0], lin[1])
  near(h.out.t, 0.66, 0.02)
  near(h.inn.t, 1.34, 0.02)
  const round = easingFromHandles(lin[0], lin[1], h.out, h.inn)
  assert.equal(round.k, 'bezier')
  const held = [k(0, 3, { k: 'hold' }), k(2, 9)]
  assert.deepEqual(segmentHandles(held[0], held[1]), { out: { t: 0, v: 3 }, inn: { t: 2, v: 3 } })
  assert.equal(easingFromHandles(held[0], held[1], { t: 0, v: 3 }, { t: 2, v: 3 }).k, 'hold')
  assert.equal(sampleSpeed(held, 1), 0)
  near(sampleSpeed(lin, 1), 5, 0.05)
  assert.equal(sampleSpeed(lin, -1), 0)
  assert.equal(sampleSpeed(lin, 99), 0)
  // Overshooting bezier math may leave 0..1; sampleProp clamps opacity.
  const over = {
    opacity: [k(0, 0, { k: 'bezier', b: [0.1, 1.8, 0.2, 1.8] }), k(1, 1)]
  }
  const raw = sampleKeys(over.opacity, 0.15, 0)
  assert.ok(raw > 1, `raw overshoot ${raw}`)
  assert.equal(sampleProp(over, 'opacity', 0.15, 0), 1)
  assert.equal(sampleProp(over, 'opacity', -1, 0), 0)
  const graph = sampleValueGraph(lin, 0, 2, 4, 0)
  assert.equal(graph.length, 5)
  near(graph[2].v, 5, 1e-6)
})

test('trim and split keep the animation on the picture; move needs nothing', () => {
  const m: KeyframeMap = { opacity: [k(0, 0), k(2, 1), k(4, 0)] }
  const shifted = shiftKeyframes(m, 1)!
  assert.deepEqual(shifted.opacity!.map((x) => [x.t, x.v]), [[0, 0.5], [1, 1], [3, 0]])
  near(sampleKeys(shifted.opacity, 0, 9), sampleKeys(m.opacity, 1, 9))
  near(sampleKeys(shifted.opacity, 2, 9), sampleKeys(m.opacity, 3, 9))
  // Trimming past every key leaves one held value; growing earlier shifts later.
  assert.deepEqual(shiftKeyframes(m, 5)!.opacity, [{ t: 0, v: 0, e: { k: 'linear' } }])
  assert.deepEqual(shiftKeyframes(m, -1)!.opacity!.map((x) => x.t), [1, 3, 5])
  assert.equal(shiftKeyframes(undefined, 3), undefined)
})

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [{ id: 't1', path: 'C:/m.mp3', name: 'm', duration: 60 }], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (...ops: [string, Record<string, unknown>][]): Batch => ({ v: 1, label: 'kf', ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args })) })
const run = (p: Project, b: Batch): Project => {
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}
const clipArgs = (p: Project) => {
  const r = allRefs(p.arrangement)[0]
  return { kind: 'clip', scene: r.scene, panel: r.panel, id: r.clip }
}
const clipOf = (p: Project) => p.arrangement.scenes[0].panels[0].clips[0]

test('ops: add, set, move, remove on a clip; one batch is one undo step', () => {
  const p0 = project()
  const c = clipArgs(p0)
  const p1 = run(p0, batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 0 }], ['keyframe.add', { ...c, prop: 'opacity', t: 1, value: 1, easing: 'out' }]))
  assert.deepEqual(clipOf(p1).kf!.opacity!.map((x) => [x.t, x.v, x.e.k]), [[0, 0, 'linear'], [1, 1, 'out']])
  assert.equal(clipOf(p0).kf, undefined)
  const p2 = run(p1, batch(['keyframe.set', { ...c, prop: 'opacity', t: 1, value: 0.5, easing: 'bezier', x1: 0.2, y1: 0, x2: 0.4, y2: 1 }]))
  assert.deepEqual(clipOf(p2).kf!.opacity![1].e, { k: 'bezier', b: [0.2, 0, 0.4, 1] })
  const p3 = run(p2, batch(['keyframe.move', { ...c, prop: 'opacity', t: 0, to: 1.5, value: 0.2 }]))
  assert.deepEqual(clipOf(p3).kf!.opacity!.map((x) => [x.t, x.v]), [[1, 0.5], [1.5, 0.2]])
  const p4 = run(p3, batch(['keyframe.remove', { ...c, prop: 'opacity', t: 1 }], ['keyframe.remove', { ...c, prop: 'opacity', t: 1.5 }]))
  assert.equal(clipOf(p4).kf, undefined)
  // Undo of the whole gesture: the inverse patches of one batch restore the previous project exactly.
  const b = batch(['keyframe.add', { ...c, prop: 'scale', t: 0, value: 1 }], ['keyframe.add', { ...c, prop: 'scale', t: 2, value: 2 }])
  let inverse: ReturnType<typeof batchPatches> = []
  const after = produce(p0, (d) => applyProjectBatch(d, b, ctx), (_p, inv) => { inverse = inv })
  assert.ok(batchPatches(p0, b, ctx).length > 0)
  assert.equal(JSON.stringify(applyPatches(after, inverse)), JSON.stringify(p0))
})

test('ops: panel, overlay, text and music targets; refusals', () => {
  const p0 = project()
  const c = clipArgs(p0)
  const panel = { kind: 'panel', scene: c.scene, panel: c.panel }
  const p1 = run(p0, batch(['keyframe.add', { ...panel, prop: 'x', t: 0, value: 0.1 }]))
  assert.equal(p1.arrangement.scenes[0].panels[0].kf!.x![0].v, 0.1)
  const err = (b: Batch, p = p0): string => planBatch(p, b, 'user', ctx).errors.join()
  // A value out of range is clamped, not refused.
  assert.equal(clipOf(run(p0, batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 2 }]))).kf!.opacity![0].v, 1)
  assert.match(err(batch(['keyframe.add', { kind: 'music', id: 'nope', prop: 'volume', t: 0, value: 0 }])), /not there/)
  assert.match(err(batch(['keyframe.add', { ...panel, prop: 'volume', t: 0, value: 0 }])), /no animatable/)
  assert.match(err(batch(['keyframe.add', { kind: 'text', prop: 'x', t: 0, value: 0 }])), /id/)
  assert.match(err(batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 1, easing: 'bezier' }])), /bezier/)
  assert.match(err(batch(['keyframe.set', { ...c, prop: 'opacity', t: 0, value: 1 }])), /no keyframe/)
  assert.match(err(batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 1, extra: 1 }])), /./)
  assert.match(err(batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 1 }], ['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 1 }])), /already/)
  const withText = produce(p0, (d) => {
    d.arrangement.texts = [{ id: 'x1', name: 'T', kind: 'title', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [], perBlock: 2, gap: 0, style: {} as never, locked: true }]
    d.arrangement.layers = [{ id: 'l1', name: 'L', target: 'frame', start: 0, duration: 2, x: 0, y: 0, w: 1, h: 1 }]
  })
  assert.match(err(batch(['keyframe.add', { kind: 'text', id: 'x1', prop: 'x', t: 0, value: 0 }]), withText), /locked/)
  const p2 = run(withText, batch(['keyframe.add', { kind: 'layer', id: 'l1', prop: 'rotation', t: 0, value: 45 }]))
  assert.equal(p2.arrangement.layers![0].kf!.rotation![0].v, 45)
})

test('clip trim and split carry keyframes; duplicating copies them', () => {
  const p0 = project()
  const c = clipArgs(p0)
  const p1 = run(p0, batch(['keyframe.add', { ...c, prop: 'opacity', t: 0, value: 0 }], ['keyframe.add', { ...c, prop: 'opacity', t: 2, value: 1 }]))
  const trimmed = produce(p1, (d) => trimClipStart(d.arrangement.scenes[0].panels[0].clips[0], 1, 30, undefined))
  assert.deepEqual(clipOf(trimmed).kf!.opacity!.map((x) => [x.t, x.v]), [[0, 0.5], [1, 1]])
  const split = produce(p1, (d) => {
    splitClip(d.arrangement, allRefs(d.arrangement)[0], clipOf(p1).start + 1, 30, undefined)
  })
  const [a, b] = split.arrangement.scenes[0].panels[0].clips
  assert.deepEqual(a.kf!.opacity!.map((x) => x.t), [0, 2])
  assert.deepEqual(b.kf!.opacity!.map((x) => [x.t, x.v]), [[0, 0.5], [1, 1]])
  const dup = run(p1, batch(['clip.duplicate', { refs: [allRefs(p1.arrangement)[0]] }]))
  assert.deepEqual(dup.arrangement.scenes[0].panels[0].clips[1].kf, clipOf(p1).kf)
})

test('saving and loading: round trip, old projects unchanged, junk repaired', () => {
  const p0 = project()
  // An old project (no keyframes anywhere) loads byte-identical in this respect.
  const old = normalizeProject(JSON.parse(JSON.stringify(p0)))
  assert.equal(JSON.stringify(old.arrangement).includes('"kf"'), false)
  assert.equal(normalizeKeyframes(p0.arrangement), p0.arrangement)
  const c = clipArgs(p0)
  const p1 = run(p0, batch(['keyframe.add', { ...c, prop: 'scale', t: 0.5, value: 1.5, easing: 'inOut' }]))
  const loaded = normalizeProject(JSON.parse(JSON.stringify(p1)))
  assert.deepEqual(clipOf(loaded).kf, clipOf(p1).kf)
  // Hand-damaged data is repaired, not trusted.
  const bad = JSON.parse(JSON.stringify(p1)) as Project
  bad.arrangement.scenes[0].panels[0].clips[0].kf = { scale: [{ t: 3, v: 99, e: { k: 'bezier', b: [9, 9] } }, { t: 'a' }], nonsense: [] } as never
  const fixed = clipOf(normalizeProject(bad)).kf!
  assert.deepEqual(fixed.scale, [{ t: 3, v: 20, e: { k: 'linear' } }])
  assert.equal(Object.keys(fixed).length, 1)
})
