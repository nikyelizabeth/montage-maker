import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DEFAULT_QUERY, INDEX_VERSION, migrateIndex, queryAssets, type Asset } from '../src/shared/library'
import {
  ANALYSIS_VERSION,
  BLUR_LIMIT,
  LIBRARY_TIER1_ANALYSER,
  NEAR_DUPLICATE_BITS,
  QUALITY_FRAMES,
  QUALITY_H,
  QUALITY_W,
  analysisTerms,
  brightnessOf,
  buildAnalysis,
  clearAnalyserRegistryForTests,
  complement,
  contentAnalyserKey,
  contentAnalyserStorage,
  dHash,
  ensureBuiltinAnalysers,
  getAnalyser,
  groupNearDuplicates,
  hamming,
  isStaleAnalyserGeneration,
  keyframesFor,
  laplacianVariance,
  lengthClass,
  libraryPassAnalyserIds,
  listAnalysers,
  mergeAnalysis,
  needsAnalysis,
  putAnalysisEntry,
  qualityOf,
  queryAnalysisEntry,
  registerAnalyser,
  resolutionClass,
  paceOf,
  parseLoudness,
  parseSceneLog,
  parseSilenceLog,
  type AnalysisCacheMaps,
  type MediaAnalysis
} from '../src/shared/mediaIndex'
import { analysisCacheKey, analysisStorage, registerMusicAnalyserKeys } from '../src/shared/music/analysis'

test('scene, silence and loudness logs are parsed', () => {
  const scenes = '[Parsed_showinfo_3 @ 0x1] n:   0 pts:  60 pts_time:2.0 ...\n[Parsed_showinfo_3 @ 0x1] n: 1 pts: 70 pts_time:2.2\n[Parsed_showinfo_3 @ 0x1] n: 2 pts: 300 pts_time:10.5'
  assert.deepEqual(parseSceneLog(scenes), [2, 10.5])
  const sil = '[silencedetect @ 0x2] silence_start: 2.0\n[silencedetect @ 0x2] silence_end: 3.5 | silence_duration: 1.5\n[silencedetect @ 0x2] silence_start: 8.0'
  assert.deepEqual(parseSilenceLog(sil, 10), [[2, 3.5], [8, 10]])
  assert.deepEqual(complement([[2, 3.5], [8, 10]], 10), [[0, 2], [3.5, 8]])
  const l = 'Summary:\n\n  Integrated loudness:\n    I:         -23.4 LUFS\n    Threshold: -34.0 LUFS\n  True peak:\n    Peak:       -1.2 dBFS'
  assert.deepEqual(parseLoudness(l), { lufs: -23.4, peak: -1.2 })
  assert.deepEqual(parseLoudness('Summary:\n I: -70.0 LUFS'), { lufs: -70, peak: null })
})

test('brightness, pace and keyframes', () => {
  assert.equal(brightnessOf(new Uint8Array([0, 10, 20]))?.label, 'dark')
  assert.equal(brightnessOf(new Uint8Array([250, 255]))?.label, 'bright')
  assert.equal(brightnessOf(new Uint8Array([]))!, null)
  assert.equal(paceOf(0, 60), 'calm')
  assert.equal(paceOf(30, 60), 'busy')
  const k = keyframesFor([], 60)
  assert.ok(k.length >= 3 && k[0] === 0)
  assert.equal(keyframesFor(Array.from({ length: 80 }, (_, i) => i + 1), 100).length, 12)
})

const asset = (over: Partial<Asset> = {}): Asset =>
  ({ id: 'a', kind: 'video', originalName: 'clip.mp4', title: 'Clip', tags: [], size: 10, mtimeMs: 5, version: 1, duration: 10, favorite: false, folderId: null, importedAt: '2024-01-01T00:00:00Z', prep: 'ready', storage: { type: 'reference', path: 'C:/x.mp4' }, origin: 'import', ...over }) as Asset

test('staleness: new, changed file, new pipeline; errors wait for a change; no duration waits', () => {
  const base = { source: '10|5', version: 1 }
  const ok = buildAnalysis({ duration: 10, hasVideo: true, scenes: '', grey: new Uint8Array([5]), partial: false }, base)
  assert.equal(needsAnalysis(asset()), true)
  assert.equal(needsAnalysis(asset({ analysis: ok })), false)
  assert.equal(needsAnalysis(asset({ analysis: ok, mtimeMs: 6 })), true)
  assert.equal(needsAnalysis(asset({ analysis: ok, version: 2 })), true)
  assert.equal(needsAnalysis(asset({ analysis: { ...ok, v: ANALYSIS_VERSION + 1 } })), true)
  const failed: MediaAnalysis = { ...ok, error: 'x' }
  assert.equal(needsAnalysis(asset({ analysis: failed })), false)
  assert.equal(needsAnalysis(asset({ duration: null })), false)
  assert.equal(needsAnalysis(asset({ kind: 'image', duration: null })), true)
})

