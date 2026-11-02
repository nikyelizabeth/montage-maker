import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COLOR_VERSION } from '../src/shared/color'
import {
  PREP_VERSION,
  applyOp,
  duplicateGroups,
  duplicateSizes,
  emptyIndex,
  migrateIndex,
  queryAssets,
  DEFAULT_QUERY,
  requeue,
  sourceKey,
  stepsFor,
  stepsNeeded,
  type Asset,
  type DomainIndex
} from '../src/shared/library'

let n = 0
const newId = (): string => `id${++n}`

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'video',
  storage: { type: 'reference', path: `C:\\m\\${id}.mp4` },
  originalName: `${id}.mp4`,
  size: 100,
  mtimeMs: 1_700_000_000_000,
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'queued',
  version: 1,
  origin: 'import',
  ...extra
})

test('policies ask for the steps that suit each kind of file', () => {
  assert.deepEqual(stepsFor('pause', asset('a')), [])
  assert.deepEqual(stepsFor('basic', asset('a', { hasAudio: true })), ['meta', 'thumb'])
  assert.deepEqual(stepsFor('balanced', asset('a', { hasAudio: true })), ['meta', 'thumb', 'wave'])
  assert.deepEqual(stepsFor('balanced', asset('a', { hasAudio: false })), ['meta', 'thumb'])
  assert.deepEqual(stepsFor('editing', asset('a', { hasAudio: true })), ['meta', 'thumb', 'wave', 'proxy'])
  assert.deepEqual(stepsFor('editing', asset('s', { kind: 'audio', originalName: 's.mp3' })), ['meta', 'wave'])
  assert.deepEqual(stepsFor('editing', asset('p', { kind: 'image', originalName: 'p.png' })), ['meta', 'thumb'])
  assert.deepEqual(stepsFor('editing', asset('h', { kind: 'image', originalName: 'h.HEIC' })), ['meta', 'thumb', 'proxy'])
  assert.deepEqual(stepsFor('editing', asset('g', { kind: 'gif', originalName: 'g.gif' })), ['meta', 'thumb', 'proxy'])
})

test('finished steps are kept until the file, the asset version or the pipeline changes', () => {
  const a = asset('a', { hasAudio: true, colorV: COLOR_VERSION })
  a.prepared = { v: PREP_VERSION, steps: ['meta', 'thumb'], source: sourceKey(a), version: 1 }
  assert.deepEqual(stepsNeeded('basic', a), [])
  // Prepared before colours were detected: only the details are read again, not a full re-prepare.
  assert.deepEqual(stepsNeeded('balanced', { ...a, colorV: undefined }), ['meta', 'wave'])
  assert.deepEqual(stepsNeeded('balanced', a), ['wave'])
  assert.deepEqual(stepsNeeded('balanced', { ...a, mtimeMs: a.mtimeMs + 5000 }), ['meta', 'thumb', 'wave'])
  assert.deepEqual(stepsNeeded('balanced', { ...a, size: 101 }), ['meta', 'thumb', 'wave'])
  assert.deepEqual(stepsNeeded('basic', { ...a, version: 2 }), ['meta', 'thumb'])
  assert.deepEqual(stepsNeeded('basic', { ...a, prepared: { ...a.prepared, v: PREP_VERSION + 1 } }), ['meta', 'thumb'])
})

test('requeue: queued, ready and attention; attention items wait to be retried', () => {
  const done = asset('done', { colorV: COLOR_VERSION })
  done.prepared = { v: PREP_VERSION, steps: ['meta', 'thumb'], source: sourceKey(done), version: 1 }
  const ix: DomainIndex = {
    ...emptyIndex(null),
    assets: [done, asset('new', { prep: 'ready' }), asset('gone', { missing: true }), asset('bad', { prep: 'attention', prepError: 'Unreadable.' })]
  }
  const sec: DomainIndex = { ...emptyIndex('D'), assets: [asset('x', { prep: 'ready', colorV: COLOR_VERSION, prepared: { v: PREP_VERSION, steps: ['meta', 'thumb'], source: '100|1700000000000', version: 1 } })] }
  const changed = requeue([ix, sec], 'basic')
  assert.deepEqual(changed, [null])
  const by = Object.fromEntries(ix.assets.map((a) => [a.id, a]))
  assert.equal(by.done.prep, 'ready')
  assert.equal(by.new.prep, 'queued')
  assert.equal(by.gone.prep, 'attention')
  assert.equal(by.gone.prepError, 'The file is missing.')
  assert.equal(by.bad.prep, 'attention')
  assert.equal(by.bad.prepError, 'Unreadable.')
  // Retrying by id clears the attention state.
  assert.deepEqual(requeue([ix], 'basic', new Set(['bad'])), [null])
  assert.equal(by.bad.prep, 'queued')
  assert.equal(by.bad.prepError, undefined)
  // A stricter policy queues the extra step; Pause has nothing to do.
  assert.deepEqual(requeue([ix, sec], 'balanced'), [])
  by.done.hasAudio = true
  assert.deepEqual(requeue([ix], 'balanced'), [null])
  assert.equal(by.done.prep, 'queued')
  assert.deepEqual(requeue([ix], 'pause'), [])
  assert.equal(by.done.prep, 'queued')
})

