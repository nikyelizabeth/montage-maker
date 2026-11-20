import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Suggester,
  CX1_DOCS_EMPTY,
  cx1HitFromLibraryAsset,
  cx1SearchMusicMarkers,
  cx1SearchPresets,
  cx1SearchVideoMarkers,
  cx1TextMatch,
  explainSf4Match,
  federateCx1,
  matchesSf4Attributes,
  parseSf4SearchQuery,
  type SuggesterDeps
} from '../src/main/library/suggestions'
import type { LibraryStore } from '../src/main/library/store'
import { VEC_DIM, cosine, quantise } from '../src/main/library/vectors'
import { modelKey } from '../src/main/index/semantic'
import { AUTO_MATCH, MeanAcc, areaMeans, bestFolder, centred, folderCentroids, suggestFolders, suggestTitles, type SuggestFolder, type SuggestItem } from '../src/main/index/suggest'
import { applyOp, migrateIndex, type Asset, type DomainIndex, type LibraryOp } from '../src/shared/library'
import type { MediaAnalysis } from '../src/shared/mediaIndex'
import { cleanSmart, cleanSmartList, qualityMatches, starterSet, templateTitle } from '../src/shared/smart'

const MODEL = { id: 'clip-test', revision: 'r1' }
const KEY = modelKey(MODEL)

/** A unit-ish vector pointing mostly at axis `a` with a little of axis `b`. */
const vec = (a: number, b = 0, mix = 0): ReturnType<typeof quantise> => {
  const v = new Float32Array(VEC_DIM)
  v[a] = 1 - mix
  v[b] += mix
  return quantise(v)
}
const item = (id: string, o: Partial<SuggestItem> = {}): SuggestItem => ({ id, folderId: null, domain: null, autoTags: [], ...o })
const fold = (id: string, domain: string | null = null): SuggestFolder => ({ id, name: `Folder ${id}`, domain })

test('folder suggestions: nearest centroid wins, below the floor nothing, fewer than 3 members is no model', () => {
  const members = ['m1', 'm2', 'm3'].map((id) => item(id, { folderId: 'beach', vec: vec(0, 1, 0.05) }))
  const other = ['o1', 'o2', 'o3'].map((id) => item(id, { folderId: 'city', vec: vec(5) }))
  const near = item('new1', { vec: vec(0) })
  const far = item('new2', { vec: vec(9) })
  const rows = suggestFolders([fold('beach'), fold('city')], [...members, ...other, near, far])
  assert.deepEqual(rows, [{ folderId: 'beach', folderName: 'Folder beach', ids: ['new1'] }])
  // A folder with two members is not a theme yet.
  assert.deepEqual(suggestFolders([fold('beach')], [members[0], members[1], near]), [])
  assert.equal(folderCentroids([fold('beach')], members.slice(0, 2)).length, 0)
})

/** Unrelated unfiled items (each on its own axis) so an area has enough items for a mean. */
const fillers = (domain: string | null, n = 4): SuggestItem[] => Array.from({ length: n }, (_, k) => item(`f${domain ?? 'plain'}${k}`, { domain, vec: vec(10 + k) }))

test('folder suggestions never cross protection areas', () => {
  const area = 'a'.repeat(32)
  const inArea = ['p1', 'p2', 'p3'].map((id) => item(id, { folderId: 'secret', domain: area, vec: vec(0) }))
  const plain = item('plain', { vec: vec(0) })
  const sameArea = item('inside', { domain: area, vec: vec(0) })
  const cents = folderCentroids([fold('secret', area)], [...inArea, ...fillers(area), plain])
  assert.equal(bestFolder(plain, cents), null, 'a plain item gets no protected destination')
  assert.equal(bestFolder(sameArea, cents)?.folder.id, 'secret')
  // And the reverse: a protected item is not offered a plain folder.
  const plainMembers = ['q1', 'q2', 'q3'].map((id) => item(id, { folderId: 'pub', vec: vec(0) }))
  assert.equal(bestFolder(sameArea, folderCentroids([fold('pub')], [...plainMembers, ...fillers(null), sameArea])), null)
  // A member stored in another area than the folder is ignored when building the centroid.
  assert.equal(folderCentroids([fold('pub')], [...plainMembers.slice(0, 2), item('x', { folderId: 'pub', domain: area, vec: vec(0) }), ...fillers(null)]).length, 0)
})

