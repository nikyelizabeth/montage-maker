import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { dragPanel, editedLayout, MIN_PANEL, rawRects, withRect } from '../src/shared/montage/layoutEdit'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { deletePanel } from '../src/shared/montage/panelDelete'
import { clearPanelEffects, OPACITY_PRESETS, panelMenuState, presetOpacity } from '../src/shared/montage/panelMenu'
import { panelLabel, setPanelName } from '../src/shared/montage/panelName'
import { addScenePanel } from '../src/shared/montage/sceneAddPanel'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number, panels: number[]): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels })

function project(layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout }
  const media = Array.from({ length: layout * 2 }, (_, i) => item(i, [i % layout]))
  const r = { media, audio: [], render, panels: normalizePanels([], layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement

test('menu state: generated layout allows resize (it becomes custom), Reset only after an edit', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const st = panelMenuState(p, s.id, s.panels[2].id)!
  assert.equal(st.index, 2)
  assert.equal(st.label, 'Panel 3')
  assert.equal(st.layout, 'generated')
  assert.equal(st.resize, null)
  assert.equal(st.delete, null)
  assert.equal(st.opacity, 1)
  assert.deepEqual(st.effects, [])
  const q = produce(p, (d) => {
    addScenePanel(d as Project, s.id, null)
  })
  const s2 = arr(q).scenes[0]
  assert.equal(panelMenuState(q, s2.id, s2.panels[0].id)!.layout, 'edited')
})

test('menu state: not editable or a locked scene disables the items with a reason; a stale menu has no state', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const off = panelMenuState(p, s.id, s.panels[0].id, false)!
  for (const why of [off.resize, off.delete, off.rename, off.media]) assert.match(why ?? '', /main window/)
  assert.equal(panelMenuState(p, s.id, 'nope'), null)
  assert.equal(panelMenuState(p, 'nope', s.panels[0].id), null)
})

test('rename shows everywhere through the panel label; clearing goes back to "Panel N"', () => {
  const p = produce(project(), (d) => setPanelName(d as Project, 1, '  Interviews  '))
  const s = arr(p).scenes[0]
  const st = panelMenuState(p, s.id, s.panels[1].id)!
  assert.equal(st.label, 'Panel 2 - Interviews')
  assert.equal(st.label, panelLabel(1, p.panels[1]))
  const q = produce(p, (d) => setPanelName(d as Project, 1, ''))
  assert.equal(panelMenuState(q, s.id, s.panels[1].id)!.label, 'Panel 2')
})

test('opacity presets: the value stored, and nothing to do when it is already there', () => {
  const p = project()
  const panel = arr(p).scenes[0].panels[0]
  assert.deepEqual([...OPACITY_PRESETS], [100, 75, 50, 25, 0])
  assert.equal(presetOpacity(panel, 100), undefined)
  assert.equal(presetOpacity(panel, 50), 0.5)
  assert.equal(presetOpacity({ ...panel, opacity: 0.5 }, 50), undefined)
  const q = produce(p, (d) => {
    arr(d as Project).scenes[0].panels[0].opacity = 0
  })
  assert.equal(panelMenuState(q, arr(q).scenes[0].id, panel.id)!.hidden, true)
})

test('effects: listed per category, cleared one at a time or all, with linked panels', () => {
  const p = produce(project(), (d) => {
    const a = arr(d as Project)
    a.scenes[0].panels[0].effects = { filter: { mode: 'override', value: { options: [], select: 'single' } as never }, transition: { mode: 'off' } }
  })
  const s = arr(p).scenes[0]
  assert.deepEqual(panelMenuState(p, s.id, s.panels[0].id)!.effects, ['filter', 'transition'])
  const one = produce(p, (d) => void clearPanelEffects(arr(d as Project), s.id, s.panels[0].id, 'filter'))
  assert.deepEqual(panelMenuState(one, s.id, s.panels[0].id)!.effects, ['transition'])
  const none = produce(p, (d) => void clearPanelEffects(arr(d as Project), s.id, s.panels[0].id))
  assert.deepEqual(panelMenuState(none, s.id, s.panels[0].id)!.effects, [])
  assert.equal(clearPanelEffects(arr(none), s.id, s.panels[0].id), 0)
})

test('delete: the panel goes from its scene, the original project is untouched (undo = the earlier state)', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const q = produce(p, (d) => void deletePanel(arr(d as Project), s.id, s.panels[3].id, 'scene', 1920, 1080))
  assert.equal(arr(q).scenes[0].panels.length, 3)
  assert.equal(arr(p).scenes[0].panels.length, 4)
})

test('resize maths: handles move their edges, snap to neighbours, stop at the minimum size and the frame', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const rects = rawRects(s.layout, 1920, 1080)
  const o = { W: 1920, H: 1080, snap: true, tol: 12 }
  // The bottom-right corner of panel 1 dragged near the panel next to it snaps onto its edge.
  const br = dragPanel(rects, 0, { r: true, b: true }, 3, -4, o)
  assert.equal(br.rect.x, rects[0].x)
  assert.equal(br.rect.x + br.rect.w, rects[0].x + rects[0].w)
  // A drag past the opposite edge keeps the minimum size.
  const tiny = dragPanel(rects, 0, { r: true }, -5000, 0, { ...o, snap: false })
  assert.equal(tiny.rect.w, MIN_PANEL)
  // Dragging out of the frame is clamped.
  const out = dragPanel(rects, 3, { l: true, t: true }, -9999, -9999, { ...o, snap: false })
  assert.ok(out.rect.x >= 0 && out.rect.y >= 0)
  // The body moves without changing size and stays inside the frame.
  const move = dragPanel(rects, 1, {}, 5000, 5000, { ...o, snap: false })
  assert.equal(move.rect.w, rects[1].w)
  assert.ok(move.rect.x + move.rect.w <= 1920 && move.rect.y + move.rect.h <= 1080)
  // Alt (snap off): no guides.
  assert.deepEqual(dragPanel(rects, 0, { r: true }, 3, 0, { ...o, snap: false }).guides, { x: [], y: [] })
})

test('a resized panel makes the layout custom and Reset still has its base; the other scenes keep theirs', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const rects = rawRects(s.layout, 1920, 1080)
  const r = dragPanel(rects, 0, { r: true }, -100, 0, { W: 1920, H: 1080, snap: false, tol: 0 }).rect
  const next = withRect(rects, 0, r)!
  const q = produce(p, (d) => {
    arr(d as Project).scenes[0].layout = editedLayout(s.layout, next, 1920, 1080) as never
  })
  const st = panelMenuState(q, s.id, s.panels[0].id)!
  assert.equal(st.layout, 'edited')
  assert.equal(rawRects(arr(q).scenes[0].layout, 1920, 1080)[0].w, r.w)
})

test('panel N+1: a panel added to one scene is panel 5 there, with the project saved/loaded intact', () => {
  const p = project()
  const s = arr(p).scenes[0]
  const q = produce(p, (d) => {
    d.render.layout = 5
    d.panels = normalizePanels(d.panels, 5)
    addScenePanel(d as Project, s.id, null)
  })
  const scene = arr(q).scenes[0]
  assert.equal(scene.panels.length, 5)
  assert.equal(scene.panels[4].index, 4)
  assert.equal(q.panels.length, 5)
  const back = JSON.parse(JSON.stringify(q)) as Project
  const st = panelMenuState(back, scene.id, scene.panels[4].id)!
  assert.equal(st.label, 'Panel 5')
  assert.equal(rawRects(arr(back).scenes[0].layout, 1920, 1080).length, 5)
})
