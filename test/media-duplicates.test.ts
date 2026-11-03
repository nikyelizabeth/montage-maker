import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mediaDuplicateGroups, normalisePath, sizeCandidates, type DupItem } from '../src/shared/mediaDuplicates'
import { scanMediaDuplicates, type DupScanDeps } from '../src/main/mediaDuplicates'

const it = (id: string, path: string, o: Partial<DupItem> = {}): DupItem => ({ id, path, size: 10, ...o })

test('groups by path, asset id and content; reasons ranked', () => {
  const items = [
    it('a', 'C:\\V\\one.mp4', { size: 5 }),
    it('b', 'c:/v/ONE.mp4', { size: 5 }),
    it('c', 'D:\\x.mp4', { size: 7, assetId: 'L1' }),
    it('d', 'E:\\y.mp4', { size: 7, assetId: 'L1' }),
    it('e', 'F:\\p.mp4', { size: 9 }),
    it('f', 'G:\\q.mp4', { size: 9 }),
    it('g', 'H:\\r.mp4', { size: 9 }),
    it('s', 'S:\\similar.mp4', { size: 9 })
  ]
  const hash = (i: DupItem): string | undefined => ({ e: 'h', f: 'h', g: 'z', s: undefined } as Record<string, string | undefined>)[i.id]
  const g = mediaDuplicateGroups(items, hash)
  assert.deepEqual(g.map((x) => [x.ids, x.reason]), [[['a', 'b'], 'path'], [['c', 'd'], 'asset'], [['e', 'f'], 'content']])
  assert.equal(normalisePath('C:/A/b\\'), 'c:\\a\\b')
})

test('protected and plain entries never link by content', () => {
  const items = [it('p', 'mm-protected://1', { protected: true }), it('f', 'C:\\a.mp4')]
  assert.deepEqual(mediaDuplicateGroups(items, () => 'same'), [])
  const two = [it('p1', 'mm-protected://1', { protected: true }), it('p2', 'mm-protected://2', { protected: true })]
  assert.equal(mediaDuplicateGroups(two, () => 'same').length, 1)
  assert.equal(mediaDuplicateGroups(two, () => undefined).length, 0)
})

test('sizeCandidates keeps only shared sizes and drops missing/empty', () => {
  const c = sizeCandidates([it('a', 'a', { size: 1 }), it('b', 'b', { size: 1 }), it('c', 'c', { size: 2 }), it('d', 'd', { size: 0 }), it('e', 'e', { size: 0 }), it('m', 'm', { size: 1, missing: true })])
  assert.deepEqual(c.map((x) => x.id), ['a', 'b'])
})

function deps(files: Record<string, { size: number; content: string }>, cache: Map<string, string> = new Map()): DupScanDeps & { hashed: string[] } {
  const hashed: string[] = []
  return {
    hashed,
    stat: async (p) => (files[p] ? { size: files[p].size, mtime: 1 } : null),
    cachedHash: async (p) => cache.get(p),
    saveHash: async (p, _s, _m, h) => void cache.set(p, h),
    hash: async (p, _sig, onBytes) => {
      hashed.push(p)
      onBytes(files[p].size)
      return files[p].content
    },
    libraryHash: (id) => (id === 'A1' ? 'lib' : id === 'A2' ? 'lib' : undefined)
  }
}

test('scan hashes only same-size files and reuses recorded hashes', async () => {
  const files = { 'a': { size: 4, content: 'X' }, 'b': { size: 4, content: 'X' }, 'c': { size: 4, content: 'Y' }, 'd': { size: 99, content: 'Z' } }
  const cache = new Map([['c', 'Y']])
  const d = deps(files, cache)
  const g = await scanMediaDuplicates(['a', 'b', 'c', 'd'].map((id) => ({ id, path: id })), d, new AbortController().signal)
  assert.deepEqual(d.hashed, ['a', 'b'])
  assert.deepEqual(g.map((x) => x.ids), [['a', 'b']])
  assert.equal(cache.get('a'), 'X')
  // second run: nothing re-hashed
  const d2 = deps(files, cache)
  await scanMediaDuplicates(['a', 'b', 'c'].map((id) => ({ id, path: id })), d2, new AbortController().signal)
  assert.deepEqual(d2.hashed, [])
})

test('scan: cancel returns nothing; protected items use only the Library hash and are never hashed or saved', async () => {
  const files = { a: { size: 4, content: 'X' }, b: { size: 4, content: 'X' } }
  const ac = new AbortController()
  const d = deps(files)
  d.hash = async (p, _s, n) => {
    n(4)
    ac.abort()
    return files[p as 'a'].content
  }
  assert.deepEqual(await scanMediaDuplicates(['a', 'b'].map((id) => ({ id, path: id })), d, ac.signal), [])

  const d2 = deps({})
  const cache: string[] = []
  d2.saveHash = async (p) => void cache.push(p)
  const prot = [
    { id: 'p1', path: 'mm-protected://1', size: 8, assetId: 'A1', protected: true },
    { id: 'p2', path: 'mm-protected://2', size: 8, assetId: 'A2', protected: true },
    { id: 'p3', path: 'mm-protected://3', size: 8, assetId: 'A3', protected: true }
  ]
  const g = await scanMediaDuplicates(prot, d2, new AbortController().signal)
  assert.deepEqual(g.map((x) => x.ids), [['p1', 'p2']])
  assert.deepEqual(d2.hashed, [])
  assert.deepEqual(cache, [])
  // locked: no library hashes -> no content groups
  const locked = { ...d2, libraryHash: () => undefined }
  assert.deepEqual(await scanMediaDuplicates(prot, locked, new AbortController().signal), [])
})