test('an item already in a folder is not suggested; ties go to the smaller folder id', () => {
  const a = ['a1', 'a2', 'a3'].map((id) => item(id, { folderId: 'b', vec: vec(0) }))
  const b = ['b1', 'b2', 'b3'].map((id) => item(id, { folderId: 'a', vec: vec(0) }))
  const cents = folderCentroids([fold('b'), fold('a')], [...a, ...b, ...fillers(null)])
  assert.equal(bestFolder(item('filed', { folderId: 'b', vec: vec(0) }), cents), null)
  assert.equal(bestFolder(item('n', { vec: vec(0) }), cents)?.folder.id, 'a')
})

test('centring: the common component of an area is removed, and nothing is suggested from a mean of too few items', () => {
  // Every item shares axis 9 strongly (the "synthetic image" component); the themes are axes 0 and 1.
  const themed = (a: number, k: number): SuggestItem['vec'] => {
    const v = new Float32Array(VEC_DIM)
    v[9] = 1
    v[a] = 0.25
    v[20 + k] = 0.1
    return quantise(v)
  }
  const sky = [0, 1, 2].map((k) => item(`s${k}`, { folderId: 'sky', vec: themed(0, k) }))
  const sea = [3, 4, 5].map((k) => item(`w${k}`, { folderId: 'sea', vec: themed(1, k) }))
  const newSky = item('ns', { vec: themed(0, 6) })
  const newSea = item('nw', { vec: themed(1, 7) })
  const all = [...sky, ...sea, newSky, newSea]
  // Raw cosine cannot tell them apart (all about 0.9+); centred, the right folder wins by a wide margin.
  assert.ok(cosine(newSky.vec!, newSea.vec!) > 0.9)
  const cents = folderCentroids([fold('sky'), fold('sea')], all)
  assert.equal(bestFolder(newSky, cents)?.folder.id, 'sky')
  assert.equal(bestFolder(newSea, cents)?.folder.id, 'sea')
  const skyOnly = folderCentroids([fold('sky')], all)
  assert.equal(bestFolder(newSea, skyOnly), null, 'an item of the other theme is below the floor')
  // Too few items in the area: no mean, so no centroid and no suggestion.
  assert.equal(folderCentroids([fold('sky')], [...sky, newSky]).length, 0)
})

test('mean accumulator: incremental add and remove match a fresh mean; areas never mix', () => {
  const vs = [vec(0), vec(1), vec(2, 3, 0.2), vec(4), vec(5), vec(6), vec(7)]
  const acc = new MeanAcc()
  for (const v of vs.slice(0, 5)) acc.add(v)
  assert.equal(acc.mean(), null, 'under the minimum there is no mean')
  for (const v of vs.slice(5)) acc.add(v)
  const fresh = new MeanAcc()
  for (const v of vs) fresh.add(v)
  const m1 = acc.mean()!
  const m2 = fresh.mean()!
  for (let i = 0; i < VEC_DIM; i++) assert.ok(Math.abs(m1[i] - m2[i]) < 1e-6)
  // remove undoes add
  acc.add(vec(8))
  acc.remove(vec(8))
  assert.equal(acc.count, 7)
  const m3 = acc.mean()!
  for (let i = 0; i < VEC_DIM; i++) assert.ok(Math.abs(m3[i] - m2[i]) < 1e-6)
  // The mean of 7 unit vectors on distinct axes has 1/7 on each (axis 2/3 mixed 0.8/0.2 before normalising).
  assert.ok(Math.abs(m2[0] - 1 / 7) < 1e-3)
  // Per-area means come only from that area's items.
  const area = 'b'.repeat(32)
  const items = [...vs.map((v, k) => item(`p${k}`, { vec: v })), ...vs.slice(0, 6).map((v, k) => item(`q${k}`, { domain: area, vec: vec(30) }))]
  const means = areaMeans(items)
  assert.ok(means.get(null)![0] > 0.1 && means.get(area)![0] === 0, 'the protected mean ignores plain items')
  assert.ok(means.get(area)![30] > 0.99)
  // centred() is unit length and drops the shared component.
  const c = centred(vec(0), means.get(null)!)
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) n += c[i] * c[i]
  assert.ok(Math.abs(n - 1) < 1e-4)
})

