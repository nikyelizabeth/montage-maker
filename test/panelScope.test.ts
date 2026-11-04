import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { clearPanelPool, setPanelPoolNow } from '../src/renderer/src/store/panelMedia'
import { applyDropScope } from '../src/renderer/src/store/panelDropScope'
import { generateArrangement } from '../src/shared/montage/generate'
import { panelItems } from '../src/shared/montage/panelAdd'
import { defaultDropScope, dropChoices, poolSummary, scopeRefusal } from '../src/shared/montage/panelScope'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type PanelConfig, type Project } from '../src/shared/types'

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

function project(n = 8): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout: 2 as const, panelTiming: 'independent' as const }
  const r = { media: Array.from({ length: n }, (_, i) => item(`m${i}`)), audio: [], render, panels: normalizePanels([] as PanelConfig[], 2), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const now = (): Project => store.getState().project
const lane = (p: Project, i: number) => p.arrangement.scenes[0].panels[i]
const target = (p: Project, i: number, clipIndex = 1) => {
  const l = lane(p, i)
  return { scene: p.arrangement.scenes[0].id, lane: l.id, laneIndex: i, clip: l.clips[clipIndex].id }
}

test('drop chooser defaults: clip on a clip, whole panel on a row header, the last choice after that', () => {
  assert.equal(defaultDropScope('clip'), 'clip')
  assert.equal(defaultDropScope('row'), 'panel')
  assert.equal(defaultDropScope('clip', 'scene'), 'scene')
  assert.deepEqual(dropChoices('row'), ['panel', 'clip', 'scene'])
  assert.deepEqual(dropChoices('clip', 'scene'), ['scene', 'clip', 'panel'])
})

test('this clip: only that clip’s media changes; the pool and the other clips stay', () => {
  store.load(project(), null)
  const before = now()
  const t = target(before, 0)
  assert.equal(applyDropScope('clip', t, { items: [before.media[7]], added: [] }, [2]), 1)
  const p = now()
  assert.equal(lane(p, 0).clips[1].sourceId, 'm7')
  assert.equal(lane(p, 0).clips.length, before.arrangement.scenes[0].panels[0].clips.length)
  assert.deepEqual(lane(p, 0).clips.map((c) => c.sourceId).filter((_, i) => i !== 1), lane(before, 0).clips.map((c) => c.sourceId).filter((_, i) => i !== 1))
  assert.deepEqual(lane(p, 1), lane(before, 1))
  assert.deepEqual(p.media, before.media, 'the media pool is untouched')
  assert.deepEqual(p.panels, before.panels)
  store.undo()
  assert.deepEqual(now().arrangement.scenes, before.arrangement.scenes)
})

test('this scene: new clips in this scene’s panel only; the pool and the recipe stay', () => {
  store.load(project(), null)
  const before = now()
  const t = target(before, 0)
  const fresh = item('fresh')
  assert.equal(applyDropScope('scene', t, { items: [fresh], added: [fresh] }, [2]), 1)
  const p = now()
  const ids = lane(p, 0).clips.map((c) => c.sourceId)
  assert.equal(ids[1], 'fresh', 'inserted before the clip at the playhead')
  assert.equal(ids.length, lane(before, 0).clips.length + 1)
  assert.deepEqual(lane(p, 1).clips.map((c) => c.sourceId), lane(before, 1).clips.map((c) => c.sourceId))
  assert.deepEqual(panelItems(p.media, 0), [], 'not in the panel’s pool')
  assert.deepEqual(p.panels, before.panels)
  store.undo()
  assert.deepEqual(now().arrangement.scenes, before.arrangement.scenes)
  assert.equal(now().media.length, before.media.length)
})

test('whole panel: the item joins the panel’s pool; the placed clips don’t move', () => {
  store.load(project(), null)
  const before = now()
  const fresh = item('fresh')
  assert.equal(applyDropScope('panel', target(before, 1), { items: [before.media[3], fresh], added: [fresh] }, [2, 2]), 2)
  const p = now()
  assert.deepEqual(panelItems(p.media, 1).map((m) => m.id), ['m3', 'fresh'])
  assert.deepEqual(p.arrangement.scenes, before.arrangement.scenes)
  assert.match(poolSummary(p, 1).text, /^P2: 2 own items \+ shared$/)
  store.undo()
  assert.deepEqual(panelItems(now().media, 1), [])
})

test('panel uses own / own + shared, and removing from the panel’s media', () => {
  store.load(project(), null)
  const a = item('a', [1])
  store.edit('seed', (d) => void d.media.push(a))
  setPanelPoolNow(1, 'assigned')
  assert.equal(now().panels[1].source, 'assigned')
  assert.match(poolSummary(now(), 1).text, /^P2: 1 own item only$/)
  setPanelPoolNow(1, 'auto')
  assert.equal(now().panels[1].source, 'auto')
  assert.equal(clearPanelPool(1), 1)
  assert.deepEqual(panelItems(now().media, 1), [])
  assert.ok(now().media.some((m) => m.id === 'a'), 'the item stays in the project')
  assert.equal(clearPanelPool(1), 0)
})

test('scopes say why they do not apply', () => {
  const p = project()
  const o = { inserted: false, locked: false, hasClip: true }
  assert.equal(scopeRefusal(p, 'clip', 0, o), null)
  assert.match(scopeRefusal(p, 'clip', 0, { ...o, hasClip: false }) ?? '', /no clip/)
  assert.match(scopeRefusal(p, 'panel', 0, { ...o, inserted: true }) ?? '', /inserted/)
  assert.match(scopeRefusal(p, 'scene', 0, { ...o, locked: true }) ?? '', /fixed/)
  assert.match(scopeRefusal({ ...p, render: { ...p.render, autoLayout: { ...(p.render.autoLayout as object), enabled: true } as never } }, 'panel', 0, o) ?? '', /Automatic/)
})
