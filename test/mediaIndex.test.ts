import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DEFAULT_QUERY, queryAssets, type Asset } from '../src/shared/library'
import {
  ANALYSIS_VERSION,
  analysisTerms,
  brightnessOf,
  buildAnalysis,
  complement,
  keyframesFor,
  needsAnalysis,
  paceOf,
  parseLoudness,
  parseSceneLog,
  parseSilenceLog,
  type MediaAnalysis
} from '../src/shared/mediaIndex'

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
    assert.ok(r.activity && r.activity.length >= 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
