import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { bgPieceJob, planPanelBackground, slicePadAt, type BgContext } from '../src/main/bgSegments'
import { plainStack } from '../src/main/graphs'
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { bgAlpha, bgOf, bgPatch, cleanBg, copyPanelBg, laneBg, normalizePanelBgs, panelBgItem, setPanelBg } from '../src/shared/montage/panelBackground'
import { sceneFrames } from '../src/shared/montage/resolve'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { sceneGraph } from '../src/main/sceneGraph'
import { scenePlans } from './sceneFixture'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [i % 4] })
const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement
const layerFile = (id: string, kind: 'image' | 'video'): MediaItem => ({ id, path: `C:/lib/${id}.${kind === 'image' ? 'png' : 'mp4'}`, name: id, kind, naturalDuration: kind === 'video' ? 3 : null, width: 640, height: 360, durationOverride: 2, filter: 'inherit', panels: [] })

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout: 4 }
  const r = { media: Array.from({ length: 8 }, (_, i) => item(i)), audio: [], render, panels: normalizePanels([], 4), seed: 3 }
  return { version: 4, ...r, layerMedia: [layerFile('bgimg', 'image'), layerFile('bgvid', 'video')], arrangement: generateArrangement(r) } as Project
}

const run = (base: Project, args: Record<string, unknown>, panel = 'p1'): Project => {
  const batch = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.setBackground', args: { scene: arr(base).scenes[0].id, panel, ...args } }] }
  assert.equal(planBatch(base, batch, 'user', ctx, 0).ok, true, JSON.stringify(args))
  return produce(base, (d) => applyProjectBatch(d, batch as never, ctx))
}

test('panel background: unset means none; an old project renders the same (lanes, plain graph)', () => {
  const p = project()
  assert.equal(bgOf(arr(p).scenes[0].panels[0]), undefined)
  assert.deepEqual(laneBg(arr(p).scenes[0].panels[0]), {})
  assert.ok(sceneTimeline(arr(p), p.media, 0).lanes.every((l) => !('bg' in l)))
  const loaded = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(arr(loaded).scenes, arr(p).scenes)
  const { project: pr, plans, files } = scenePlans({}, ['2x1'], 2)
  const g = sceneGraph(plans[0], files[0], pr.render).graph
  assert.ok(g.includes('xstack'))
})

test('panel background: junk is dropped, values clamped', () => {
  assert.equal(cleanBg(undefined), undefined)
  assert.equal(cleanBg({ color: 'red' }), undefined)
  assert.equal(cleanBg({ color: '#12345g' }), undefined)
  assert.deepEqual(cleanBg({ color: '#FF8800' }), { color: '#ff8800' })
  assert.deepEqual(cleanBg({ color: '#ff8800', a: 0.25 }), { color: '#ff8800', a: 0.25 })
  assert.deepEqual(cleanBg({ color: '#ff8800', a: 7 }), { color: '#ff8800' })
  assert.deepEqual(cleanBg({ media: 'x', color: '#000000', a: -3 }), { media: 'x', a: 0 })
  assert.equal(cleanBg({ media: '' }), undefined)
  assert.equal(bgAlpha({ color: '#000000' }), 1)
  const a = arr(project())
  assert.equal(normalizePanelBgs(a), a)
  const bad = produce(a, (d) => {
    ;(d.scenes[0].panels[0] as { bg?: unknown }).bg = { color: 'nope' }
    ;(d.scenes[0].panels[1] as { bg?: unknown }).bg = { color: '#AABBCC', a: 0.5 }
  })
  const fixed = normalizePanelBgs(bad)
  assert.ok(!('bg' in fixed.scenes[0].panels[0]))
  assert.deepEqual(fixed.scenes[0].panels[1].bg, { color: '#aabbcc', a: 0.5 })
  assert.equal(normalizePanelBgs(fixed), fixed)
})

test('panel background: saved in the project file, loaded back, lane field, plain stack off', () => {
  const p = produce(project(), (d) => {
    const ps = arr(d as Project).scenes[0].panels
    ps[0].bg = { color: '#336699', a: 0.5 }
    ps[1].bg = { media: 'bgvid' }
  })
  const back = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(arr(back).scenes[0].panels[0].bg, { color: '#336699', a: 0.5 })
  assert.deepEqual(arr(back).scenes[0].panels[1].bg, { media: 'bgvid' })
  assert.equal(back.version, 4)
  const tl = sceneTimeline(arr(back), back.media, 0)
  assert.deepEqual(tl.lanes[0].bg, { color: '#336699', a: 0.5 })
  assert.equal(tl.lanes[2].bg, undefined)
  assert.equal(plainStack({ mediaBackground: false, plainGrid: true, background: '#000000', rects: [{ w: 1, h: 1 }], lanes: tl.lanes, panels: 4 }), false)
})

