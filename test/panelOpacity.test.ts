import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import { plainStack } from '../src/main/graphs'
import * as store from '../src/renderer/src/store/project'
import { deleteScenePanel, setPanelOpacity } from '../src/renderer/src/store/panelEdits'
import { panelProject } from '../src/shared/exportFormats'
import { setPanelLink } from '../src/shared/montage/effects'
import { generateArrangement, montageTimeline, sceneTimeline } from '../src/shared/montage/generate'
import { rawRects } from '../src/shared/montage/layoutEdit'
import { panelRects } from '../src/shared/montage/layouts'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement, Layer, TextScript } from '../src/shared/montage/model'
import { deletePanel, describeDelete, planPanelDelete, sharingScenes } from '../src/shared/montage/panelDelete'
import { alpha8, blendChannel, cleanOpacity, ffOpacity, isHidden, isSeeThrough, opacityOf, shownAlpha, shownLanes, shownPanelCount } from '../src/shared/montage/panelOpacity'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type Layout, type MediaItem, type Project } from '../src/shared/types'

const W = 1920
const H = 1080

const item = (id: string): MediaItem => ({ id, path: `C:/lib/${id}.jpg`, name: id, kind: 'image', naturalDuration: null, width: 1920, height: 1080, durationOverride: 2, filter: 'inherit', panels: [] })

/** A fixed-layout montage of shared 2-second photos (one scene). */
function project(layout: Layout = 4, n = 8): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout, panelTiming: 'independent' as const }
  const r = { media: Array.from({ length: n }, (_, i) => item(`m${i}`)), audio: [], render, panels: normalizePanels([], layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

/** Several 4-second scenes of two panels, all with the same layout. */
function scenes(n = 12): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: Array.from({ length: n }, (_, i) => item(`m${i}`)), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

const panelText = (scene: string, panel: number, id: string): TextScript =>
  ({ id, name: id, kind: 'title', target: 'panel', scene, panel, start: 0, x: 0.1, y: 0.1, w: 0.5, h: 0.2, blocks: [{ id: `${id}b`, text: 'Hi' }], perBlock: 2, gap: 0, style: { font: 'sans-serif', weight: 400, size: 40, color: '#ffffff', align: 'center', valign: 'middle', lineHeight: 1.2 } }) as TextScript

test('opacity maths: the 8-bit alpha both preview and export blend with', () => {
  assert.equal(alpha8(1), 255)
  assert.equal(alpha8(0), 0)
  assert.equal(alpha8(0.5), 128)
  assert.equal(alpha8(2), 255)
  assert.equal(alpha8(-1), 0)
  assert.equal(shownAlpha(0.5), 128 / 255)
  // panel over behind: (a·panel + (255 − a)·behind) / 255, rounded
  assert.equal(blendChannel(200, 100, 1), 200)
  assert.equal(blendChannel(200, 100, 0), 100)
  assert.equal(blendChannel(200, 100, 0.5), Math.round((128 * 200 + 127 * 100) / 255))
  assert.equal(blendChannel(255, 0, 0.5), 128)
  assert.equal(blendChannel(0, 255, 0.25), Math.round((191 * 255) / 255))
  for (let o = 0; o <= 1; o += 0.05) {
    const v = blendChannel(240, 16, o)
    assert.ok(v >= 16 && v <= 240)
    // The preview's canvas formula with the same alpha gives the same value.
    assert.ok(Math.abs(v - (shownAlpha(o) * 240 + (1 - shownAlpha(o)) * 16)) <= 0.5 + 1e-9)
  }
  assert.equal(ffOpacity(undefined), '')
  assert.equal(ffOpacity(1), '')
  assert.equal(ffOpacity(0.5), ',format=yuva420p,lut=a=128')
  assert.equal(ffOpacity(0.999), '')
  assert.ok(isHidden({ opacity: 0 }) && isHidden({ opacity: 0.001 }))
  assert.ok(!isHidden({}) && !isSeeThrough({}) && isSeeThrough({ opacity: 0.5 }))
})

test('FFmpeg blends a see-through panel as blendChannel says (the export compose chain)', () => {
  const bg = [32, 64, 96]
  const fg = [224, 192, 160]
  const hex = (c: number[]): string => '0x' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
  for (const op of [0.5, 0.25, 0.8]) {
    // As `sceneGraphRaw`: the lane's chain ends with `ffOpacity`, then it is overlaid on the scene's background.
    const graph = `[1:v]format=yuv420p,trim=start_frame=0,setpts=PTS-STARTPTS${ffOpacity(op)}[p];[0:v]format=yuv420p[b0];[b0][p]overlay=x=16:y=16:eof_action=pass:repeatlast=0[o];[o]format=yuv420p,setsar=1,format=rgb24[v]`
    const r = spawnSync(
      ffmpegPath as unknown as string,
      ['-v', 'error', '-f', 'lavfi', '-i', `color=c=${hex(bg)}:s=64x64:r=30`, '-f', 'lavfi', '-i', `color=c=${hex(fg)}:s=32x32:r=30`, '-filter_complex', graph, '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'],
      { maxBuffer: 1 << 24 }
    )
    assert.equal(r.status, 0, r.stderr?.toString())
    const px = (x: number, y: number): number[] => Array.from(r.stdout.subarray((y * 64 + x) * 3, (y * 64 + x) * 3 + 3))
    const want = fg.map((f, i) => blendChannel(f, bg[i], op))
    const got = px(32, 32)
    // Colour conversion through 4:2:0 YUV and back costs a few levels; the blend itself is exact.
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i] - want[i]) <= 3, `opacity ${op}: got ${got} want ${want}`)
    const behind = px(4, 4)
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(behind[i] - bg[i]) <= 3)
  }
})

