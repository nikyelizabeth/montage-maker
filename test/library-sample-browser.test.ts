import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_QUERY, applyOp, emptyIndex, groupAssets, queryAssets, type Asset, type DomainIndex, type LibraryQuery } from '../src/shared/library'

/** DAW-D13c cp1: the sample browser lists audio Library items through the same query and group code as the Library. */

let n = 0
const newId = (): string => `id${++n}`

const sample = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'audio',
  storage: { type: 'reference', path: `C:\\samples\\${id}.wav` },
  originalName: `${id}.wav`,
  size: 10,
  mtimeMs: 0,
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})

/** The browser's query: audio only, A to Z, with the given filters on top. */
function browse(index: DomainIndex, q: Partial<LibraryQuery> = {}): Asset[] {
  return queryAssets(
    { assets: index.assets, folders: index.folders, collections: index.collections, recent: [] },
    { ...DEFAULT_QUERY, kinds: ['audio'], sort: 'title', desc: false, ...q }
  )
}

test('sample browser: tag and favourite changes round-trip through the Library ops', () => {
  const index: DomainIndex = { ...emptyIndex(null), assets: [sample('s1'), sample('s2'), sample('s3', { kind: 'video' })] }
  const all = [index]
  const ids = (list: Asset[]): string[] => list.map((a) => a.id)

  assert.deepEqual(ids(browse(index)), ['s1', 's2'], 'video items are not samples')

  applyOp(all, { op: 'addTags', ids: ['s1'], tags: ['Kick'] }, newId)
  assert.deepEqual(ids(browse(index, { tag: 'kick' })), ['s1'], 'a tag added in the browser is found by the tag filter')
  assert.deepEqual(ids(browse(index, { words: 'KICK' })), ['s1'], 'the search matches tags too')

  applyOp(all, { op: 'removeTags', ids: ['s1'], tags: ['kick'] }, newId)
  assert.deepEqual(ids(browse(index, { tag: 'kick' })), [], 'a removed tag is gone from the filter')

  applyOp(all, { op: 'setFavorite', ids: ['s2'], favorite: true }, newId)
  assert.deepEqual(ids(browse(index, { favorites: true })), ['s2'], 'favourites filter shows the starred sample')
  applyOp(all, { op: 'setFavorite', ids: ['s2'], favorite: false }, newId)
  assert.deepEqual(ids(browse(index, { favorites: true })), [], 'unstarring removes it from favourites')
})

test('sample browser: categories are the tag groups; untagged samples are kept', () => {
  const index: DomainIndex = { ...emptyIndex(null), assets: [sample('a', { tags: ['snare', 'hit'] }), sample('b', { tags: ['hat'] }), sample('c')] }
  const list = browse(index)
  const groups = groupAssets(list, 'tag', index.folders).map((g) => ({ label: g.label, ids: g.items.map((a) => a.id) }))
  assert.deepEqual(groups, [
    { label: 'hat', ids: ['b'] },
    { label: 'hit', ids: ['a'] },
    { label: 'Untagged', ids: ['c'] }
  ], 'each sample is in one category, the first tag alphabetically; untagged last')
  assert.equal(groups.flatMap((g) => g.ids).length, list.length, 'every sample appears exactly once')
})