test('template titles: two top tags plus month and year, none without tags, untitled items only', () => {
  assert.equal(templateTitle(['beach', 'sunset', 'sky'], '2024-10-05T12:00:00.000Z'), 'Beach sunset, Oct 2024')
  assert.equal(templateTitle(['beach'], undefined), 'Beach')
  assert.equal(templateTitle(['beach'], 'not a date'), 'Beach')
  assert.equal(templateTitle([], '2024-10-05T12:00:00.000Z'), null)
  assert.equal(templateTitle(['a\u0000b  c'], '2024-01-31T23:59:59.000Z'), 'A b c, Jan 2024')
  const rows = suggestTitles([item('t1', { autoTags: ['dog'], date: '2023-03-01T00:00:00Z' }), item('t2', { title: 'Mine', autoTags: ['dog'] }), item('t3')])
  assert.deepEqual(rows, [{ id: 't1', title: 'Dog, Mar 2023' }])
})

test('smart collection definitions: cleaned, need a condition, ids deduplicated', () => {
  assert.equal(cleanSmart({ id: 'abcdefgh', name: 'Empty' }), null)
  assert.equal(cleanSmart({ id: 'x', name: 'Short id', text: 'dog' }), null)
  assert.equal(cleanSmart({ id: 'abcdefgh', name: '  ', text: 'dog' }), null)
  assert.equal(cleanSmart({ id: 'abcdefgh', name: 'Bad quality', quality: 'nope' }), null)
  const ok = cleanSmart({ id: 'abcdefgh', name: ' Dogs\n ', text: ' dog ', tags: ['Pet', 'pet', ''], quality: 'best', evil: 1 })!
  assert.deepEqual({ ...ok, createdAt: '' }, { id: 'abcdefgh', name: 'Dogs', text: 'dog', tags: ['pet'], quality: 'best', createdAt: '' })
  assert.equal(cleanSmartList([ok, ok, 5, null]).length, 1)
  assert.deepEqual(cleanSmartList('x'), [])
})

test('the additive smartCollections field survives an index migration, and bad entries are cleaned on read', () => {
  const def = { id: 'abcdefgh', name: 'Dark', quality: 'dark', createdAt: '2025-01-01T00:00:00.000Z' }
  const { index } = migrateIndex({ version: 1, domain: null, folders: [], assets: [], collections: [], references: [], recent: [], smartCollections: [def, { name: 'bad' }] }, null)
  assert.deepEqual(index.smartCollections?.[0], def)
  assert.deepEqual(cleanSmartList(index.smartCollections), [def])
  assert.equal(migrateIndex({ version: 1, domain: null, folders: [], assets: [], collections: [], references: [], recent: [] }, null).index.smartCollections, undefined)
})

test('quality presets read the analysis; unmeasured items are not "best"', () => {
  const sharp: MediaAnalysis = { v: 2, at: '', source: '', version: 1, hashes: ['0'.repeat(16)], brightness: { mean: 0.5, label: 'normal' }, quality: { blur: 90, blurry: false, clipLow: 0, clipHigh: 0, exposure: 'ok', res: 'fhd' } }
  assert.equal(qualityMatches(sharp, 'best'), true)
  assert.equal(qualityMatches({ ...sharp, quality: { ...sharp.quality!, blurry: true } }, 'best'), false)
  assert.equal(qualityMatches({ ...sharp, quality: { ...sharp.quality!, res: 'sd' } }, 'best'), false)
  assert.equal(qualityMatches({ ...sharp, hashes: undefined }, 'best'), false)
  assert.equal(qualityMatches(undefined, 'best'), false)
  assert.equal(qualityMatches({ ...sharp, brightness: { mean: 0.1, label: 'dark' } }, 'dark'), true)
  assert.equal(qualityMatches({ ...sharp, error: 'x' }, 'dark'), false)
})

test('starter set: three quality collections plus frequent auto-tags, skipping existing names', () => {
  const counts = new Map([['beach', 9], ['dog', 5], ['rare', 2], ['sky', 7]])
  assert.deepEqual(
    starterSet(counts, []).map((c) => c.name),
    ['Best quality', 'Dark', 'Near-duplicates', 'Beach', 'Sky', 'Dog']
  )
  const have = [cleanSmart({ id: 'abcdefgh', name: 'dark', quality: 'dark' })!]
  assert.ok(!starterSet(counts, have).some((c) => c.name === 'Dark'))
})

