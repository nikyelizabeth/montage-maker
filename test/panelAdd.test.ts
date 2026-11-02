import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { addFilesToPanel, movePanelMedia, panelAddKey, rebuildPanelNow, removePanelItems } from '../src/renderer/src/store/panelMedia'
import { generateArrangement, needsRegenerate } from '../src/shared/montage/generate'
import { addToPanel, arrangementCurrent, panelAddRefusal, panelItems, rebuildPanel } from '../src/shared/montage/panelAdd'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type Layout, type MediaItem, type PanelConfig, type Project } from '../src/shared/types'

const item = (id: string, panels: number[] = []): MediaItem => ({
  id,
  path: `C:/lib/${id}.jpg`,
  name: id,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: 2,
  filter: 'inherit',
  panels
})

/** A fixed two-panel montage of `n` shared 2-second photos. */
function project(n = 8, layout: Layout = 2, panels: Partial<PanelConfig>[] = []): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout, panelTiming: 'independent' as const }
  const r = { media: Array.from({ length: n }, (_, i) => item(`m${i}`)), audio: [], render, panels: normalizePanels(panels as PanelConfig[], layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const sources = (p: Project, panel: number): (string | null)[] => p.arrangement.scenes[0].panels[panel].clips.map((c) => c.sourceId)
const now = (): Project => store.getState().project

test('files added to a panel join its pool without reshuffling what is placed', () => {
  store.load(project(), null)
  const before = now().arrangement
  addFilesToPanel({ panel: 1, ids: ['m0', 'm2'], added: [item('new1'), item('new2')], mode: 'assigned', rebuild: false })
  const p = now()
  assert.deepEqual(p.arrangement.scenes, before.scenes, 'existing arrangement unchanged')
  assert.equal(p.arrangement.edited, false)
  assert.ok(arrangementCurrent(p), 'the arrangement adopts the new recipe, so nothing regenerates it')
  assert.equal(needsRegenerate(p.arrangement, p), false)
  assert.equal(p.panels[1].source, 'assigned')
  assert.deepEqual(panelItems(p.media, 1).map((m) => m.id), ['m0', 'm2', 'new1', 'new2'])
  // The new items are project media now.
  assert.equal(p.media.length, 10)
  // One undo step takes it all back.
  store.undo()
  assert.equal(now().media.length, 8)
  assert.equal(now().panels[1].source, 'auto')
  assert.deepEqual(now().arrangement.scenes, before.scenes)
})

test('"Rebuild this panel now" remakes only that panel from its files, as one undo step', () => {
  store.load(project(), null)
  const before = now().arrangement
  const p0 = sources(now(), 0)
  const len1 = before.scenes[0].panels[1].length
  addFilesToPanel({ panel: 1, ids: [], added: [item('new1'), item('new2')], mode: 'assigned', rebuild: true })
  const p = now()
  assert.deepEqual(sources(p, 0), p0, 'other panels keep their clips')
  const s1 = sources(p, 1)
  assert.ok(s1.length > 0)
  assert.ok(s1.every((s) => s === 'new1' || s === 'new2'), `panel 2 plays only its files: ${s1.join(',')}`)
  assert.ok(s1.includes('new1') && s1.includes('new2'))
  const lane = p.arrangement.scenes[0].panels[1]
  assert.ok(Math.abs(lane.length - len1) < 1e-9 && Math.abs(lane.clips.reduce((n, c) => n + c.duration, 0) - len1) < 1e-6, 'panel keeps its length')
  assert.equal(p.arrangement.duration, before.duration)
  assert.equal(store.getState().undoLabel, 'Add files to panel 2')
  store.undo()
  assert.deepEqual(now().arrangement.scenes, before.scenes)
  assert.equal(now().media.length, 8)
})

test('"prefer" keeps the panel on Auto; the files still always play there', () => {
  const p = project()
  addToPanel(p, { panel: 0, ids: ['m3'], added: [], mode: 'prefer' })
  assert.equal(p.panels[0].source, 'auto')
  assert.deepEqual(p.media.find((m) => m.id === 'm3')!.panels, [0])
  const next = rebuildPanel(p, 0)!
  assert.ok(next.scenes[0].panels[0].clips.some((c) => c.sourceId === 'm3'))
})

test('a later regeneration (or a stretched scene) draws on the added files', () => {
  store.load(project(), null)
  addFilesToPanel({ panel: 1, ids: [], added: [item('new1')], mode: 'assigned', rebuild: false })
  assert.ok(!sources(now(), 1).includes('new1'))
  store.regenerate('Rebuild timeline')
  assert.deepEqual([...new Set(sources(now(), 1))], ['new1'])
})

test('hand-edited arrangements stay as they are and stay edited', () => {
  const p = project()
  p.arrangement = { ...p.arrangement, edited: true }
  store.load(p, null)
  const before = now().arrangement
  addFilesToPanel({ panel: 0, ids: [], added: [item('x')], mode: 'assigned', rebuild: false })
  assert.equal(now().arrangement, before)
  rebuildPanelNow(0)
  assert.deepEqual([...new Set(sources(now(), 0))], ['x'])
  assert.equal(now().arrangement.edited, true)
  assert.deepEqual(sources(now(), 1), before.scenes[0].panels[1].clips.map((c) => c.sourceId))
})

test('a panel’s list: remove and reorder without reshuffling', () => {
  store.load(project(6), null)
  const before = now().arrangement
  addFilesToPanel({ panel: 1, ids: ['m1', 'm3', 'm5'], added: [], mode: 'assigned', rebuild: false })
  movePanelMedia(1, 'm5', -1)
  assert.deepEqual(panelItems(now().media, 1).map((m) => m.id), ['m1', 'm5', 'm3'])
  movePanelMedia(1, 'm1', -1) // already first: nothing happens
  assert.deepEqual(panelItems(now().media, 1).map((m) => m.id), ['m1', 'm5', 'm3'])
  removePanelItems(1, ['m1'])
  assert.deepEqual(panelItems(now().media, 1).map((m) => m.id), ['m5', 'm3'])
  assert.deepEqual(now().arrangement.scenes, before.scenes)
  rebuildPanelNow(1)
  assert.deepEqual(sources(now(), 1).slice(0, 2), ['m5', 'm3'], 'rebuild plays them in list order')
})

test('steps of one add from disk merge into one undo step', () => {
  store.load(project(), null)
  const key = panelAddKey(1)
  addFilesToPanel({ panel: 1, ids: ['m0'], added: [], mode: 'assigned', rebuild: false }, key)
  addFilesToPanel({ panel: 1, ids: [], added: [item('d1')], mode: 'assigned', rebuild: false }, key)
  addFilesToPanel({ panel: 1, ids: [], added: [item('d2')], mode: 'assigned', rebuild: false }, key)
  rebuildPanelNow(1, key)
  store.undo()
  assert.equal(now().media.length, 8)
  assert.equal(store.getState().undoLabel, null)
})

test('mirror panels and automatic layouts refuse, with a reason', () => {
  const m = project(4, 2, [{}, { source: 'mirror', mirrorOf: 0 }])
  assert.match(panelAddRefusal(m, 1)!, /mirrors panel 1/)
  assert.equal(panelAddRefusal(m, 0), null)
  assert.match(panelAddRefusal(m, 2)!, /isn’t in the current layout/)
  const auto = project()
  auto.render = { ...auto.render, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true } }
  assert.match(panelAddRefusal(auto, 0)!, /Automatic layouts/)
  assert.equal(rebuildPanel(m, 1), null)
})