test('the Library search finds items by indexed properties', () => {
  const base = { source: '10|5', version: 1 }
  const dark = buildAnalysis({ duration: 10, hasVideo: true, scenes: '', grey: new Uint8Array([3, 4]), partial: false, loudness: 'Summary:\n I: -70.0 LUFS', silence: '' }, base)
  const bright = buildAnalysis({ duration: 10, hasVideo: true, scenes: '', grey: new Uint8Array([250]), partial: false, loudness: 'Summary:\n I: -12.0 LUFS\n Peak: -1.0 dBFS', silence: '' }, base)
  assert.match(analysisTerms(dark), /dark/)
  assert.match(analysisTerms(dark), /silent/)
  assert.match(analysisTerms(bright), /loud/)
  const view = { assets: [asset({ id: 'd', analysis: dark }), asset({ id: 'b', analysis: bright }), asset({ id: 'n' })], folders: [], collections: [], recent: [] }
  const find = (w: string): string[] => queryAssets(view, { ...DEFAULT_QUERY, words: w }).map((a) => a.id)
  assert.deepEqual(find('dark'), ['d'])
  assert.deepEqual(find('silent'), ['d'])
  assert.deepEqual(find('loud bright'), ['b'])
  // The window gets `terms`, never the analysis, and search works from that.
  const seen = view.assets.map(({ analysis, ...a }) => ({ ...a, terms: analysisTerms(analysis) }))
  assert.deepEqual(queryAssets({ ...view, assets: seen as never }, { ...DEFAULT_QUERY, words: 'dark' }).map((a) => a.id), ['d'])
})

const W = QUALITY_W
const H = QUALITY_H
const frame = (f: (x: number, y: number) => number): Uint8Array => {
  const g = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = Math.max(0, Math.min(255, Math.round(f(x, y))))
  return g
}
// Deterministic pseudo-noise and a smooth gradient: sharp detail versus a blurred picture.
const noise = frame((x, y) => ((x * 73856093) ^ (y * 19349663)) % 256)
const smooth = frame((x, y) => 100 + x / 4 + y / 8)
const checker = frame((x, y) => 128 + 90 * Math.sin(x / 11) * Math.cos(y / 9))

test('blur, exposure and flat frames', () => {
  assert.ok(laplacianVariance(noise, W, H) > BLUR_LIMIT)
  assert.ok(laplacianVariance(smooth, W, H) < BLUR_LIMIT)
  const sharp = qualityOf(noise, { width: 3840, height: 2160, duration: 4 })!
  assert.equal(sharp.quality.blurry, false)
  assert.equal(sharp.quality.res, 'uhd')
  assert.equal(sharp.quality.len, 'short')
  const soft = qualityOf(smooth)!
  assert.equal(soft.quality.blurry, true)
  assert.equal(soft.quality.exposure, 'ok')
  // A flat colour is not blurry; an almost black frame is underexposed; a white one overexposed.
  assert.equal(qualityOf(frame(() => 128))!.quality.blurry, false)
  assert.equal(qualityOf(frame(() => 2))!.quality.exposure, 'underexposed')
  assert.equal(qualityOf(frame(() => 254))!.quality.exposure, 'overexposed')
  assert.equal(qualityOf(new Uint8Array(10)), null)
  assert.deepEqual([resolutionClass(640, 480), resolutionClass(1280, 720), resolutionClass(1920, 1080), resolutionClass(1080, 1920), resolutionClass()], ['sd', 'hd', 'fhd', 'fhd', undefined])
  assert.deepEqual([lengthClass(3), lengthClass(60), lengthClass(900), lengthClass(0)], ['short', 'medium', 'long', undefined])
})

test('dHash and near-duplicate groups', () => {
  const h = dHash(checker)
  assert.match(h, /^[0-9a-f]{16}$/)
  assert.equal(dHash(checker), h)
  // A slightly brighter copy and a re-compressed (noisy) copy stay close; a different picture does not.
  const bright = frame((x, y) => checker[y * W + x] + 10)
  const noisy = frame((x, y) => checker[y * W + x] + (((x * 31 + y * 17) % 7) - 3))
  assert.ok(hamming(h, dHash(bright)) <= NEAR_DUPLICATE_BITS)
  assert.ok(hamming(h, dHash(noisy)) <= NEAR_DUPLICATE_BITS)
  assert.ok(hamming(h, dHash(smooth)) > NEAR_DUPLICATE_BITS)
  assert.equal(hamming('00', '03'), 2)
  assert.equal(hamming('0', '00'), Infinity)
  assert.equal(hamming('zz', 'zz'), Infinity)
  const groups = groupNearDuplicates([
    { id: 'a', hashes: [h] },
    { id: 'b', hashes: [dHash(bright)] },
    { id: 'c', hashes: [dHash(noisy)] },
    { id: 'd', hashes: [dHash(smooth)] },
    { id: 'e' },
    { id: 'f', hashes: [h, h] }
  ])
  assert.deepEqual(groups, [['a', 'b', 'c']])
})