// ---------------------------------------------------------------------------------------------- Suggester

const a32 = 'a'.repeat(32)
function setup(o: { sinceOn?: boolean; locked?: boolean } = {}) {
  const sem = (tags: string[]): MediaAnalysis => ({ v: 2, at: '', source: '10|20', version: 1, semantic: { model: KEY, at: '', tags } })
  const mk = (id: string, folderId: string | null, v: ReturnType<typeof vec>, extra: Partial<Asset> = {}): Asset =>
    ({ id, folderId, kind: 'image', prep: 'ready', version: 1, size: 10, mtimeMs: 20, favorite: false, tags: [], originalName: `${id}.jpg`, importedAt: '2025-01-02T00:00:00.000Z', captureDate: '2024-10-05T00:00:00.000Z', storage: { type: 'reference' }, analysis: sem(['beach']), ...extra, _v: v }) as unknown as Asset
  const plain: DomainIndex = {
    version: 1,
    domain: null,
    folders: [{ id: 'beach', name: 'Beach', parent: null, protection: 'none', domain: null, createdAt: '' }],
    assets: [mk('m1', 'beach', vec(0)), mk('m2', 'beach', vec(0, 1, 0.05)), mk('m3', 'beach', vec(0, 2, 0.05)), mk('n1', null, vec(0)), mk('n2', null, vec(7), { analysis: sem([]) }), mk('n3', null, vec(0), { importedAt: '2024-01-01T00:00:00.000Z' })],
    collections: [],
    references: [],
    recent: []
  }
  const prot: DomainIndex = { version: 1, domain: a32, folders: [], assets: [mk('p1', null, vec(0))], collections: [], references: [], recent: [] }
  const indexes = [plain, prot]
  const sets = new Map<string | null, Map<string, ReturnType<typeof vec>[]>>()
  for (const ix of indexes) sets.set(ix.domain, new Map(ix.assets.map((x) => [x.id, [(x as unknown as { _v: ReturnType<typeof vec> })._v]])))
  const lock = { v: o.locked === true }
  const store = {
    rootDomain: null,
    openIndexes: () => indexes.filter((ix) => !ix.domain || !lock.v),
    vectors: (d: string | null) => sets.get(d)
  } as unknown as LibraryStore
  const ops: LibraryOp[] = []
  const audits: unknown[] = []
  const deps: SuggesterDeps = {
    key: () => KEY,
    enabled: () => true,
    isUnlocked: () => !lock.v,
    runOp: async (op) => {
      ops.push(op)
      const r = applyOp(indexes, op, () => 'new-id')
      return r.error ? { error: r.error } : {}
    },
    audit: (e) => void audits.push(e),
    sortSince: () => (o.sinceOn === false ? null : '2025-01-01T00:00:00.000Z'),
    rank: async (_s, text) => (text === 'sea' ? ['n1', 'n2', 'p1', 'ghost'] : [])
  }
  return { sug: new Suggester(deps), store, plain, prot, ops, audits, lock }
}

test('suggester: lists folder and title suggestions from open areas only', () => {
  const { sug, store, lock } = setup()
  const l = sug.list(store)
  assert.deepEqual(l.folders.map((r) => [r.folderId, r.ids.sort()]), [['beach', ['n1', 'n3']]])
  assert.ok(l.titles.some((t) => t.id === 'n1' && t.title === 'Beach, Oct 2024'))
  // The protected item has no protected folder to go to and is never offered the plain one.
  assert.ok(!l.folders.some((r) => r.ids.includes('p1')))
  lock.v = true
  assert.ok(!sug.list(store).titles.some((t) => t.id === 'p1'), 'nothing of a locked area is listed')
})

