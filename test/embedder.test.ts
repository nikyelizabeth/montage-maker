import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Embedder, frameArgs, type EmbedApi } from '../src/main/library/embedder'
import { indexGuard } from '../src/main/library/commit'
import { LibraryStore } from '../src/main/library/store'
import { VEC_DIM, quantise, type QVec } from '../src/main/library/vectors'
import { frameTimes, meanUnit, modelKey, needsEmbedding, orphanVectorIds, refineNearDuplicates, usableVectors, zeroShotTags, type VocabVec } from '../src/main/index/semantic'
import { buildSf4IndexEntry, sf4IndexTerms } from '../src/main/index/sf4Index'
import type { Asset, DomainIndex } from '../src/shared/library'
import { analysisTerms, getAnalyser, mergeAnalysis, registerTranscriber, sf4AnalyserReports, type MediaAnalysis } from '../src/shared/mediaIndex'
import { VOCABULARY, promptFor } from '../src/shared/vocabulary'

const MODEL = { id: 'clip-test', revision: 'r1' }
const KEY = modelKey(MODEL)

/** One-hot unit vector chosen by the text, so "image of dog" and the prompt "a photo of dog" coincide. */
const hot = (text: string): Float32Array => {
  const v = new Float32Array(VEC_DIM)
  const word = text.startsWith(promptFor(''))? text.slice(promptFor('').length) : null
  const at = word !== null && VOCABULARY.includes(word) ? VOCABULARY.indexOf(word) : 400 + (createHash('sha1').update(text).digest().readUInt16LE(0) % 100)
  v[at] = 1
  return v
}
const fakeApi = (hooks: { onImage?: () => void } = {}): EmbedApi => ({
  embedText: async (t) => hot(t),
  embedImage: async (b) => {
    hooks.onImage?.()
    return hot(promptFor(Buffer.from(b).toString()))
  }
})

const analysis = (extra: Partial<MediaAnalysis> = {}): MediaAnalysis => ({ v: 2, at: 'x', source: '10|20', version: 1, ...extra })
const asset = (id: string, extra: Partial<Asset> = {}): Asset =>
  ({ id, prep: 'ready', version: 1, kind: 'image', size: 10, mtimeMs: 20, storage: { type: 'reference' }, tags: ['mine'], analysis: analysis(), ...extra }) as unknown as Asset
const index = (domain: string | null, assets: Asset[]): DomainIndex => ({ domain, assets, folders: [], collections: [], references: [], recent: [] }) as unknown as DomainIndex

const domain = randomBytes(16).toString('hex')
const areaKey = randomBytes(32)