test('opacity normalises: missing is 1, numbers are clamped, junk is dropped, the file stays version 4', () => {
  assert.equal(opacityOf(undefined), 1)
  assert.equal(opacityOf({}), 1)
  assert.equal(opacityOf({ opacity: 1.7 }), 1)
  assert.equal(opacityOf({ opacity: -3 }), 0)
  assert.equal(opacityOf({ opacity: Number.NaN }), 1)
  assert.equal(cleanOpacity(0.4), 0.4)
  assert.equal(cleanOpacity(1), undefined)
  assert.equal(cleanOpacity('0.4'), undefined)
  const p = project(4)
  const a = clone(p.arrangement)
  const ps = a.scenes[0].panels as unknown as Record<string, unknown>[]
  ps[0].opacity = 0.25
  ps[1].opacity = 7
  ps[2].opacity = 'half'
  const raw = clone({ ...p, arrangement: a })
  const n = normalizeProject(raw)
  assert.equal(n.version, 4)
  const out = n.arrangement.scenes[0].panels
  assert.equal(out[0].opacity, 0.25)
  assert.ok(!('opacity' in out[1]) && !('opacity' in out[2]) && !('opacity' in out[3]))
  // Round trip: saved and read again, nothing changes.
  const again = normalizeProject(clone(n))
  assert.deepEqual(again.arrangement, n.arrangement)
  // A project without opacities keeps its arrangement object as it was.
  const plain = normalizeProject(clone(p))
  assert.deepEqual(plain.arrangement.scenes[0].panels, p.arrangement.scenes[0].panels)
})

test('the export leaves hidden panels out, keeps a mirror of one showing its clips, and blends see-through ones', () => {
  const p = project(4)
  const a = clone(p.arrangement)
  const ps = a.scenes[0].panels
  ps[1].opacity = 0
  ps[2].opacity = 0.5
  ps[3].mirrorOf = 1
  ps[3].clips = []
  const tl = sceneTimeline(a, p.media, 0)
  assert.equal(tl.lanes[1].opacity, 0)
  assert.equal(tl.lanes[2].opacity, 0.5)
  assert.equal(tl.lanes[0].opacity, undefined)
  const rects = panelRects(a.scenes[0].layout, W, H)
  const shown = shownLanes(tl.lanes, rects)
  assert.deepEqual(
    shown.lanes.map((l) => l.panel),
    [0, 2, 3]
  )
  assert.deepEqual(shown.rects, [rects[0], rects[2], rects[3]])
  // The mirror of the hidden panel gets that panel's clips as its own stream.
  assert.equal(shown.lanes[2].mirrorOf, null)
  assert.equal(shown.lanes[2].clips, tl.lanes[1].clips)
  assert.equal(shownPanelCount(a.scenes[0].panels), 3)
  // Nothing hidden: the very same lanes and rectangles (cache keys don't move).
  const none = sceneTimeline(p.arrangement, p.media, 0)
  const same = shownLanes(none.lanes, rects)
  assert.equal(same.lanes, none.lanes)
  assert.equal(same.rects, rects)
})