test('suggester: accept applies only what is currently suggested; forged ids and titles are dropped', async () => {
  const { sug, store, plain, ops } = setup()
  const r = await sug.accept(store, { moves: [{ folderId: 'beach', ids: ['n1', 'n2', 'p1', 'm1'] }, { folderId: 'nope', ids: ['n3'] }], titles: [{ id: 'n1', title: 'Evil title' }, { id: 'n3', title: 'Beach, Oct 2024' }] })
  assert.equal(r.moved, 1)
  assert.equal(r.titled, 1)
  assert.deepEqual(ops[0], { op: 'moveAssets', ids: ['n1'], folderId: 'beach' })
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.folderId, 'beach')
  assert.equal(plain.assets.find((a) => a.id === 'n2')!.folderId, null)
  assert.equal(plain.assets.find((a) => a.id === 'n3')!.title, 'Beach, Oct 2024')
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.title, undefined)
})

test('suggester: one undo step restores the batch, leaves items changed since, and the journal clears', async () => {
  const { sug, store, plain } = setup()
  await sug.accept(store, { moves: [{ folderId: 'beach', ids: ['n1', 'n3'] }], titles: [{ id: 'n1', title: 'Beach, Oct 2024' }] })
  assert.match(sug.undoLabel ?? '', /filed 2, renamed 1/)
  // The user moved n3 elsewhere afterwards: undo must not drag it back.
  plain.assets.find((a) => a.id === 'n3')!.folderId = 'other'
  const u = await sug.undo(store)
  assert.equal(u.restored, 2)
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.folderId, null)
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.title, undefined)
  assert.equal(plain.assets.find((a) => a.id === 'n3')!.folderId, 'other')
  assert.equal(sug.undoLabel, null)
  assert.equal((await sug.undo(store)).error, 'Nothing to undo.')
  await sug.accept(store, { moves: [{ folderId: 'beach', ids: ['n1'] }], titles: [] })
  sug.clear()
  assert.equal(sug.undoLabel, null)
})

test('auto-sort: only new items imported after the option, above the threshold, same area, audited, one undo', async () => {
  const { sug, store, plain, audits } = setup()
  for (const id of ['n1', 'n2', 'n3', 'p1']) sug.noteNew(id)
  const n = await sug.autoSort(store)
  assert.equal(n, 1, 'n2 is a poor match, n3 predates the option, p1 has no protected folder')
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.folderId, 'beach')
  assert.equal(plain.assets.find((a) => a.id === 'n3')!.folderId, null)
  assert.deepEqual(audits, [{ source: 'index', outcome: 'applied', code: 'ok', target: 'library', risk: 'safe', ops: ['library.moveAssets'], added: 0, removed: 0, changed: 1 }])
  assert.ok(!JSON.stringify(audits).includes('n1'), 'no ids in the audit')
  assert.match(sug.undoLabel ?? '', /sorted 1 new item/)
  assert.equal((await sug.undo(store)).restored, 1)
  assert.equal(plain.assets.find((a) => a.id === 'n1')!.folderId, null)
  assert.ok(AUTO_MATCH >= 0.3, 'the automatic floor sits above the highest measured wrong match (0.275)')
})

test('auto-sort is off without the option, and notes are not kept', async () => {
  const { sug, store, ops } = setup({ sinceOn: false })
  sug.noteNew('n1')
  assert.equal(await sug.autoSort(store), 0)
  assert.equal(ops.length, 0)
})