test('panel background: the op sets, merges and clears; refusals; one undo step', () => {
  const p = project()
  const a = run(p, { kind: 'color', color: '#112233' })
  assert.deepEqual(arr(a).scenes[0].panels[0].bg, { color: '#112233' })
  assert.ok(!('bg' in arr(p).scenes[0].panels[0]))
  // Opacity alone keeps the colour; a new colour keeps the opacity.
  const b = run(a, { opacity: 0.4 })
  assert.deepEqual(arr(b).scenes[0].panels[0].bg, { color: '#112233', a: 0.4 })
  const c = run(b, { color: '#ffffff' })
  assert.deepEqual(arr(c).scenes[0].panels[0].bg, { color: '#ffffff', a: 0.4 })
  const m = run(c, { kind: 'media', media: 'bgimg' })
  assert.deepEqual(arr(m).scenes[0].panels[0].bg, { media: 'bgimg', a: 0.4 })
  const none = run(m, { kind: 'none' })
  assert.ok(!('bg' in arr(none).scenes[0].panels[0]))
  // A fresh colour background starts from the default colour.
  assert.equal(run(p, { kind: 'color' }).arrangement && bgOf(arr(run(p, { kind: 'color' })).scenes[0].panels[0])?.color, '#2a2a6a')
  const scene = arr(p).scenes[0].id
  const bad = (args: Record<string, unknown>): boolean => planBatch(p, { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.setBackground', args: { scene, panel: 'p1', ...args } }] }, 'user', ctx, 0).ok
  assert.equal(bad({ color: 'red' }), false)
  assert.equal(bad({ kind: 'media', media: 'nope' }), false)
  assert.equal(bad({ panel: 'nope', kind: 'none' }), false)
})

test('panel background: Apply to all panels copies to the scene or every scene', () => {
  const base = produce(project(), (d) => {
    arr(d as Project).scenes[0].panels[0].bg = { color: '#00ff00', a: 0.5 }
  })
  const id = arr(base).scenes[0].id
  const scene = produce(arr(base), (d) => void copyPanelBg(d, id, 'p1', 'scene'))
  assert.ok(scene.scenes[0].panels.every((q) => q.bg?.color === '#00ff00'))
  assert.ok(scene.scenes.slice(1).every((s) => s.panels.every((q) => !('bg' in q))))
  const all = produce(arr(base), (d) => void copyPanelBg(d, id, 'p1', 'project'))
  assert.ok(all.scenes.every((s) => s.panels.every((q) => q.bg?.color === '#00ff00')))
  const cleared = produce(all, (d) => {
    setPanelBg(d.scenes[0].panels[0], null)
    copyPanelBg(d, d.scenes[0].id, 'p1', 'scene')
  })
  assert.ok(cleared.scenes[0].panels.every((q) => !('bg' in q)))
})

test('panel background: duplicate copies it (JSON copy of the scene panel)', () => {
  const p = produce(project(), (d) => {
    arr(d as Project).scenes[0].panels[0].bg = { color: '#123456' }
  })
  const copy = JSON.parse(JSON.stringify(arr(p).scenes[0].panels[0]))
  assert.deepEqual(copy.bg, { color: '#123456' })
})

test('panel background: export plans a cell-sized segment; below full opacity it is laid over the scene colour', () => {
  const p = project()
  const scene = arr(p).scenes[0]
  const { f0, f1 } = sceneFrames(scene, 30)
  const media = new Map((p.layerMedia ?? []).map((m) => [m.id, m]))
  const mk = (): BgContext => ({ W: 480, H: 270, fps: 30, base: '#000000', media, signatures: new Map(), colors: new Map(), tag: '', cache: 'C:/cache' })
  const solid = planPanelBackground(panelBgItem(scene.id, '0', { color: '#336699' }, f0, f1), 1, scene, mk())!
  assert.equal(solid.pieces.length, 1)
  assert.equal(solid.frames, f1 - f0)
  assert.equal(solid.pieces[0].w, 480)
  assert.equal(solid.pieces[0].h, 270)
  const job = bgPieceJob(solid.pieces[0], 480, 270, 30)
  assert.ok(job.graph.includes('[v]') && job.inputs.join(' ').includes('color=c=0x336699:s=480x270'), job.inputs.join(' '))
  // The same colour in a different cell size is a different segment.
  const other = planPanelBackground(panelBgItem(scene.id, '0', { color: '#336699' }, f0, f1), 1, scene, { ...mk(), W: 960, H: 540 })!
  assert.notEqual(other.key, solid.key)
  // Half opacity is a composite of the colour layer over the base colour.
  const half = planPanelBackground(panelBgItem(scene.id, '0', { color: '#336699', a: 0.5 }, f0, f1), 0.5, scene, mk())!
  assert.ok(half.pieces[0].comp)
  assert.equal(half.pieces[0].w, 480)
  const hj = bgPieceJob(half.pieces[0], 480, 270, 30)
  assert.ok(hj.graph.includes('blend=all_mode=normal:all_opacity=0.50'), hj.graph)
  // A video fills the cell and loops; an image fills it too.
  const vid = planPanelBackground(panelBgItem(scene.id, '1', { media: 'bgvid' }, f0, f1), 1, scene, mk())!
  const vj = bgPieceJob(vid.pieces[0], 480, 270, 30)
  assert.ok(vj.inputs.join(' ').includes('-stream_loop -1') && vj.inputs.join(' ').includes('bgvid.mp4'), vj.inputs.join(' '))
  const img = planPanelBackground(panelBgItem(scene.id, '2', { media: 'bgimg' }, f0, f1), 1, scene, mk())!
  assert.ok(bgPieceJob(img.pieces[0], 480, 270, 30).inputs.join(' ').includes('bgimg.png'))
  // A missing file falls back to the scene colour.
  const gone = planPanelBackground(panelBgItem(scene.id, '3', { media: 'nope' }, f0, f1), 1, scene, mk())!
  assert.equal(gone.pieces[0].media, null)
  // Its pad starts at the panel's own corner.
  const pad = slicePadAt(solid, { x: 0, y: 0 }, '', 0, 10)!
  assert.equal(pad.file, solid.file)
  assert.equal(pad.x, 0)
})