test('a grid with a hidden or see-through panel is composed panel by panel, never packed by xstack', () => {
  const p = project(4)
  const a = clone(p.arrangement)
  const s = a.scenes[0]
  const rects = panelRects(s.layout, W, H)
  const plan = (): boolean => {
    const shown = shownLanes(sceneTimeline(a, p.media, 0).lanes, rects)
    return plainStack({ mediaBackground: false, plainGrid: true, background: '#000000', rects: shown.rects, lanes: shown.lanes, panels: s.panels.length })
  }
  assert.equal(plan(), true)
  s.panels[0].opacity = 0
  // Without the hidden panel xstack would centre the other three; the overlay path keeps their cells.
  assert.equal(plan(), false)
  s.panels[0].opacity = 0.5
  assert.equal(plan(), false)
  // Every panel hidden: nothing is decoded (the scene is its background, like a title card).
  for (const x of s.panels) x.opacity = 0
  assert.deepEqual(shownLanes(sceneTimeline(a, p.media, 0).lanes, rects).lanes, [])
  assert.equal(shownPanelCount(s.panels), 0)
})

test('a panel file shows its panel fully, whatever its opacity in the montage', () => {
  const p = project(2)
  const a = clone(p.arrangement)
  a.scenes[0].panels[1].opacity = 0
  const out = panelProject({ ...p, arrangement: a }, { panel: 1, sound: 'both', overlays: true } as Parameters<typeof panelProject>[1])
  const panel = out.arrangement.scenes[0].panels[0]
  assert.equal(opacityOf(panel), 1)
  assert.equal(sceneTimeline(out.arrangement, out.media, 0).lanes[0].opacity, undefined)
})

test('linking panels shares their opacity', () => {
  const p = scenes()
  const a = clone(p.arrangement)
  a.scenes[0].panels[0].opacity = 0.3
  setPanelLink(
    a,
    a.scenes.map((s) => ({ scene: s.id, panel: s.panels[0].id })),
    'L'
  )
  assert.ok(a.scenes.every((s) => s.panels[0].opacity === 0.3))
})

test('deleting a panel of a built-in grid keeps the others exactly where they were', () => {
  const p = project(4)
  const a = clone(p.arrangement)
  const s = a.scenes[0]
  const before = rawRects(s.layout, W, H)
  const ids = s.panels.map((x) => x.id)
  const keep = clone(s.panels[2])
  const duration = a.duration
  a.texts = [panelText(s.id, 1, 't1'), panelText(s.id, 2, 't2')]
  a.layers = [{ id: 'l1', target: 'clip', clip: s.panels[1].clips[0].id } as Layer, { id: 'l2', target: 'panel', scene: s.id, panel: 1 } as Layer, { id: 'l3', target: 'frame' } as Layer]
  s.panels[3].mirrorOf = 1
  const plan = planPanelDelete(a, s.id, ids[1], 'scene')!
  assert.equal(plan.targets.length, 1)
  assert.equal(plan.texts, 1)
  assert.equal(plan.overlays, 2)
  assert.equal(plan.mirrors, 1)
  assert.ok(plan.clips > 0)
  const words = describeDelete(plan, 2).join(' ')
  assert.match(words, /Panel 2 goes from this scene/)
  assert.match(words, /1 text/)
  assert.match(words, /mirror panel/)
  assert.match(words, /not touched/)
  const done = deletePanel(a, s.id, ids[1], 'scene', W, H)
  assert.ok(done)
  assert.deepEqual(
    s.panels.map((x) => x.index),
    [0, 2, 3]
  )
  assert.equal(s.layout.kind, 'custom')
  assert.deepEqual(rawRects(s.layout, W, H), [before[0], before[2], before[3]])
  assert.deepEqual(s.panels[1], keep)
  // The mirror of the deleted panel is now an empty panel in its place.
  assert.equal(s.panels[2].mirrorOf, null)
  assert.deepEqual(s.panels[2].clips, [])
  assert.deepEqual(
    a.texts?.map((t) => t.id),
    ['t2']
  )
  assert.deepEqual(
    a.layers?.map((l) => l.id),
    ['l3']
  )
  assert.ok(s.fixed && a.edited)
  assert.equal(a.duration, duration)
  // The overview timeline keeps lane i for panel i (lane 1 is empty here).
  const tl = montageTimeline(a, p.media)
  assert.equal(tl.lanes.length, 4)
  assert.equal(tl.lanes[1].clips.length, 0)
  assert.ok(tl.lanes[2].clips.length > 0)
  // The export composes the remaining panels at their own rectangles.
  const lanes = sceneTimeline(a, p.media, 0).lanes
  assert.deepEqual(
    lanes.map((l) => l.panel),
    [0, 2, 3]
  )
})