test('smart collection members: word matches first, then by meaning, locked areas absent, near-duplicates per area', async () => {
  const { sug, store, plain, lock } = setup()
  plain.assets.find((a) => a.id === 'n2')!.title = 'sea shells'
  const def = cleanSmart({ id: 'abcdefgh', name: 'Sea', text: 'sea' })!
  const ids = await sug.members(store, def)
  assert.deepEqual(ids.slice(0, 1), ['n2'], 'the exact word match leads')
  assert.ok(ids.includes('n1') && ids.includes('p1') && !ids.includes('ghost'))
  lock.v = true
  assert.ok(!(await sug.members(store, def)).includes('p1'), 'a locked area contributes nothing')
  lock.v = false
  const dark = cleanSmart({ id: 'abcdefgh', name: 'Dark', quality: 'dark' })!
  plain.assets.find((a) => a.id === 'n1')!.analysis = { ...plain.assets.find((a) => a.id === 'n1')!.analysis!, brightness: { mean: 0.1, label: 'dark' } }
  assert.deepEqual(await sug.members(store, dark), ['n1'])
  const withTag = cleanSmart({ id: 'abcdefgh', name: 'T', text: 'sea', tags: ['mine'] })!
  assert.deepEqual(await sug.members(store, withTag), [])
  const dup = cleanSmart({ id: 'abcdefgh', name: 'Dups', quality: 'near-duplicates' })!
  const h = (n: string): Partial<Asset> => ({ analysis: { v: 2, at: '', source: '10|20', version: 1, hashes: [n.repeat(16)] } })
  Object.assign(plain.assets.find((a) => a.id === 'm1')!, h('0'))
  Object.assign(plain.assets.find((a) => a.id === 'm2')!, h('0'))
  Object.assign(store.openIndexes()[1].assets[0], h('0'))
  // m1, m2 (plain) and p1 (protected) share a hash, but a group never mixes areas: p1 is alone in its area.
  assert.deepEqual((await sug.members(store, dup)).sort(), ['m1', 'm2'])
  // Without a model key the hash groups stand as they are.
  const noModel = new Suggester({ key: () => null, enabled: () => true, isUnlocked: () => true, runOp: async () => ({}), audit: () => {}, sortSince: () => null, rank: async () => [] })
  assert.deepEqual((await noModel.members(store, dup)).sort(), ['m1', 'm2'])
})

test('SF-4: analyser honesty + lock clear; index entry uses user face groups only (no OCR/objects invented)', () => {
  const { sug, plain } = setup()
  const reports = sug.analyserReports()
  assert.ok(reports.some((r) => r.signal === 'ocr' && !r.available))
  assert.ok(reports.some((r) => r.signal === 'objects' && !r.available))
  assert.ok(reports.some((r) => r.signal === 'faces' && r.available && /user-named/.test(r.reason)))
  assert.ok(sug.lastAnalyserReports()?.length)
  sug.clear()
  assert.equal(sug.lastAnalyserReports(), null)

  const a = plain.assets.find((x) => x.id === 'n1')!
  a.analysis = {
    ...(a.analysis as MediaAnalysis),
    brightness: { mean: 0.2, label: 'dark' },
    pace: 'calm',
    faceGroups: ['Band'],
    scenes: [0, 3]
  }
  const entry = sug.indexEntry(a)
  assert.equal(entry.signals.colour, 'dark')
  assert.equal(entry.signals.motion, 'calm')
  assert.deepEqual(entry.signals.faceGroups, ['Band'])
  assert.equal(entry.signals.ocr, undefined)
  assert.equal(entry.signals.objects, undefined)
  assert.ok(entry.unavailable.includes('ocr'))
})

test('SF-4 search: parse attributes, why-matched, explainSearch skips locked; unavailable never claimed', () => {
  const q = parseSf4SearchQuery('beach colour:dark motion:calm face:Band scenes')
  assert.equal(q.words, 'beach')
  assert.equal(q.colour, 'dark')
  assert.equal(q.motion, 'calm')
  assert.equal(q.faceGroup, 'Band')
  assert.equal(q.scenes, true)

  const { sug, store, plain, lock } = setup()
  const a = plain.assets.find((x) => x.id === 'n1')!
  a.title = 'beach walk'
  a.analysis = {
    ...(a.analysis as MediaAnalysis),
    brightness: { mean: 0.15, label: 'dark' },
    pace: 'calm',
    faceGroups: ['Band'],
    scenes: [0, 2.5, 5],
    semantic: { model: KEY, tags: ['beach', 'sand'], at: '' }
  }
  const entry = sug.indexEntry(a)
  assert.equal(matchesSf4Attributes(entry, q), true)
  const why = explainSf4Match(entry, q, { titleHit: true })
  assert.ok(why.some((w) => /title/i.test(w)))
  assert.ok(why.some((w) => /colour: dark/i.test(w)))
  assert.ok(why.some((w) => /motion: calm/i.test(w)))
  assert.ok(why.some((w) => /face group: Band/i.test(w)))
  assert.ok(why.some((w) => /scenes/i.test(w)))
  assert.ok(why.some((w) => /tags:.*beach/i.test(w)))
  assert.ok(!why.some((w) => /ocr|objects/i.test(w)), 'never claim unavailable analysers')

  const hits = sug.explainSearch(store, 'colour:dark face:Band')
  assert.ok(hits.some((h) => h.id === 'n1' && h.why.some((w) => /colour: dark/i.test(w))))
  assert.ok(sug.lastAnalyserReports()?.some((r) => r.signal === 'ocr' && !r.available))

  // Give the protected item matching colour so lock filtering is meaningful.
  const p = store.openIndexes().find((ix) => ix.domain)?.assets.find((x) => x.id === 'p1')
  if (p) p.analysis = { ...(p.analysis as MediaAnalysis), brightness: { mean: 0.1, label: 'dark' } }
  assert.ok(sug.explainSearch(store, 'colour:dark').some((h) => h.id === 'p1'))
  lock.v = true
  assert.ok(!sug.explainSearch(store, 'colour:dark').some((h) => h.id === 'p1'), 'locked area contributes nothing')
})

