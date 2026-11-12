import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  areaOfFolder,
  browserFiltered,
  browserHeadTitle,
  buildBrowserEntries,
  collectionAddNeedsConfirm,
  filterExactAssets,
  isBrowserCapture,
  matchesRes,
  moveNeedsTransfer,
  placeKey,
  prioritizePrepIds,
  rankSimilarAssets,
  smartIdOf,
  withinDays
} from '../src/renderer/src/components/libraryViewComplexityHelpers'
import type { AssetView, Folder, LibraryPlace } from '../src/shared/library'

const asset = (partial: Partial<AssetView> & Pick<AssetView, 'id'>): AssetView =>
  ({
    originalName: partial.id + '.mp4',
    title: null,
    kind: 'video',
    size: 1,
    mtimeMs: 0,
    importedAt: '2020-01-01T00:00:00.000Z',
    favorite: false,
    tags: [],
    missing: false,
    prep: 'ready',
    origin: 'import',
    source: null,
    width: null,
    height: null,
    duration: null,
    codec: null,
    fps: null,
    color: null,
    captureDate: undefined,
    folderId: null,
    storage: { type: 'object', encrypted: false },
    plainCopy: false,
    path: null,
    src: 'x',
    domain: null,
    ...partial
  }) as AssetView

test('isBrowserCapture: download origin or source', () => {
  assert.equal(isBrowserCapture(asset({ id: 'd', origin: 'download', source: undefined })), true)
  assert.equal(isBrowserCapture(asset({ id: 's', origin: 'import', source: { page: 'https://x', at: '2024-01-01T00:00:00.000Z' } })), true)
  assert.equal(isBrowserCapture(asset({ id: 'i', origin: 'import', source: undefined })), false)
})

test('withinDays with fixed nowMs', () => {
  const now = Date.parse('2024-06-15T12:00:00.000Z')
  assert.equal(withinDays(undefined, 7, now), false)
  assert.equal(withinDays('not-a-date', 7, now), false)
  assert.equal(withinDays('2024-06-14T12:00:00.000Z', 7, now), true)
  assert.equal(withinDays('2024-06-01T12:00:00.000Z', 7, now), false)
})

test('matchesRes boundaries', () => {
  assert.equal(matchesRes({ width: 100, height: 100 }, 'all'), true)
  assert.equal(matchesRes({ width: 1279, height: 719 }, 'hd'), false)
  assert.equal(matchesRes({ width: 1280, height: 100 }, 'hd'), true)
  assert.equal(matchesRes({ width: 100, height: 720 }, 'hd'), true)
  assert.equal(matchesRes({ width: 3839, height: 2159 }, 'uhd'), false)
  assert.equal(matchesRes({ width: 3840, height: 100 }, 'uhd'), true)
  assert.equal(matchesRes({ width: 100, height: 2160 }, 'uhd'), true)
})

test('smartIdOf / placeKey', () => {
  assert.equal(smartIdOf({ type: 'smart', id: 's1' }), 's1')
  assert.equal(smartIdOf({ type: 'all' }), null)
  assert.equal(placeKey({ type: 'folder', id: 'f', deep: true }), 'folder:f')
  assert.equal(placeKey({ type: 'collection', id: 'c' }), 'collection:c')
  assert.equal(placeKey({ type: 'smart', id: 's' }), 'smart:s')
  assert.equal(placeKey({ type: 'all' }), 'all')
})

test('filterExactAssets chain', () => {
  const a = asset({ id: 'a', origin: 'download', importedAt: '2024-06-14T00:00:00.000Z', width: 1920, height: 1080 })
  const b = asset({ id: 'b', origin: 'import', importedAt: '2020-01-01T00:00:00.000Z', width: 640, height: 480 })
  const now = Date.parse('2024-06-15T00:00:00.000Z')
  assert.deepEqual(
    filterExactAssets({
      found: [a, b],
      smartId: 's',
      smartIds: new Set(['a']),
      sideExtra: null,
      projectAssetIds: [],
      dateChip: 'all',
      resChip: 'all',
      nowMs: now
    }).map((x) => x.id),
    ['a']
  )
  assert.deepEqual(
    filterExactAssets({
      found: [a, b],
      smartId: null,
      smartIds: null,
      sideExtra: { type: 'captures' },
      projectAssetIds: [],
      dateChip: 'all',
      resChip: 'all',
      nowMs: now
    }).map((x) => x.id),
    ['a']
  )
  assert.deepEqual(
    filterExactAssets({
      found: [a, b],
      smartId: null,
      smartIds: null,
      sideExtra: { type: 'project', path: 'p' },
      projectAssetIds: ['b'],
      dateChip: 'all',
      resChip: 'all',
      nowMs: now
    }).map((x) => x.id),
    ['b']
  )
  assert.deepEqual(
    filterExactAssets({
      found: [a, b],
      smartId: null,
      smartIds: null,
      sideExtra: null,
      projectAssetIds: [],
      dateChip: 'week',
      resChip: 'hd',
      nowMs: now
    }).map((x) => x.id),
    ['a']
  )
  assert.deepEqual(
    filterExactAssets({
      found: [a, b],
      smartId: null,
      smartIds: null,
      sideExtra: null,
      projectAssetIds: [],
      dateChip: 'all',
      resChip: 'all',
      pickerAccept: (x) => x.id === 'b',
      nowMs: now
    }).map((x) => x.id),
    ['b']
  )
})