async function withStore(fn: (s: LibraryStore) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-emb-'))
  try {
    await fn(await LibraryStore.create(dir))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function embedder(o: { api?: EmbedApi; frameOf?: (at: number | null) => string; locked?: { v: boolean }; enabled?: boolean; model?: boolean } = {}): Embedder {
  const locked = o.locked ?? { v: false }
  return new Embedder({
    api: o.api ?? fakeApi(),
    model: () => (o.model === false ? null : MODEL),
    enabled: () => o.enabled !== false,
    src: () => 'file.jpg',
    isUnlocked: () => !locked.v,
    keyFor: () => (locked.v ? null : areaKey),
    frame: async (_f, _k, at) => Buffer.from(o.frameOf?.(at) ?? 'dog')
  })
}

test('zero-shot tags: the closest word wins, an even spread gives none', () => {
  const vocab: VocabVec[] = ['dog', 'cat', 'sky'].map((w) => ({ word: w, vec: hot(promptFor(w)) }))
  assert.deepEqual(zeroShotTags(hot(promptFor('cat')), vocab), ['cat'])
  const even = new Float32Array(VEC_DIM)
  for (const w of vocab) for (let i = 0; i < VEC_DIM; i++) even[i] += w.vec[i] / Math.sqrt(3)
  assert.equal(zeroShotTags(even, vocab, { max: 5 }).length, 3)
  assert.deepEqual(zeroShotTags(even, vocab, { min: 0.5 }), [])
  assert.deepEqual(zeroShotTags(even, []), [])
})

test('mean vector is unit length; empty or cancelling input gives null', () => {
  const m = meanUnit([hot('a'), hot('b')])!
  assert.ok(Math.abs(m.reduce((s, x) => s + x * x, 0) - 1) < 1e-5)
  assert.equal(meanUnit([]), null)
  const neg = hot('a').map((x) => -x)
  assert.equal(meanUnit([hot('a'), neg]), null)
})

test('frame times: images take one frame; videos at most 5 spread keyframes, else the middle', () => {
  assert.deepEqual(frameTimes('image', null, undefined), [null])
  assert.deepEqual(frameTimes('video', 10, undefined), [5])
  assert.deepEqual(frameTimes('video', 10, [1, 2, 3]), [1, 2, 3])
  const many = frameTimes('video', 100, Array.from({ length: 20 }, (_, i) => i * 4))
  assert.equal(many.length, 5)
  assert.equal(many[0], 0)
  assert.equal(many[4], 76)
  assert.deepEqual(frameTimes('video', 10, [99, -1]), [5])
})

test('frame arguments: seek only for video, JPEG on stdout', () => {
  const v = frameArgs('a.mp4', 'video', 3.5)
  assert.ok(v.includes('-ss') && v.includes('pipe:1') && v.includes('mjpeg'))
  assert.ok(!frameArgs('a.jpg', 'image', null).includes('-ss'))
  assert.ok(frameArgs('a.mp4', 'video', 0).indexOf('-ss') < 0)
})

test('needsEmbedding: stale on a new model, missing vectors, changed file; not for errors, audio or a failed item', () => {
  const vecs = new Map<string, QVec[]>([['a', []]])
  const done = (extra: Partial<Asset> = {}): Asset => asset('a', { analysis: analysis({ semantic: { model: KEY, at: 'x', tags: [] } }), ...extra })
  assert.equal(needsEmbedding(asset('a'), KEY, vecs), true)
  assert.equal(needsEmbedding(done(), KEY, vecs), false)
  assert.equal(needsEmbedding(done(), modelKey({ ...MODEL, revision: 'r2' }), vecs), true)
  assert.equal(needsEmbedding(done(), KEY, new Map()), true)
  assert.equal(needsEmbedding(done({ mtimeMs: 21 }), KEY, vecs), false) // analysis itself is stale first
  assert.equal(needsEmbedding(asset('a', { analysis: analysis({ error: 'x' }) }), KEY, vecs), false)
  assert.equal(needsEmbedding(asset('a', { kind: 'audio' }), KEY, vecs), false)
  assert.equal(needsEmbedding(asset('a', { analysis: analysis({ semantic: { model: KEY, at: 'x', tags: [], failed: true } }) }), KEY, new Map()), false)
})

test('tags are searchable terms and survive a re-analysis of the same file, not of a changed one', () => {
  const sem = { model: KEY, at: 'x', tags: ['dog', 'park'] }
  const prev = analysis({ semantic: sem })
  assert.match(analysisTerms(prev), /dog park/)
  assert.deepEqual(mergeAnalysis(prev, analysis()).semantic, sem)
  assert.equal(mergeAnalysis(prev, analysis({ source: '11|20' })).semantic, undefined)
})

test('embeds an image: vectors and tags land together, user tags untouched', async () => {
  await withStore(async (s) => {
    const a = asset('img-1')
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const e = embedder()
    const next = await e.pick(s)
    assert.equal(next?.a, a)
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'done')
    assert.deepEqual(a.analysis!.semantic!.tags, ['dog'])
    assert.equal(a.analysis!.semantic!.model, KEY)
    assert.deepEqual(a.tags, ['mine'])
    const rec = s.vectors(null)!.get('img-1')!
    assert.equal(rec.length, 2) // mean + one frame
    assert.equal(await e.pick(s), null)
    await e.save(s, [null])
    s.unloadVectors('plain' as never)
    s.vectors(null)!.clear()
    const back = await s.loadVectors(null, () => null)
    assert.equal(back.vectors.get('img-1')!.length, 2)
  })
})

test('embeds a video from up to five keyframes; mean vector first', async () => {
  await withStore(async (s) => {
    const a = asset('vid-1', { kind: 'video', duration: 60, analysis: analysis({ keyframes: [1, 2, 3, 4, 5, 6, 7, 8, 9] }) })
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const seen: (number | null)[] = []
    const e = embedder({ frameOf: (at) => (seen.push(at), at !== null && at < 5 ? 'dog' : 'cat') })
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'done')
    assert.equal(seen.length, 5)
    assert.equal(s.vectors(null)!.get('vid-1')!.length, 6)
    // 3 of 5 frames show a cat: the mean vector, and so the first tag, follows the majority.
    assert.equal(a.analysis!.semantic!.tags[0], 'cat')
    const rec = s.vectors(null)!.get('vid-1')!
    assert.ok(rec[0].q.some((x) => x !== 0))
  })
})