test('quality terms are searchable and old analyses are re-queued', () => {
  const base = { source: '10|5', version: 1 }
  const blurry = buildAnalysis({ duration: 4, hasVideo: true, scenes: '', frames: smooth, width: 1280, height: 720, partial: false }, base)
  assert.equal(blurry.v, ANALYSIS_VERSION)
  assert.equal(blurry.hashes?.length, 1)
  assert.match(analysisTerms(blurry), /blurry/)
  assert.match(analysisTerms(blurry), /hd 720p/)
  assert.match(analysisTerms(blurry), /short clip/)
  const dark = buildAnalysis({ duration: 4, hasVideo: true, scenes: '', frames: frame(() => 1), partial: false }, base)
  assert.match(analysisTerms(dark), /underexposed/)
  const view = { assets: [asset({ id: 'x', analysis: blurry }), asset({ id: 'y', analysis: dark })], folders: [], collections: [], recent: [] }
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, words: 'blurry' }).map((a) => a.id), ['x'])
  // Version 1 analyses are stale and get analysed again.
  assert.equal(needsAnalysis(asset({ analysis: { ...blurry, v: 1 } })), true)
  assert.equal(needsAnalysis(asset({ analysis: blurry })), false)
  // No frames (the quality pass failed): the rest still works and no quality words appear.
  const none = buildAnalysis({ duration: 4, hasVideo: true, scenes: '', partial: false }, base)
  assert.equal(none.quality, undefined)
})

test('unknown fields survive an index round trip and a re-analysis', () => {
  const analysis = { v: 3, at: 'x', source: '10|5', version: 1, future: { a: [1, 2] }, brightness: { mean: 0.5, label: 'normal' } }
  const raw = { version: INDEX_VERSION, domain: null, folders: [], collections: [], references: [], recent: [], futureTop: 'keep', assets: [{ ...asset({ id: 'u' }), futureField: 7, analysis }] }
  const { index } = migrateIndex(JSON.parse(JSON.stringify(raw)), null)
  const again = JSON.parse(JSON.stringify(index))
  assert.equal(again.futureTop, 'keep')
  assert.equal(again.assets[0].futureField, 7)
  assert.deepEqual(again.assets[0].analysis.future, { a: [1, 2] })
  // Re-analysing the same file keeps the foreign field; a changed file starts clean.
  const next = buildAnalysis({ duration: 4, hasVideo: true, scenes: '', partial: false }, { source: '10|5', version: 1 })
  assert.deepEqual((mergeAnalysis(again.assets[0].analysis, next) as unknown as Record<string, unknown>).future, { a: [1, 2] })
  assert.equal((mergeAnalysis(again.assets[0].analysis, { ...next, source: '11|5' }) as unknown as Record<string, unknown>).future, undefined)
  assert.equal(mergeAnalysis(JSON.parse('{"source":"10|5","version":1,"__proto__":{"x":1}}'), next).v, ANALYSIS_VERSION)
})

test('the quality pass arguments are bounded', async () => {
  const { qualityArgs } = await import('../src/main/library/analyse')
  const v = qualityArgs('f.mp4', 'video', 60)
  assert.ok(v.includes('-frames:v') && v[v.indexOf('-frames:v') + 1] === String(QUALITY_FRAMES))
  assert.ok(v.some((x) => x.startsWith('fps=6/60.000,scale=160:120')))
  assert.equal(qualityArgs('f.mp4', 'video', 5)[qualityArgs('f.mp4', 'video', 5).indexOf('-frames:v') + 1], '3')
  assert.ok(!qualityArgs('p.jpg', 'image', 0).some((x) => x.startsWith('fps=')))
})

