import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number, from = 0): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${from + i}`,
    path: `C:/x/${from + i}.jpg`,
    name: `${from + i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

function fresh(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(5) }, 'C:/p.montage.json')
  store.edit('seed', (d) => void (d.media = items(5) as never))
  store.markSaved('C:/p.montage.json')
}

test('getHistory lists named steps with times; tip is newest undo', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const h = store.getHistory()
  assert.deepEqual(h.undo.map((s) => s.label), ['seed', 'A', 'B', 'C'])
  assert.equal(h.redo.length, 0)
  assert.ok(h.undo.every((s) => typeof s.id === 'number' && s.at > 0))
  assert.equal(store.getState().undoLabel, 'C')
})

test('jumpTo undoes N steps to a named point; redo stack fills', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  assert.equal(store.jumpTo(a.id), true)
  assert.equal(store.getState().project.render.photoDuration, 4)
  assert.equal(store.getState().undoLabel, 'A')
  assert.deepEqual(store.getHistory().redo.map((s) => s.label), ['C', 'B'])
})

test('jumpTo redoes forward to a greyed redo step', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  store.jumpTo(a.id)
  const c = store.getHistory().redo.find((s) => s.label === 'C')!
  assert.equal(store.jumpTo(c.id), true)
  assert.equal(store.getState().project.render.photoDuration, 6)
  assert.equal(store.getState().undoLabel, 'C')
  assert.equal(store.getHistory().redo.length, 0)
})

test('a new edit after a jump clears redo', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  store.jumpTo(a.id)
  assert.ok(store.getHistory().redo.length > 0)
  store.edit('D', (d) => void (d.render.photoDuration = 9))
  assert.equal(store.getHistory().redo.length, 0)
  assert.deepEqual(store.getHistory().undo.map((s) => s.label), ['seed', 'A', 'D'])
})

test('edit options and location provider store location on the step', () => {
  fresh()
  store.setHistoryLocationProvider(() => ({ studio: 'video', sceneId: 's1', clipKeys: ['s1/p0/c0'] }))
  store.edit('Locate me', (d) => void (d.render.audioFadeOut = 1.25))
  store.setHistoryLocationProvider(null)
  const step = store.getHistory().undo.at(-1)!
  assert.equal(step.label, 'Locate me')
  assert.deepEqual(step.location, { studio: 'video', sceneId: 's1', clipKeys: ['s1/p0/c0'] })
  store.edit('Explicit', (d) => void (d.render.audioFadeOut = 1.5), { location: { studio: 'music', trackIds: ['t1'] } })
  assert.deepEqual(store.getHistory().undo.at(-1)!.location, { studio: 'music', trackIds: ['t1'] })
})

test('jumpTo unknown id returns false', () => {
  fresh()
  assert.equal(store.jumpTo(999999), false)
})
