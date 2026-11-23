import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import {
  checkConflicts, conflictSides, createNewVariation, duplicateVariation, itemInfo, itemLabelFor, variationFrame, nextVariation, overrideClip, previewProject, removeVariation, resetClipToMaster,
  resolveVariationConflict, setClipExcluded, setOverrideDuration, switchVariation, activeOverlay
} from '../src/renderer/src/store/variations'
import { COMMANDS } from '../src/shared/commands'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { itemKey } from '../src/shared/variations/model'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (id: string): MediaItem => ({ id, path: `C:/lib/${id}.jpg`, name: id, kind: 'image', naturalDuration: null, width: 1920, height: 1080, durationOverride: 2, filter: 'inherit', panels: [] })

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout: 1 as const }
  const r = { media: ['a', 'b', 'c'].map(item), audio: [], render, panels: normalizePanels([], 1), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}
const firstClip = (p: Project) => p.arrangement.scenes[0].panels[0].clips[0]
const load = (): string => {
  store.load(project(), null)
  return firstClip(store.getState().project).id
}

test('create, switch and preview go through the one resolver; master untouched', () => {
  const id = load()
  const before = JSON.stringify(store.getState().project.arrangement)
  assert.equal(createNewVariation('Vertical', 'vertical-9x16'), null)
  const p = store.getState().project
  assert.equal(p.variations?.overlays.length, 1)
  assert.ok(p.requires?.includes('linked-variations'))
  assert.equal(JSON.stringify(p.arrangement), before)
  assert.equal(setClipExcluded(id, true), null)
  const shown = previewProject(store.getState().project)
  assert.equal(shown.arrangement.scenes[0].panels[0].clips.some((c) => c.id === id), false)
  assert.equal(switchVariation(null), null)
  assert.equal(previewProject(store.getState().project), store.getState().project)
  assert.equal(nextVariation(), null)
  assert.equal(activeOverlay()?.name, 'Vertical')
})

test('inheritance: override, own length, reset to master is undoable', () => {
  const id = load()
  createNewVariation('', 'custom')
  const key = itemKey('clip', id)
  assert.equal(itemInfo(store.getState().project, key)?.state, 'inherited')
  const master = firstClip(store.getState().project).duration
  assert.equal(setOverrideDuration(id, 1.25), null)
  assert.equal(itemInfo(store.getState().project, key)?.state, 'overridden')
  assert.equal(firstClip(previewProject(store.getState().project)).duration, 1.25)
  assert.equal(firstClip(store.getState().project).duration, master)
  assert.equal(resetClipToMaster(id), null)
  assert.equal(itemInfo(store.getState().project, key)?.state, 'inherited')
  store.undo()
  assert.equal(itemInfo(store.getState().project, key)?.state, 'overridden')
  assert.match(setOverrideDuration(id, 0) ?? '', /between/)
})

test('master change raises a conflict; resolving is explicit, undoable, and never overwrites silently', () => {
  const id = load()
  createNewVariation('V', 'custom')
  assert.equal(overrideClip(id), null)
  store.edit('Master edit', (d) => { d.arrangement.scenes[0].panels[0].clips[0].duration = 3.5 })
  assert.equal(activeOverlay()?.conflicts.length, 0)
  assert.equal(checkConflicts(), null)
  const conflicts = activeOverlay()?.conflicts ?? []
  assert.equal(conflicts.length, 1)
  assert.equal(conflicts[0].kind, 'both-changed')
  assert.equal(resolveVariationConflict('nope', 'take-master'), 'That change is not possible.')
  assert.equal(resolveVariationConflict(conflicts[0].id, 'take-master'), null)
  assert.equal(activeOverlay()?.conflicts.length, 0)
  assert.equal(itemInfo(store.getState().project, itemKey('clip', id))?.state, 'inherited')
  store.undo()
  assert.equal(activeOverlay()?.conflicts.length, 1)
})

test('conflict rows name the clip without ids and show both sides', () => {
  const id = load()
  createNewVariation('V', 'custom')
  assert.equal(setOverrideDuration(id, 1.5), null)
  store.edit('Master edit', (d) => { d.arrangement.scenes[0].panels[0].clips[0].duration = 3.5 })
  checkConflicts()
  let p = store.getState().project
  let o = activeOverlay()!
  const c = o.conflicts[0]
  const label = itemLabelFor(p, o, c.itemId)
  assert.match(label, /^[abc] · Panel 1 · 0:00$/)
  assert.ok(!label.includes(id))
  assert.deepEqual(conflictSides(p, o, c), { master: 'length 3.5 s', mine: 'length 1.5 s' })
  // master removes the clip: the label comes from the variation's own copy
  resolveVariationConflict(c.id, 'keep-overlay')
  store.edit('Lift', (d) => { d.arrangement.scenes[0].panels[0].clips.splice(0, 1) })
  checkConflicts()
  p = store.getState().project
  o = activeOverlay()!
  const gone = o.conflicts[0]
  assert.equal(gone.kind, 'removed-in-master')
  assert.equal(itemLabelFor(p, o, gone.itemId), label)
  assert.deepEqual(conflictSides(p, o, gone), { master: 'removed', mine: 'length 1.5 s' })
})

test('variation frame is reported honestly (preview keeps the master frame)', () => {
  load()
  createNewVariation('', 'vertical-9x16')
  assert.deepEqual(variationFrame(store.getState().project, activeOverlay()), { label: '1080×1920', inPreview: false })
  createNewVariation('', 'custom')
  assert.equal(variationFrame(store.getState().project, activeOverlay()), null)
})

test('duplicate and delete touch only the overlay', () => {
  const id = load()
  createNewVariation('One', 'custom')
  setClipExcluded(id, true)
  const masterJson = JSON.stringify(store.getState().project.arrangement)
  assert.equal(duplicateVariation(activeOverlay()!.id), null)
  assert.equal(store.getState().project.variations?.overlays.length, 2)
  assert.equal(activeOverlay()?.name, 'One copy')
  assert.deepEqual(activeOverlay()?.excluded, [itemKey('clip', id)])
  const ids = store.getState().project.variations!.overlays.map((o) => o.id)
  for (const v of ids) assert.equal(removeVariation(v), null)
  const p = store.getState().project
  assert.equal(p.variations, undefined)
  assert.equal(p.requires?.includes('linked-variations') ?? false, false)
  assert.equal(JSON.stringify(p.arrangement), masterJson)
})

test('switching variations is a view change, not an undo step', () => {
  load()
  createNewVariation('A', 'custom')
  assert.equal(store.getState().undoLabel, 'Create variation')
  switchVariation(null)
  assert.equal(activeOverlay(), null)
  assert.equal(store.getState().undoLabel, 'Create variation')
})

test('commands registered once with menu-ready descriptors', () => {
  const ids = COMMANDS.filter((c) => c.id.startsWith('variation.')).map((c) => c.id).sort()
  assert.deepEqual(ids, ['variation.create', 'variation.delete', 'variation.duplicate', 'variation.manage', 'variation.resetClip', 'variation.resolveConflict', 'variation.switch'])
})