test('a real FFmpeg run finds the cut, the silence, the brightness and the loudness', async () => {
  const { analyse } = await import('../src/main/library/analyse')
  const { FFMPEG } = await import('../src/main/ffmpeg')
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-index-'))
  try {
    const file = path.join(dir, 'clip.mp4')
    const gen = spawnSync(
      FFMPEG,
      ['-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x240:r=25:d=3', '-f', 'lavfi', '-i', 'color=c=white:s=320x240:r=25:d=3', '-f', 'lavfi', '-i', 'sine=f=440:d=6', '-filter_complex', '[0][1]concat=n=2:v=1:a=0[v];[2]volume=enable=\'gt(t,3)\':volume=0[a]', '-map', '[v]', '-map', '[a]', '-t', '6', '-pix_fmt', 'yuv420p', file],
      { encoding: 'utf8' }
    )
    assert.equal(gen.status, 0, gen.stderr)
    const r = await analyse(file, { kind: 'video', duration: 6, hasAudio: true }, { source: 's', version: 1 }, new AbortController().signal)
    assert.ok(r.scenes && r.scenes.some((t) => Math.abs(t - 3) < 0.3), JSON.stringify(r.scenes))
    assert.ok(r.silences && r.silences.some(([s]) => Math.abs(s - 3) < 0.4), JSON.stringify(r.silences))
    assert.equal(r.brightness?.label, 'normal')
    assert.ok(r.loudness && r.loudness.lufs !== null && r.loudness.lufs < -3)
    assert.equal(r.silent, false)
    assert.equal(r.v, ANALYSIS_VERSION)
    assert.equal(r.hashes?.length, 3) // a 6 s clip is sampled three times
    assert.equal(r.quality?.len, 'short')
    assert.equal(r.quality?.blurry, false) // flat colour frames are not "blurry"
    assert.ok(r.activity && r.activity.length >= 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('shared analysis-cache: register + query; protected isolation; stale generation', () => {
  clearAnalyserRegistryForTests()
  ensureBuiltinAnalysers()
  registerMusicAnalyserKeys()

  const tier1 = getAnalyser('library-tier1')
  assert.ok(tier1 && tier1.version === ANALYSIS_VERSION && tier1.sink === 'library-asset' && tier1.status === 'active')
  assert.equal(getAnalyser('scene-detect')?.status, 'active')
  assert.equal(getAnalyser('scene-detect')?.sink, 'library-asset')
  assert.equal(getAnalyser('key-chords-tempo')?.sink, 'analysis-caches')
  assert.ok(libraryPassAnalyserIds().includes(LIBRARY_TIER1_ANALYSER.id))
  assert.ok(listAnalysers().some((a) => a.id === 'ocr' && a.status === 'reserved'))

  const content = 'a'.repeat(64)
  const analyser = { id: 'key-chords-tempo', version: 1 }
  const openRef = { contentIdentity: content, analyser, protected: false, hopSize: 1 }
  const protRef = { contentIdentity: 'b'.repeat(64), analyser, protected: true, hopSize: 1 }
  assert.equal(contentAnalyserKey(content, analyser, 1), analysisCacheKey({ contentHash: content, analyser, hopSize: 1 }))
  assert.equal(contentAnalyserStorage(false), analysisStorage({ protected: false }))
  assert.equal(contentAnalyserStorage(true), analysisStorage({ protected: true }))

  const caches: AnalysisCacheMaps<{ n: number }> = { shared: new Map(), private: new Map() }
  putAnalysisEntry(caches, openRef, { n: 1 })
  putAnalysisEntry(caches, protRef, { n: 2 })
  assert.deepEqual(queryAnalysisEntry(caches, openRef), { n: 1 })
  assert.deepEqual(queryAnalysisEntry(caches, protRef), { n: 2 })
  assert.equal(caches.shared.has(contentAnalyserKey(protRef.contentIdentity, analyser, 1)), false, 'protected never in shared')
  assert.equal(caches.private.has(contentAnalyserKey(content, analyser, 1)), false, 'open never forced into private')
  // Wrong bucket / cross-leak: entry only in the other map → null (S1 isolation)
  const leaked = contentAnalyserKey(protRef.contentIdentity, analyser, 1)
  caches.shared.set(leaked, { n: 99 })
  caches.private.delete(leaked)
  assert.equal(queryAnalysisEntry(caches, protRef), null)

  const staleKey = contentAnalyserKey(content, { id: 'key-chords-tempo', version: 2 }, 1)
  caches.shared.set(staleKey, { n: 3 })
  assert.equal(queryAnalysisEntry(caches, openRef)?.n, 1, 'current generation still readable')
  assert.equal(queryAnalysisEntry(caches, { ...openRef, analyser: { id: 'key-chords-tempo', version: 2 } })?.n, 3)
  assert.equal(isStaleAnalyserGeneration({ id: 'key-chords-tempo', version: 2 }), true)
  assert.equal(isStaleAnalyserGeneration({ id: 'key-chords-tempo', version: 1 }), false)
  assert.equal(isStaleAnalyserGeneration({ id: 'library-tier1', version: 1 }, LIBRARY_TIER1_ANALYSER), true)

  registerAnalyser({ id: 'unit-test-only', version: 1, sink: 'analysis-caches', status: 'hook', label: 'unit' })
  assert.equal(getAnalyser('unit-test-only')?.label, 'unit')
  clearAnalyserRegistryForTests()
  ensureBuiltinAnalysers()
  registerMusicAnalyserKeys()
  assert.equal(getAnalyser('unit-test-only'), undefined)
  assert.ok(getAnalyser('library-tier1'))
})
