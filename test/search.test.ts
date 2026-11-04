import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Embedder, type EmbedApi } from '../src/main/library/embedder'
import { LibraryStore } from '../src/main/library/store'
import { VEC_DIM, quantise } from '../src/main/library/vectors'
import { QueryCache, modelKey, normaliseQuery, rankByMeaning } from '../src/main/index/semantic'
import type { Asset, DomainIndex } from '../src/shared/library'
import type { MediaAnalysis } from '../src/shared/mediaIndex'
import { promptFor } from '../src/shared/vocabulary'

const DOM = 'ab'.repeat(16)
const MODEL = { id: 'clip-test', revision: 'r1' }
const KEY = modelKey(MODEL)

/** Unit vector pointing at axis `at`, tilted towards axis `at + 1` by `tilt` (0 = exactly on the axis). */
const axis = (at: number, tilt = 0): Float32Array => {
  const v = new Float32Array(VEC_DIM)
  v[at] = Math.cos(tilt)
  if (tilt) v[at + 1] = Math.sin(tilt)
  return v
}
const item = (id: string, ...vs: Float32Array[]): { id: string; vecs: ReturnType<typeof quantise>[] } => ({ id, vecs: vs.map((v) => quantise(v)) })

test('rankByMeaning: best match first, ties by id, weak matches and the long tail are cut', () => {
  const q = axis(0)
  const r = rankByMeaning(q, [item('far', axis(5)), item('b', axis(0, 0.1)), item('a', axis(0, 0.1)), item('best', axis(0)), item('mid', axis(0, 0.5))])
  assert.deepEqual(r.map((x) => x.id), ['best', 'a', 'b']) // 'mid' (cos 0.88) is outside the band of 0.08 below 1.0; 'far' is below the floor
  assert.ok(r[0].score > 0.99)
  assert.deepEqual(rankByMeaning(q, []), [])
  assert.deepEqual(rankByMeaning(q, [item('far', axis(5))]), [])
})

test('rankByMeaning: a video counts by its best frame; the limit applies', () => {
  const q = axis(0)
  const r = rankByMeaning(q, [item('vid', axis(7), axis(0, 0.05), axis(9))])
  assert.deepEqual(r.map((x) => x.id), ['vid'])
  const many = Array.from({ length: 100 }, (_, i) => item(`i${String(i).padStart(3, '0')}`, axis(0)))
  assert.equal(rankByMeaning(q, many).length, 60)
  assert.equal(rankByMeaning(q, many, { max: 5 }).length, 5)
  assert.equal(rankByMeaning(q, [item('x', axis(0, 0.5))], { min: 0.95 }).length, 0)
})

test('query cache keeps the last 20, refreshes on use, and clear drops all', () => {
  const c = new QueryCache(20)
  for (let i = 0; i < 25; i++) c.set(`q${i}`, axis(i))
  assert.equal(c.size, 20)
  assert.equal(c.get('q0'), undefined)
  assert.ok(c.get('q5'))
  c.set('new', axis(1)) // q5 was used last, so q6 is the oldest and goes
  assert.ok(c.get('q5'))
  assert.equal(c.get('q6'), undefined)
  c.clear()
  assert.equal(c.size, 0)
})

test('normaliseQuery: control characters, spacing, case and length', () => {
  assert.equal(normaliseQuery('  Red\u0000  CAR\n'), 'red car')
  assert.equal(normaliseQuery('x'.repeat(500)).length, 120)
  assert.equal(normaliseQuery('\u0001\u0002'), '')
})

const analysis = (): MediaAnalysis => ({ v: 2, at: 'x', source: '10|20', version: 1, semantic: { model: KEY, at: 'x', tags: [] } }) as MediaAnalysis
const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({ id, prep: 'ready', version: 1, kind: 'image', size: 10, mtimeMs: 20, storage: { type: 'reference' }, tags: [], analysis: analysis(), ...extra }) as unknown as Asset
const index = (domain: string | null, assets: Asset[]): DomainIndex => ({ domain, assets, folders: [], collections: [], references: [], recent: [] }) as unknown as DomainIndex

async function withStore(fn: (s: LibraryStore) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-srch-'))
  try {
    await fn(await LibraryStore.create(dir))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function embedderWith(o: { texts: string[]; locked?: Set<string>; on?: { v: boolean } }): Embedder {
  const on = o.on ?? { v: true }
  const api: EmbedApi = {
    embedImage: async () => axis(0),
    embedText: async (t) => {
      o.texts.push(t)
      return t === promptFor('dog') ? axis(0) : axis(300)
    }
  }
  return new Embedder({
    api,
    model: () => MODEL,
    enabled: () => on.v,
    src: () => 'f.jpg',
    isUnlocked: (d) => !o.locked?.has(d),
    keyFor: () => null
  })
}

test('search: ranks usable items, skips old-model, missing and locked-area items, caches the query', async () => {
  await withStore(async (s) => {
    const old = asset('old', { analysis: { ...analysis(), semantic: { model: 'other@x#v1', at: 'x', tags: [] } } })
    const plain = index(null, [asset('dog1'), asset('cat1'), old, asset('gone', { missing: true } as Partial<Asset>)])
    const prot = index(DOM, [asset('secret')])
    s.openIndexes = () => [plain, prot]
    const set = (await s.loadVectors(null, () => null)).vectors
    set.set('dog1', [quantise(axis(0))])
    set.set('cat1', [quantise(axis(50))])
    set.set('old', [quantise(axis(0))])
    set.set('gone', [quantise(axis(0))])
    const key = Buffer.alloc(32, 1)
    const protectedSet = (await s.loadVectors(DOM,() => key)).vectors
    protectedSet.set('secret', [quantise(axis(0))])
    const texts: string[] = []
    const locked = new Set<string>()
    const e = embedderWith({ texts, locked })
    assert.deepEqual(await e.search(s, ' Dog '), ['dog1', 'secret'])
    assert.deepEqual(await e.search(s, 'dog'), ['dog1', 'secret'])
    assert.deepEqual(texts, [promptFor('dog')]) // second call came from the cache
    locked.add(DOM)
    assert.deepEqual(await e.search(s, 'dog'), ['dog1']) // a locked area is empty, not counted
    e.dropQueries()
    await e.search(s, 'dog')
    assert.equal(texts.length, 2)
  })
})

test('search: nothing when off, when the words are empty, or when the model fails; nothing is cached after a lock', async () => {
  await withStore(async (s) => {
    s.openIndexes = () => [index(null, [asset('dog1')])]
    ;(await s.loadVectors(null, () => null)).vectors.set('dog1', [quantise(axis(0))])
    const texts: string[] = []
    const on = { v: false }
    const e = embedderWith({ texts, on })
    assert.deepEqual(await e.search(s, 'dog'), [])
    assert.equal(texts.length, 0)
    on.v = true
    assert.deepEqual(await e.search(s, '   '), [])
    assert.deepEqual(await e.search(s, 'dog'), ['dog1'])

    const failing = new Embedder({ api: { embedImage: async () => axis(0), embedText: async () => { throw new Error('stopped') } }, model: () => MODEL, enabled: () => true, src: () => '', isUnlocked: () => true, keyFor: () => null })
    assert.deepEqual(await failing.search(s, 'dog'), [])
    const noModel = new Embedder({ api: failing['d' as never] as never, model: () => null, enabled: () => true, src: () => '', isUnlocked: () => true, keyFor: () => null })
    assert.deepEqual(await noModel.search(s, 'dog'), [])
  })
})
