import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allRefs, locate } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: {}, library: { op: async () => ({}) } } }
const store = await import('../src/renderer/src/store/project')
const { applyToRefs, effectFields, slipDrag } = await import('../src/renderer/src/store/clipEdits')

const items: MediaItem[] = Array.from({ length: 6 }, (_, i) => ({
  id: `m${i}`,
  path: `C:/x/${i}.mp4`,
  name: `${i}.mp4`,
  kind: 'video' as const,
  naturalDuration: 30,
  width: 10,
  height: 10,
  durationOverride: null,
  filter: 'inherit' as const,
  panels: []
}))

function fresh(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const filled = { ...p, media: items }
  store.load({ ...filled, arrangement: generateArrangement(filled) }, 'C:/p.montage.json')
  store.markSaved('C:/p.montage.json')
}

test('dropping a filter on several clips is one undo step', () => {
  fresh()
  const refs = allRefs(store.getState().project.arrangement).slice(0, 3)
  assert.equal(refs.length, 3)
  const before = store.getState().project
  assert.equal(applyToRefs(refs, { filter: 'invert' }, 'Apply filter'), 3)
  assert.notDeepEqual(store.getState().project.arrangement, before.arrangement)
  store.undo()
  assert.deepEqual(store.getState().project, before)
})

test('a transition set on a clip undoes in one step', () => {
  fresh()
  const refs = allRefs(store.getState().project.arrangement).slice(0, 1)
  const before = store.getState().project
  applyToRefs(refs, { transition: { kind: 'fade', duration: 0.5 } }, 'Apply transition')
  assert.notDeepEqual(store.getState().project.arrangement, before.arrangement)
  store.undo()
  assert.deepEqual(store.getState().project, before)
})

test('palette drops (effectFields) set the clip fields and undo in one step', () => {
  fresh()
  const refs = allRefs(store.getState().project.arrangement).slice(0, 2)
  const before = store.getState().project
  applyToRefs(refs, effectFields({ type: 'filter', filter: 'sepia' }), 'Apply filter')
  assert.notDeepEqual(locate(store.getState().project.arrangement, refs[1])!.clip, locate(before.arrangement, refs[1])!.clip)
  store.undo()
  assert.deepEqual(store.getState().project, before)
  applyToRefs(refs.slice(0, 1), effectFields({ type: 'transition', kind: 'dissolve' }), 'Apply transition')
  assert.notDeepEqual(locate(store.getState().project.arrangement, refs[0])!.clip, locate(before.arrangement, refs[0])!.clip)
  store.undo()
  assert.deepEqual(store.getState().project, before)
})

test('a whole slip drag is one undo step', () => {
  fresh()
  const ref = allRefs(store.getState().project.arrangement)[0]
  const original = structuredClone(locate(store.getState().project.arrangement, ref)!.clip)
  const before = store.getState().project
  for (const d of [0.2, 0.5, 1]) slipDrag('t1', ref, original, d)
  store.undo()
  assert.deepEqual(store.getState().project, before)
})