test('only sizes shared by present files are hashed', () => {
  const s = duplicateSizes([asset('a'), asset('b'), asset('c', { size: 7 }), asset('d', { size: 7, missing: true }), asset('e', { size: 0 }), asset('f', { size: 0 })])
  assert.deepEqual([...s], [100])
})

test('exact duplicates need the same size and hash; copies kept first; keep-all hides a group', () => {
  const list = [
    asset('r1', { sha256: 'h1', importedAt: '2026-01-01' }),
    asset('c1', { sha256: 'h1', storage: { type: 'object', object: 'o1', encrypted: false }, importedAt: '2026-02-01' }),
    asset('r2', { sha256: 'h1', importedAt: '2025-12-01' }),
    asset('other', { sha256: 'h1', size: 200 }),
    asset('nohash'),
    asset('gone', { sha256: 'h1', missing: true }),
    asset('k1', { sha256: 'h2', size: 50, keepDuplicate: true }),
    asset('k2', { sha256: 'h2', size: 50, keepDuplicate: true })
  ]
  const groups = duplicateGroups(list)
  assert.deepEqual(groups, [{ ids: ['c1', 'r2', 'r1'], size: 100 }])
  assert.deepEqual(duplicateGroups(list, new Set(['k1'])), [])
  assert.equal(duplicateGroups(list, new Set(['r1'])).length, 1)
  // A new identical file brings a kept group back.
  assert.equal(duplicateGroups([...list, asset('k3', { sha256: 'h2', size: 50 })]).length, 2)
  // The duplicates filter uses the same rule.
  const ix: DomainIndex = { ...emptyIndex(null), assets: list }
  const view = queryAssets({ folders: [], collections: [], recent: [], assets: list }, { ...DEFAULT_QUERY, status: 'duplicates' })
  assert.deepEqual(view.map((a) => a.id).sort(), ['c1', 'r1', 'r2'])
  assert.equal(ix.assets.length, list.length)
})

test('consolidate keeps one exact duplicate and carries favourites, tags, titles and collections', () => {
  const plain: DomainIndex = {
    ...emptyIndex(null),
    assets: [
      asset('keep', { sha256: 'h', tags: ['a'] }),
      asset('dup', { sha256: 'h', favorite: true, tags: ['b'], title: 'Holiday', storage: { type: 'object', object: 'o', encrypted: false } }),
      asset('diff', { sha256: 'z' })
    ],
    collections: [{ id: 'C', name: 'C', assetIds: ['dup', 'keep'], createdAt: '' }]
  }
  const sec: DomainIndex = { ...emptyIndex('D'), assets: [asset('secret', { sha256: 'h' })] }
  const all = [plain, sec]
  assert.match(applyOp(all, { op: 'consolidate', keep: 'keep', remove: ['secret'] }, newId).error!, /different protection areas/)
  assert.match(applyOp(all, { op: 'consolidate', keep: 'keep', remove: ['diff'] }, newId).error!, /exact duplicates/)
  assert.match(applyOp(all, { op: 'consolidate', keep: 'keep', remove: ['nope'] }, newId).error!, /locked or no longer exist/)
  const r = applyOp(all, { op: 'consolidate', keep: 'keep', remove: ['dup'] }, newId)
  assert.equal(r.error, undefined)
  assert.deepEqual(r.changed, [null])
  assert.deepEqual(
    r.removed.map((a) => a.id),
    ['dup']
  )
  const k = plain.assets.find((a) => a.id === 'keep')!
  assert.equal(k.favorite, true)
  assert.deepEqual(k.tags, ['a', 'b'])
  assert.equal(k.title, 'Holiday')
  assert.deepEqual(plain.collections[0].assetIds, ['keep'])
  assert.deepEqual(
    plain.assets.map((a) => a.id),
    ['keep', 'diff']
  )
  assert.equal(sec.assets.length, 1)
})

test('keep all marks and unmarks a duplicate group', () => {
  const ix: DomainIndex = { ...emptyIndex(null), assets: [asset('a', { sha256: 'h' }), asset('b', { sha256: 'h' })] }
  applyOp([ix], { op: 'keepDuplicates', ids: ['a', 'b'], keep: true }, newId)
  assert.deepEqual(duplicateGroups(ix.assets), [])
  applyOp([ix], { op: 'keepDuplicates', ids: ['a'], keep: false }, newId)
  assert.equal(duplicateGroups(ix.assets).length, 1)
})

test('items interrupted while processing are queued again when the index is read', () => {
  const raw = { ...emptyIndex(null), assets: [asset('a', { prep: 'processing' }), asset('b', { prep: 'ready' })] }
  const { index, changed } = migrateIndex(JSON.parse(JSON.stringify(raw)), null)
  assert.equal(changed, true)
  assert.deepEqual(
    index.assets.map((a) => a.prep),
    ['queued', 'ready']
  )
})