test('lock during embedding writes nothing', async () => {
  await withStore(async (s) => {
    const locked = { v: false }
    const a = asset('p-1', { storage: { type: 'object', encrypted: true } as Asset['storage'] })
    const ix = index(domain, [a])
    s.openIndexes = () => [ix]
    const e = embedder({ locked, api: fakeApi({ onImage: () => void (locked.v = true) }) })
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'stopped')
    assert.equal(a.analysis!.semantic, undefined)
    assert.equal(s.vectors(domain)?.has('p-1') ?? false, false)
    // locked areas are not picked or loaded at all
    assert.equal(await e.pick(s), null)
  })
})

test('an item changed while embedding is not written (picked again later)', async () => {
  await withStore(async (s) => {
    const a = asset('c-1')
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const e = embedder({ api: fakeApi({ onImage: () => indexGuard.invalidate(['c-1']) }) })
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'changed')
    assert.equal(a.analysis!.semantic, undefined)
    assert.equal(s.vectors(null)!.size, 0)
  })
})

test('an unreadable item is recorded once as failed; a missing model or off switch picks nothing', async () => {
  await withStore(async (s) => {
    const a = asset('f-1')
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const bad = new Embedder({
      api: { embedText: async (t) => hot(t), embedImage: async () => Promise.reject(new Error('bad frame')) },
      model: () => MODEL,
      enabled: () => true,
      src: () => 'f.jpg',
      isUnlocked: () => true,
      keyFor: () => areaKey,
      frame: async () => Buffer.from('x')
    })
    assert.equal(await bad.embedAsset(s, ix, a, new AbortController().signal), 'done')
    assert.equal(a.analysis!.semantic!.failed, true)
    assert.equal(await bad.pick(s), null)
    const fresh = asset('f-2')
    ix.assets.push(fresh)
    assert.equal(await embedder({ enabled: false }).pick(s), null)
    assert.equal(await embedder({ model: false }).pick(s), null)
    assert.equal((await embedder().pick(s))?.a, fresh)
  })
})

const qv = (word: string): QVec[] => [quantise(hot(promptFor(word)))]

test('near-duplicate groups are refined by meaning: a different-looking member is split off', () => {
  const vectors = new Map<string, QVec[]>([
    ['a', qv('dog')],
    ['b', qv('dog')],
    ['c', qv('cat')],
    ['d', qv('cat')]
  ])
  assert.deepEqual(refineNearDuplicates([['a', 'b', 'c', 'd']], vectors), [
    ['a', 'b'],
    ['c', 'd']
  ])
  // no vector = cannot be confirmed; fewer than two confirmed = no group
  assert.deepEqual(refineNearDuplicates([['a', 'b', 'zz']], vectors), [['a', 'b']])
  assert.deepEqual(refineNearDuplicates([['a', 'c']], vectors), [])
  assert.deepEqual(refineNearDuplicates([['a', 'nope']], vectors), [])
})

