import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import { PANEL_NAME_MAX, cleanPanelName, panelLabel, panelShort, timelinePanelLabel } from '../src/shared/montage/panelName'
import { applyProjectBatch } from '../src/shared/oplayer/plan'
import { planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const rename = (panel: number, name: string): Batch => ({ v: 1, label: 't', ops: [{ id: 'o0', op: 'panel.rename', args: { panel, name } }] })

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('panelLabel: default, named, trimmed, capped', () => {
  assert.equal(panelLabel(2), 'Panel 3')
  assert.equal(panelLabel(2, {}), 'Panel 3')
  assert.equal(panelLabel(2, { name: '  Left   side ' }), 'Panel 3 - Left side')
  assert.equal(panelLabel(0, { name: '   ' }), 'Panel 1')
  assert.equal(cleanPanelName('x'.repeat(100)).length, PANEL_NAME_MAX)
  assert.equal(cleanPanelName(5), '')
  assert.equal(panelShort(1, { name: 'Left' }), 'Left')
  assert.equal(panelShort(1, null), 'P2')
})

test('timelinePanelLabel: one source for Video + Music Video (F23)', () => {
  assert.equal(timelinePanelLabel(0), 'Main')
  assert.equal(timelinePanelLabel(1, {}), 'B-roll')
  assert.equal(timelinePanelLabel(2, { name: '   ' }), 'B-roll 2')
  assert.equal(timelinePanelLabel(1, { name: 'Drone' }), 'Panel 2 - Drone')
  assert.equal(timelinePanelLabel(0, { name: '  Hero  ' }), 'Panel 1 - Hero')
})

test('panel.rename: validate, apply, clear, undo patch, no regeneration', () => {
  const p = project()
  assert.equal(planBatch(p, rename(0, 'Left'), 'user', ctx).ok, true)
  assert.equal(planBatch(p, rename(63, 'x'), 'user', ctx).ok, false)
  const named = produce(p, (d) => applyProjectBatch(d, rename(0, '  Left  '), ctx))
  assert.equal(named.panels[0].name, 'Left')
  assert.equal(p.panels[0].name, undefined)
  const cleared = produce(named, (d) => applyProjectBatch(d, rename(0, ''), ctx))
  assert.equal('name' in cleared.panels[0], false)
  const r = (q: Project) => ({ media: q.media, audio: q.audio, render: q.render, panels: q.panels, seed: q.seed })
  assert.equal(recipeHash(r(named)), recipeHash(r(p)))
})

test('normalizePanels keeps names', () => {
  const out = normalizePanels([{ ...normalizePanels([], 1)[0], name: 'A' }], 3)
  assert.equal(out[0].name, 'A')
  assert.equal(out.length, 3)
})