test('deleting the last panel leaves a scene of background only', () => {
  const p = project(2)
  const a = clone(p.arrangement)
  const s = a.scenes[0]
  deletePanel(a, s.id, s.panels[0].id, 'scene', W, H)
  const plan = planPanelDelete(a, s.id, s.panels[0].id, 'scene')!
  assert.equal(plan.emptied, 1)
  deletePanel(a, s.id, s.panels[0].id, 'scene', W, H)
  assert.equal(s.panels.length, 0)
  assert.deepEqual(s.layout, { kind: 'custom', rects: [] })
  assert.equal(planPanelDelete(a, s.id, 'nope', 'scene'), null)
})

test('"every scene that uses this layout" deletes the panel in the same place of each', () => {
  const p = scenes()
  const a = clone(p.arrangement)
  assert.ok(a.scenes.length > 2)
  const first = a.scenes[0]
  const others = sharingScenes(a, first.id)
  assert.equal(others.length, a.scenes.length - 1)
  const done = deletePanel(a, first.id, first.panels[1].id, 'layout', W, H)!
  assert.equal(done.targets.length, a.scenes.length)
  for (const s of a.scenes) {
    assert.deepEqual(
      s.panels.map((x) => x.index),
      [0]
    )
    assert.equal(s.layout.kind, 'custom')
  }
  // This scene only: the others keep both panels.
  const b = clone(p.arrangement)
  deletePanel(b, b.scenes[0].id, b.scenes[0].panels[1].id, 'scene', W, H)
  assert.equal(b.scenes[0].panels.length, 1)
  assert.ok(b.scenes.slice(1).every((s) => s.panels.length === 2))
})

test('opacity and delete are one undo step each; a slider drag is one step', () => {
  store.load(project(4), null)
  const scene = (): Arrangement['scenes'][number] => store.getState().project.arrangement.scenes[0]
  const id = scene().panels[1].id
  for (const v of [0.9, 0.7, 0.5]) setPanelOpacity(scene().id, id, v, { coalesce: 'drag-1', sticky: true })
  assert.equal(scene().panels[1].opacity, 0.5)
  store.undo()
  assert.equal(scene().panels[1].opacity, undefined)
  store.redo()
  assert.equal(scene().panels[1].opacity, 0.5)
  setPanelOpacity(scene().id, id, 0, { label: 'Hide panel 2', mute: true })
  assert.equal(scene().panels[1].opacity, 0)
  assert.equal(store.getState().project.panels[1].mute, true)
  store.undo()
  assert.equal(scene().panels[1].opacity, 0.5)
  assert.ok(!store.getState().project.panels[1].mute)
  setPanelOpacity(scene().id, id, 1)
  assert.ok(!('opacity' in scene().panels[1]))
  const n = scene().panels.length
  deleteScenePanel(scene().id, id, 'scene', 2)
  assert.equal(scene().panels.length, n - 1)
  assert.equal(store.getState().undoLabel, 'Delete panel 2')
  store.undo()
  assert.equal(scene().panels.length, n)
  assert.equal(scene().layout.kind, 'auto-grid')
  store.redo()
  assert.equal(scene().panels.length, n - 1)
})
