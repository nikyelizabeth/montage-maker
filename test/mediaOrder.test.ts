import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement } from '../src/shared/montage/model'
import {
  type LibInfo,
  type MediaOrderInput,
  buildUsage,
  flattenMedia,
  groupMedia,
  normalizeMediaOrder,
  sortMedia
} from '../src/shared/mediaOrder'
import type { MediaItem } from '../src/shared/types'

const item = (id: string, o: Partial<MediaItem> = {}): MediaItem => ({
  id,
  path: `C:\\m\\${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: 5,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  ...o
})

const ids = (l: readonly MediaItem[]): string[] => l.map((m) => m.id)

test('sort: name is natural and case-insensitive; stable on ties; desc reverses', () => {
  const l = [item('b', { name: 'clip10.mp4' }), item('a', { name: 'Clip2.mp4' }), item('c', { name: 'clip2.mp4' })]
  assert.deepEqual(ids(sortMedia(l, 'name', false)), ['a', 'c', 'b'])
  assert.deepEqual(ids(sortMedia(l, 'name', true)), ['b', 'a', 'c'])
})

test('sort: added keeps list order, desc is newest first', () => {
  const l = [item('1'), item('2'), item('3')]
  assert.deepEqual(ids(sortMedia(l, 'added', false)), ['1', '2', '3'])
  assert.deepEqual(ids(sortMedia(l, 'added', true)), ['3', '2', '1'])
})

test('sort: unknown values go last in both directions; ties keep order', () => {
  const l = [item('a', { naturalDuration: null }), item('b', { naturalDuration: 3 }), item('c', { naturalDuration: 9 }), item('d', { kind: 'image', naturalDuration: null }), item('e', { naturalDuration: 3 })]
  assert.deepEqual(ids(sortMedia(l, 'duration', false)), ['b', 'e', 'c', 'a', 'd'])
  assert.deepEqual(ids(sortMedia(l, 'duration', true)), ['c', 'b', 'e', 'a', 'd'])
})

test('sort: size, resolution, type, created', () => {
  const l = [
    item('a', { size: 30, width: 100, height: 100, kind: 'image', mtime: 3 }),
    item('b', { size: 10, width: 1920, height: 1080, kind: 'video', mtime: 1 }),
    item('c', { size: 20, width: 0, height: 0, kind: 'gif', mtime: 2 })
  ]
  assert.deepEqual(ids(sortMedia(l, 'size', false)), ['b', 'c', 'a'])
  assert.deepEqual(ids(sortMedia(l, 'resolution', true)), ['b', 'a', 'c'])
  assert.deepEqual(ids(sortMedia(l, 'type', false)), ['b', 'c', 'a'])
  assert.deepEqual(ids(sortMedia(l, 'created', false)), ['b', 'c', 'a'])
})

test('sort: favorites first and recently used use Library info and usage', () => {
  const l = [item('a', { assetId: 'A' }), item('b', { assetId: 'B' }), item('c')]
  const lib = (id: string): LibInfo | undefined => ({ A: { favorite: false, lastUsedMs: 5 }, B: { favorite: true, lastUsedMs: 9 } })[id]
  assert.deepEqual(ids(sortMedia(l, 'favorite', false, lib)), ['b', 'a', 'c'])
  assert.deepEqual(ids(sortMedia(l, 'recent', true, lib)), ['b', 'a', 'c'])
})

const arr = {
  scenes: [
    { id: 's1', start: 0, duration: 10, panels: [{ index: 0, clips: [{ sourceId: 'x', start: 0, duration: 4 }] }, { index: 1, clips: [{ sourceId: 'y', start: 0, duration: 5 }, { sourceId: null, start: 5, duration: 5 }] }] },
    { id: 's2', start: 10, duration: 10, panels: [{ index: 0, clips: [{ sourceId: 'x', start: 0, duration: 6 }] }] }
  ]
} as unknown as Arrangement

test('usage: scenes, panels and last end derived from the arrangement', () => {
  const u = buildUsage(arr)
  assert.deepEqual(u.scenes.get('x'), ['s1', 's2'])
  assert.deepEqual(u.panels.get('x'), [0])
  assert.deepEqual(u.panels.get('y'), [1])
  assert.equal(u.lastEnd.get('x'), 16)
  assert.equal(u.scenes.get('z'), undefined)
  assert.equal(buildUsage(null).scenes.size, 0)
})

test('group by panel and scene: multi-membership, catch-all last', () => {
  const items = [item('x', { panels: [1, 0] }), item('y', { panels: [1] }), item('z')]
  const base: MediaOrderInput = { items, prefs: { sort: 'added', desc: false, group: 'panel' }, usage: buildUsage(arr) }
  const g = groupMedia(base)
  assert.deepEqual(g.map((x) => [x.label, x.ids]), [['Panel 1', ['x']], ['Panel 2', ['x', 'y']], ['Shared (all auto panels)', ['z']]])
  const s = groupMedia({ ...base, prefs: { ...base.prefs, group: 'scene' } })
  assert.deepEqual(s.map((x) => [x.label, x.ids]), [['Scene 1', ['x', 'y']], ['Scene 2', ['x']], ['Not used in a scene', ['z']]])
})

test('group by assignment, type, favorite, collection, folder, tag', () => {
  const items = [item('a', { assetId: 'A', panels: [0] }), item('b', { assetId: 'B', kind: 'image' }), item('c', { kind: 'gif' })]
  const lib = (id: string): LibInfo | undefined =>
    ({ A: { favorite: true, tags: ['t1', 't2'], folderId: 'f1', collectionIds: ['c1'] }, B: { tags: ['t2'], collectionIds: ['c1', 'c2'] } })[id]
  const mk = (group: MediaOrderInput['prefs']['group']): [string, string[]][] =>
    groupMedia({ items, prefs: { sort: 'added', desc: false, group }, lib, folderName: () => 'Trips', collectionName: (c) => c.toUpperCase() }).map((g) => [g.label, g.ids])
  assert.deepEqual(mk('assignment'), [['Assigned to panels', ['a']], ['Unassigned', ['b', 'c']]])
  assert.deepEqual(mk('type'), [['Videos', ['a']], ['GIFs', ['c']], ['Images', ['b']]])
  assert.deepEqual(mk('favorite'), [['Favorites', ['a']], ['Other', ['b', 'c']]])
  assert.deepEqual(mk('collection'), [['C1', ['a', 'b']], ['C2', ['b']], ['Not in a collection', ['c']]])
  assert.deepEqual(mk('folder'), [['Trips', ['a']], ['Library root', ['b']], ['Not in the Library', ['c']]])
  assert.deepEqual(mk('tag'), [['t1', ['a']], ['t2', ['a', 'b']], ['Untagged', ['c']]])
})

test('sorting applies inside groups', () => {
  const items = [item('a', { panels: [0], size: 3 }), item('b', { panels: [0], size: 1 }), item('c', { panels: [0], size: 2 })]
  const g = groupMedia({ items, prefs: { sort: 'size', desc: true, group: 'panel' } })
  assert.deepEqual(g[0].ids, ['a', 'c', 'b'])
})

test('flatten: headers with counts, collapse hides items but keeps the count, no headers when ungrouped', () => {
  const items = [item('x', { panels: [0] }), item('y', { panels: [0, 1] })]
  const inp: MediaOrderInput = { items, prefs: { sort: 'added', desc: false, group: 'panel' }, collapsed: new Set(['panel:0']) }
  const rows = flattenMedia(inp)
  assert.deepEqual(rows.map((r) => (r.kind === 'header' ? `H:${r.label}:${r.count}:${r.collapsed}` : `I:${r.rowKey}`)), ['H:Panel 1:2:true', 'H:Panel 2:1:false', 'I:panel:1/y'])
  const plain = flattenMedia({ items, prefs: { sort: 'name', desc: false, group: 'none' } })
  assert.ok(plain.every((r) => r.kind === 'item'))
  assert.equal(plain.length, 2)
})

test('filters are preserved: only the given items appear, and none are lost or invented', () => {
  const all = Array.from({ length: 50 }, (_, i) => item(`m${i}`, { panels: i % 3 === 0 ? [] : [i % 4] }))
  const shown = all.filter((m) => Number(m.id.slice(1)) % 2 === 0)
  const rows = flattenMedia({ items: shown, prefs: { sort: 'name', desc: false, group: 'none' } })
  assert.deepEqual(new Set(rows.map((r) => (r.kind === 'item' ? r.id : ''))), new Set(shown.map((m) => m.id)))
  const g = groupMedia({ items: shown, prefs: { sort: 'name', desc: false, group: 'assignment' } })
  assert.equal(g.reduce((n, x) => n + x.ids.length, 0), shown.length)
})

test('normalizeMediaOrder falls back on bad input', () => {
  assert.deepEqual(normalizeMediaOrder(null), { sort: 'added', desc: false, group: 'none' })
  assert.deepEqual(normalizeMediaOrder({ sort: 'size', desc: true, group: 'tag' }), { sort: 'size', desc: true, group: 'tag' })
  assert.deepEqual(normalizeMediaOrder({ sort: 'bogus', desc: 'yes', group: 5 }), { sort: 'added', desc: false, group: 'none' })
})

test('20 000 items sort and group within budget', () => {
  const items = Array.from({ length: 20000 }, (_, i) => item(`m${i}`, { name: `clip${(i * 7919) % 20000}.mp4`, size: (i * 31) % 977, panels: [i % 8] }))
  const t0 = performance.now()
  sortMedia(items, 'name', false)
  const t1 = performance.now()
  flattenMedia({ items, prefs: { sort: 'size', desc: true, group: 'panel' } })
  const t2 = performance.now()
  assert.ok(t1 - t0 < 400, `name sort ${t1 - t0} ms`)
  assert.ok(t2 - t1 < 400, `group ${t2 - t1} ms`)
})