test('rankSimilarAssets ranks and excludes exact', () => {
  const a = asset({ id: 'a' })
  const b = asset({ id: 'b' })
  const c = asset({ id: 'c' })
  assert.deepEqual(
    rankSimilarAssets({
      meaningIds: ['c', 'b', 'a'],
      exactIds: new Set(['a']),
      candidates: [a, b, c]
    }).map((x) => x.id),
    ['c', 'b']
  )
})

test('buildBrowserEntries grouping and similar head', () => {
  const v = asset({ id: 'v', kind: 'video' })
  const flat = buildBrowserEntries({
    exact: [v],
    similar: [],
    groupBy: 'none',
    sort: 'title',
    placeType: 'all',
    folders: []
  })
  assert.equal(flat.length, 1)
  assert.equal(flat[0].type, 'asset')

  const withSim = buildBrowserEntries({
    exact: [v],
    similar: [asset({ id: 's' })],
    groupBy: 'none',
    sort: 'title',
    placeType: 'all',
    folders: []
  })
  assert.equal(withSim[1].type, 'head')
  if (withSim[1].type === 'head') {
    assert.equal(withSim[1].id, 'head:similar')
    assert.equal(withSim[1].label, 'Similar items')
    assert.equal(withSim[1].count, 1)
  }

  const typed = buildBrowserEntries({
    exact: [v, asset({ id: 'i', kind: 'image' })],
    similar: [],
    groupBy: 'type',
    sort: 'title',
    placeType: 'all',
    folders: []
  })
  assert.ok(typed.some((e) => e.type === 'head' && e.id.startsWith('head:')))
})

test('browserFiltered / browserHeadTitle', () => {
  assert.equal(
    browserFiltered({
      words: '',
      kindsLen: 0,
      status: 'all',
      protection: 'all',
      tag: null,
      favorites: false,
      sideExtra: null,
      dateChip: 'all',
      resChip: 'all'
    }),
    false
  )
  assert.equal(
    browserFiltered({
      words: 'x',
      kindsLen: 0,
      status: 'all',
      protection: 'all',
      tag: null,
      favorites: false,
      sideExtra: null,
      dateChip: 'all',
      resChip: 'all'
    }),
    true
  )
  assert.equal(browserHeadTitle({ sideExtra: { type: 'captures' }, projectName: 'P', placeTitle: 'All' }), 'Captures (Browser)')
  assert.equal(browserHeadTitle({ sideExtra: { type: 'project', path: 'x' }, projectName: undefined, placeTitle: 'All' }), 'Project')
  assert.equal(browserHeadTitle({ sideExtra: { type: 'project', path: 'x' }, projectName: 'Song', placeTitle: 'All' }), 'Song')
  assert.equal(browserHeadTitle({ sideExtra: null, projectName: 'Song', placeTitle: 'Favourites' }), 'Favourites')
})

test('areaOfFolder / moveNeedsTransfer / collectionAddNeedsConfirm', () => {
  const folders = [{ id: 'f1', name: 'A', parent: null, domain: 'd1' }] as Folder[]
  assert.equal(areaOfFolder({ folderId: 'f1', folders, mode: 'plain', sharedId: 'shared' }), 'd1')
  assert.equal(areaOfFolder({ folderId: null, folders, mode: 'encrypted', sharedId: 'shared' }), 'shared')
  assert.equal(areaOfFolder({ folderId: null, folders, mode: 'plain', sharedId: 'shared' }), null)
  assert.equal(moveNeedsTransfer({ assets: [{ id: 'a', domain: null }], ids: ['a'], targetDomain: 'd1' }), true)
  assert.equal(moveNeedsTransfer({ assets: [{ id: 'a', domain: 'd1' }], ids: ['a'], targetDomain: 'd1' }), false)
  assert.equal(collectionAddNeedsConfirm({ collectionDomain: null, assets: [{ id: 'a', domain: 'd1' }], assetIds: ['a'] }), true)
  assert.equal(collectionAddNeedsConfirm({ collectionDomain: 'd1', assets: [{ id: 'a', domain: 'd1' }], assetIds: ['a'] }), false)
})

test('prioritizePrepIds takes queued in first 80', () => {
  const list = Array.from({ length: 85 }, (_, i) => ({
    id: `i${i}`,
    prep: i === 10 || i === 84 ? ('queued' as const) : ('ready' as const)
  }))
  assert.deepEqual(prioritizePrepIds(list), ['i10'])
  assert.deepEqual(prioritizePrepIds(list, 85), ['i10', 'i84'])
})

test('LibraryPlace exhaustiveness smoke for placeKey', () => {
  const places: LibraryPlace[] = [
    { type: 'all' },
    { type: 'favorites' },
    { type: 'recent' },
    { type: 'exports' },
    { type: 'unfiled' },
    { type: 'folder', id: 'f', deep: false },
    { type: 'collection', id: 'c' },
    { type: 'smart', id: 's' }
  ]
  for (const p of places) assert.ok(placeKey(p).length > 0)
})