test('stale logic: old-model vectors are not usable, orphans are named', () => {
  const vectors = new Map<string, QVec[]>([
    ['old', qv('dog')],
    ['ok', qv('dog')],
    ['gone', qv('dog')],
    ['nosem', qv('dog')]
  ])
  const old = asset('old', { analysis: analysis({ semantic: { model: 'other@r0#v1', at: 'x', tags: [] } }) })
  const ok = asset('ok', { analysis: analysis({ semantic: { model: KEY, at: 'x', tags: [] } }) })
  const nosem = asset('nosem')
  assert.equal(usableVectors(old, KEY, vectors), undefined)
  assert.ok(usableVectors(ok, KEY, vectors))
  assert.deepEqual(orphanVectorIds([old, ok, nosem], vectors).sort(), ['gone', 'nosem'])
  assert.equal(needsEmbedding(old, KEY, vectors), true)
})

test('pick prunes orphan vectors once and rewrites the file; kept items survive', async () => {
  await withStore(async (s) => {
    const keep = asset('keep', { analysis: analysis({ semantic: { model: KEY, at: 'x', tags: [] } }) })
    const ix = index(null, [keep])
    s.openIndexes = () => [ix]
    const set = (await s.loadVectors(null, () => null)).vectors
    set.set('keep', qv('dog'))
    set.set('orphan', qv('cat'))
    await s.saveVectors(null)
    assert.equal(await embedder().pick(s), null)
    assert.deepEqual([...s.vectors(null)!.keys()], ['keep'])
    s.vectors(null)!.clear()
    assert.deepEqual([...(await s.loadVectors(null, () => null)).vectors.keys()], ['keep'])
  })
})

test('crash during a vector write: a cut file loads as empty (damaged) and its items are embedded again', async () => {
  await withStore(async (s) => {
    const a = asset('x-1')
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const e = embedder()
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'done')
    await e.save(s, [null])
    const file = path.join(s.root, 'vec-plain.bin')
    const bytes = await readFile(file)
    await writeFile(file, bytes.subarray(0, Math.floor(bytes.length / 2))) // what a power cut leaves
    const back = await s.loadVectors(null, () => null)
    assert.equal(back.damaged, true)
    assert.equal(back.vectors.size, 0)
    // the index still says "embedded" but the vector is gone: the item is picked again
    assert.equal((await e.pick(s))?.a, a)
  })
})

test('lock between embedding and saving writes no vector file', async () => {
  await withStore(async (s) => {
    const locked = { v: false }
    const a = asset('p-2', { storage: { type: 'object', encrypted: true } as Asset['storage'] })
    const ix = index(domain, [a])
    s.openIndexes = () => [ix]
    const e = embedder({ locked })
    assert.equal(await e.embedAsset(s, ix, a, new AbortController().signal), 'done')
    locked.v = true
    await e.save(s, [domain])
    assert.deepEqual((await readdir(s.root)).filter((f) => f.startsWith('vec-')), [])
    locked.v = false
    await e.save(s, [domain])
    assert.equal((await readdir(s.root)).filter((f) => f.startsWith('vec-')).length, 1)
  })
})

test('the vocabulary is non-trivial and has no duplicates', () => {
  assert.ok(VOCABULARY.length >= 250 && VOCABULARY.length <= 340, `vocabulary has ${VOCABULARY.length} words`)
  assert.equal(new Set(VOCABULARY).size, VOCABULARY.length)
})

