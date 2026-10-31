import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { editExportDraft, getExportDraft, resolveExport } from '../src/renderer/src/store/exportRequest'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/x/${i}.jpg`,
    name: `${i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

function open(file: string | null, n = 10): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(n) }, file)
  store.edit('seed', (d) => void (d.media = items(n) as never))
}

test('the toolbar and the dialog get the same request; nothing chosen is the dialog default (whole montage)', () => {
  open('C:/a.montage.json')
  const r = resolveExport(store.getState().project, getExportDraft())
  assert.deepEqual(r.request, { scope: 'full', range: undefined, panels: undefined, name: '', collision: 'number' })
  assert.equal(r.problem, null)
  assert.deepEqual(r.range, { start: 0, end: store.getState().project.arrangement.duration })
})

test('split, range and panel choices resolve as the dialog queues them, with their problems', () => {
  open('C:/a.montage.json')
  const p = store.getState().project
  editExportDraft({ scope: 'range', split: { mode: 'equal', count: 4, over: 'all' } })
  let r = resolveExport(p, getExportDraft())
  assert.equal(r.request.range, undefined, 'whole-montage split carries no range')
  assert.deepEqual(r.request.split, { mode: 'equal', count: 4, over: 'all' })
  assert.equal(r.splitFrames, r.totalFrames)

  editExportDraft({ split: { mode: 'equal', count: 4, over: 'range' }, range: { start: 1, end: 3 } })
  r = resolveExport(p, getExportDraft())
  assert.deepEqual(r.request.range, { start: 1, end: 3 })
  assert.equal(r.splitFrames, 2 * p.render.fps)

  editExportDraft({ split: { mode: 'equal', count: 1e6, over: 'range' } })
  assert.match(resolveExport(p, getExportDraft()).problem ?? '', /no frames|at most/)
  editExportDraft({ split: { mode: 'single', count: 2, over: 'all' }, range: { start: 5, end: 4 } })
  assert.ok(resolveExport(p, getExportDraft()).problem, 'an empty range is refused')

  editExportDraft({ scope: 'panels', picked: [] })
  assert.ok(resolveExport(p, getExportDraft()).problem, 'no panel chosen')
})

test('settings are kept per project file while the app runs; new projects start from the defaults', () => {
  open('C:/a.montage.json')
  editExportDraft({ scope: 'range', range: { start: 1, end: 2 }, name: 'A' })
  open('C:/b.montage.json')
  assert.equal(getExportDraft().scope, 'full')
  assert.equal(getExportDraft().name, '')
  editExportDraft({ name: 'B' })
  open('C:/a.montage.json')
  assert.equal(getExportDraft().name, 'A')
  assert.deepEqual(getExportDraft().range, { start: 1, end: 2 })
  open(null)
  assert.equal(getExportDraft().name, '')
  // an untitled project's settings follow it when it is first saved
  editExportDraft({ name: 'C' })
  store.markSaved('C:/c.montage.json')
  open('C:/b.montage.json')
  assert.equal(getExportDraft().name, 'B')
  open('C:/c.montage.json')
  assert.equal(getExportDraft().name, 'C')
})

test('no media: nothing to estimate', () => {
  open('C:/empty.montage.json', 0)
  assert.equal(resolveExport(store.getState().project, getExportDraft()).problem, 'Add media first.')
})