test('CX-1: text match, library hit kinds, markers/comments/presets, docs empty, federateLibrary lock', () => {
  assert.equal(cx1TextMatch('Beach Walk', 'beach'), true)
  assert.equal(cx1TextMatch('Beach Walk', 'city'), false)
  assert.equal(cx1TextMatch('Beach Walk', ''), false)

  const clip = cx1HitFromLibraryAsset({ id: 'a1', kind: 'video', title: 'Clip A', originalName: 'a.mp4' }, ['Matched title'])
  assert.equal(clip.kind, 'clip')
  assert.equal(clip.studio, 'library')
  assert.equal(clip.open.action, 'reveal-library')
  assert.equal(cx1HitFromLibraryAsset({ id: 's1', kind: 'audio', originalName: 'song.wav' }, []).kind, 'song')
  assert.equal(cx1HitFromLibraryAsset({ id: 'i1', kind: 'image', originalName: 'p.png' }, []).kind, 'image')

  const videoHits = cx1SearchVideoMarkers(
    [
      { id: 'm1', name: 'Chorus', note: 'client note about colour' },
      { id: 'm2', name: 'Intro' }
    ],
    'colour'
  )
  assert.ok(videoHits.some((h) => h.kind === 'comment' && h.id === 'video-comment:m1'))
  assert.ok(!videoHits.some((h) => h.id === 'video-marker:m2'))
  assert.ok(cx1SearchVideoMarkers([{ id: 'm1', name: 'Chorus' }], 'chorus').some((h) => h.kind === 'marker'))

  assert.ok(cx1SearchMusicMarkers([{ id: 'mm1', name: 'Verse drop' }], 'verse').some((h) => h.studio === 'music'))
  assert.ok(cx1SearchPresets([{ id: 'p1', name: 'Music Video Production' }], 'music video').some((h) => h.kind === 'preset'))

  const groups = federateCx1({
    query: 'chorus',
    libraryHits: [clip],
    videoMarkers: [{ id: 'm1', name: 'Chorus hit' }],
    musicMarkers: [{ id: 'mm1', name: 'Chorus mem' }],
    presets: [{ id: 'p1', name: 'Other' }],
    docsIndexReady: false
  })
  assert.ok(groups.some((g) => g.studio === 'library' && g.hits.length === 1))
  assert.ok(groups.some((g) => g.studio === 'video' && g.hits.some((h) => h.kind === 'marker')))
  assert.ok(groups.some((g) => g.studio === 'music' && g.hits.length === 1))
  const docs = groups.find((g) => g.studio === 'documents')
  assert.ok(docs && docs.hits.length === 0 && docs.emptyNote === CX1_DOCS_EMPTY)

  const { sug, store, plain, lock } = setup()
  plain.assets.find((a) => a.id === 'n1')!.title = 'beach walk'
  const fed = sug.federateLibrary(store, 'beach')
  assert.ok(fed.some((h) => h.id === 'library:n1' && h.kind === 'image'), `expected library:n1 image, got ${JSON.stringify(fed)}`)
  const p = store.openIndexes().find((ix) => ix.domain)?.assets.find((x) => x.id === 'p1')
  if (p) p.title = 'beach secret'
  assert.ok(sug.federateLibrary(store, 'beach').some((h) => h.id === 'library:p1'))
  lock.v = true
  assert.ok(!sug.federateLibrary(store, 'beach').some((h) => h.id === 'library:p1'), 'locked area absent from CX-1 library federation')
})