test('library-semantic analyser is registered on the shared analysis-cache (CLIP vectors stay per-domain)', () => {
  const reg = getAnalyser('library-semantic')
  assert.ok(reg && reg.sink === 'library-asset' && reg.status === 'active')
  assert.equal(getAnalyser('library-tier1')?.version, 2)
})

test('SF-4 analyser honesty: reserved OCR/objects unavailable; colour/motion/semantic active; faces user-named only; speech hook needs engine', () => {
  registerTranscriber(null)
  const reports = sf4AnalyserReports()
  const by = Object.fromEntries(reports.map((r) => [r.signal, r]))
  assert.equal(by.ocr?.available, false)
  assert.match(by.ocr?.reason ?? '', /optional pack not installed/)
  assert.equal(by.objects?.available, false)
  assert.equal(by.semantic?.available, true)
  assert.equal(by.colour?.available, true)
  assert.equal(by.motion?.available, true)
  assert.equal(by.scenes?.available, true)
  assert.equal(by.faces?.available, true)
  assert.match(by.faces?.reason ?? '', /user-named face groups only/)
  assert.equal(by.faces?.status, 'reserved')
  assert.equal(by.speech?.available, false)
  assert.match(by.speech?.reason ?? '', /no speech engine registered/)
  assert.equal(getAnalyser('colour')?.status, 'active')
  assert.equal(getAnalyser('motion')?.status, 'active')
})

test('SF-4 index builder: indexes Tier-1 colour/motion/scenes + CLIP tags + user face groups; never invents OCR/objects', () => {
  const a = analysis({
    scenes: [1, 4],
    brightness: { mean: 0.2, label: 'dark' },
    pace: 'busy',
    semantic: { model: KEY, at: 't', tags: ['beach', 'sea'] },
    faceGroups: ['Cast A', ''],
    transcript: { lang: 'en', by: 'none', segments: [{ start: 0, end: 1, text: 'hello' }] }
  })
  const entry = buildSf4IndexEntry('clip1', a)
  assert.deepEqual(entry.signals.semanticTags, ['beach', 'sea'])
  assert.deepEqual(entry.signals.scenes, [1, 4])
  assert.equal(entry.signals.colour, 'dark')
  assert.equal(entry.signals.motion, 'busy')
  assert.deepEqual(entry.signals.faceGroups, ['Cast A'])
  assert.equal(entry.signals.ocr, undefined)
  assert.equal(entry.signals.objects, undefined)
  // speech hook has no engine → unavailable; transcript not contributed
  assert.ok(!entry.contributed.includes('speech'))
  assert.ok(entry.unavailable.includes('ocr') && entry.unavailable.includes('objects'))
  assert.ok(entry.contributed.includes('faces') && entry.contributed.includes('colour'))
  const terms = sf4IndexTerms(entry)
  assert.match(terms, /beach/)
  assert.match(terms, /face-group:Cast A/)
  assert.match(terms, /dark/)
  assert.match(analysisTerms(a), /face-group:Cast A/)
  // faceGroups survive same-file reanalysis merge
  const next = analysis({ scenes: [2] })
  const merged = mergeAnalysis(a, next)
  assert.deepEqual(merged.faceGroups, ['Cast A', ''])
})

test('SF-4 lock clear: dropQueries wipes analyser reports and search result cache', async () => {
  await withStore(async (s) => {
    const a = asset('a', { analysis: analysis({ semantic: { model: KEY, at: 't', tags: ['dog'] } }) })
    const ix = index(null, [a])
    s.openIndexes = () => [ix]
    const e = embedder()
    const set = (await s.loadVectors(null, () => null)).vectors
    set.set('a', [quantise(hot(promptFor('dog')))])
    const ids = await e.search(s, 'dog')
    assert.ok(ids.includes('a'))
    assert.ok(e.lastAnalyserReports()?.length)
    assert.ok(e.analyserReports().some((r) => r.signal === 'ocr' && !r.available))
    e.dropQueries()
    assert.equal(e.lastAnalyserReports(), null)
  })
})
