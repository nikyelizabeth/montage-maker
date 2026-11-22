/**
 * IMG-culling (IG-2): additive Library rating / flag / colour-label ops, filters, consolidate merge,
 * migrate defaults, and compare slot picking. Reject ≠ delete.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_QUERY,
  applyOp,
  assetColorLabel,
  assetFlag,
  assetRating,
  compareCullSlots,
  emptyIndex,
  migrateIndex,
  mergeCullFields,
  normalizeColorLabel,
  normalizeFlag,
  normalizeRating,
  queryAssets,
  type Asset,
  type DomainIndex,
  type Folder
} from '../src/shared/library'

let n = 0
const newId = (): string => `id${++n}`

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'image',
  storage: { type: 'reference', path: `C:\\m\\${id}.jpg` },
  originalName: `${id}.jpg`,
  size: 100,
  mtimeMs: Date.parse('2026-03-05T00:00:00Z'),
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})

const folder = (id: string, parent: string | null, domain: string | null, protection: Folder['protection'] = parent ? 'inherit' : 'none'): Folder => ({
  id,
  name: id,
  parent,
  protection,
  domain,
  createdAt: ''
})

test('normalizeRating / flag / colourLabel clamp unknown input', () => {
  assert.equal(normalizeRating(3), 3)
  assert.equal(normalizeRating(9), 5)
  assert.equal(normalizeRating(-1), 0)
  assert.equal(normalizeRating('x'), 0)
  assert.equal(normalizeFlag('pick'), 'pick')
  assert.equal(normalizeFlag('nope'), 'none')
  assert.equal(normalizeColorLabel('blue'), 'blue')
  assert.equal(normalizeColorLabel('pink'), 'none')
})

test('setRating / setFlag / setColorLabel are additive and independent of favorite', () => {
  const plain: DomainIndex = { ...emptyIndex(null), assets: [asset('a1'), asset('a2')] }
  const all = [plain]
  applyOp(all, { op: 'setRating', ids: ['a1'], rating: 4 }, newId)
  applyOp(all, { op: 'setFlag', ids: ['a1'], flag: 'pick' }, newId)
  applyOp(all, { op: 'setColorLabel', ids: ['a1'], colorLabel: 'red' }, newId)
  assert.equal(plain.assets[0].favorite, false)
  assert.equal(assetRating(plain.assets[0]), 4)
  assert.equal(assetFlag(plain.assets[0]), 'pick')
  assert.equal(assetColorLabel(plain.assets[0]), 'red')
  applyOp(all, { op: 'setFlag', ids: ['a1'], flag: 'reject' }, newId)
  assert.equal(assetFlag(plain.assets[0]), 'reject')
  assert.equal(assetRating(plain.assets[0]), 4, 'reject does not clear stars')
  applyOp(all, { op: 'setRating', ids: ['a1'], rating: 0 }, newId)
  assert.equal(assetRating(plain.assets[0]), 0)
})

test('reject is a flag only: remove still takes items out; filters hide without deleting', () => {
  const plain: DomainIndex = {
    ...emptyIndex(null),
    folders: [folder('A', null, null)],
    assets: [asset('keep'), asset('rej', { flag: 'reject' }), asset('pick', { flag: 'pick', rating: 5 })]
  }
  const view = { assets: plain.assets, folders: plain.folders, collections: [], recent: [] }
  assert.deepEqual(
    queryAssets(view, { ...DEFAULT_QUERY, flag: 'noReject' }).map((a) => a.id).sort(),
    ['keep', 'pick']
  )
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, flag: 'reject' }).map((a) => a.id), ['rej'])
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, flag: 'pick' }).map((a) => a.id), ['pick'])
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, ratingMin: 5 }).map((a) => a.id), ['pick'])
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, colorLabel: 'green' }).map((a) => a.id), [])
  assert.equal(plain.assets.length, 3, 'filters never remove assets from the index')
  const r = applyOp([plain], { op: 'remove', ids: ['rej'] }, newId)
  assert.deepEqual(r.removed.map((a) => a.id), ['rej'])
  assert.equal(plain.assets.length, 2)
})

test('migrateIndex keeps cull fields optional and does not drop unknown fields', () => {
  const raw = {
    version: 0,
    assets: [{ id: 'a', originalName: 'a.jpg', favorite: true, customFuture: 1 }]
  }
  const { index, changed } = migrateIndex(raw, null)
  assert.equal(changed, true)
  assert.equal(index.assets[0].favorite, true)
  assert.equal(index.assets[0].rating, undefined, 'additive: older indexes omit rating')
  assert.equal(assetRating(index.assets[0]), 0)
  assert.equal(assetFlag(index.assets[0]), 'none')
  assert.equal(assetColorLabel(index.assets[0]), 'none')
  assert.equal((index.assets[0] as Asset & { customFuture?: number }).customFuture, 1)
})

test('mergeCullFields and consolidate keep the stronger cull state', () => {
  const keep = asset('k', { rating: 2, flag: 'reject', colorLabel: 'none', sha256: 'h', size: 10 })
  const other = asset('o', { rating: 4, flag: 'pick', colorLabel: 'blue', sha256: 'h', size: 10 })
  mergeCullFields(keep, other)
  assert.equal(keep.rating, 4)
  assert.equal(keep.flag, 'pick')
  assert.equal(keep.colorLabel, 'blue')
  const plain: DomainIndex = { ...emptyIndex(null), assets: [asset('k', { rating: 1, sha256: 'h', size: 10 }), asset('o', { rating: 5, flag: 'pick', colorLabel: 'yellow', sha256: 'h', size: 10 })] }
  applyOp([plain], { op: 'consolidate', keep: 'k', remove: ['o'] }, newId)
  assert.equal(plain.assets.length, 1)
  assert.equal(assetRating(plain.assets[0]), 5)
  assert.equal(assetFlag(plain.assets[0]), 'pick')
  assert.equal(assetColorLabel(plain.assets[0]), 'yellow')
})

test('compareCullSlots picks up to 2 or 4 items from selection then list order', () => {
  const list = [asset('a'), asset('b'), asset('c'), asset('d'), asset('e')]
  assert.deepEqual(
    compareCullSlots('2up', [list[2]!, list[0]!], list).map((a) => a.id),
    ['c', 'a']
  )
  assert.deepEqual(
    compareCullSlots('4up', [list[1]!], list).map((a) => a.id),
    ['b', 'a', 'c', 'd']
  )
  assert.deepEqual(compareCullSlots('off', list, list), [])
})
