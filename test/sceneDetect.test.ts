import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { type Asset, type DomainIndex } from '../src/shared/library'
import {
  SCENE_DETECT_ANALYSER,
  SCENE_GRADUAL_TOLERANCE_SEC,
  SCENE_HARD_TOLERANCE_FRAMES,
  buildSceneDetectReport,
  classifySceneCuts,
  clearAnalyserRegistryForTests,
  ensureBuiltinAnalysers,
  getAnalyser,
  mergeAnalysis,
  sceneHardToleranceSec,
  type MediaAnalysis
} from '../src/shared/mediaIndex'

test('scene-detect analyser is active on the shared library-asset cache', () => {
  clearAnalyserRegistryForTests()
  ensureBuiltinAnalysers()
  const reg = getAnalyser(SCENE_DETECT_ANALYSER.id)
  assert.ok(reg)
  assert.equal(reg.status, 'active')
  assert.equal(reg.sink, 'library-asset')
  assert.equal(reg.version, SCENE_DETECT_ANALYSER.version)
})

test('classifySceneCuts keeps hard cuts and marks lower-tier-only times as gradual', () => {
  const cuts = classifySceneCuts([3.0], [3.04, 5.0, 5.1], 0.25)
  assert.deepEqual(
    cuts.map((c) => ({ t: c.t, kind: c.kind })),
    [
      { t: 3, kind: 'hard' },
      { t: 5, kind: 'gradual' }
    ]
  )
  const report = buildSceneDetectReport(cuts, { source: '10|1', fps: 25 })
  assert.equal(report.by, 'scene-detect')
  assert.equal(report.tolerances.hardFrames, SCENE_HARD_TOLERANCE_FRAMES)
  assert.equal(report.tolerances.gradualSec, SCENE_GRADUAL_TOLERANCE_SEC)
  assert.equal(sceneHardToleranceSec(25), 1 / 25)
})

test('mergeAnalysis keeps sceneDetect across a tier-1 re-analysis of the same file', () => {
  const report = buildSceneDetectReport([{ t: 2, kind: 'hard' }], { source: '10|5', fps: 25 }, 't0')
  const prev: MediaAnalysis = {
    v: 2,
    at: 't0',
    source: '10|5',
    version: 1,
    scenes: [2],
    sceneDetect: report,
    brightness: { mean: 0.4, label: 'normal' }
  }
  const next: MediaAnalysis = { v: 2, at: 't1', source: '10|5', version: 1, scenes: [2.1], pace: 'calm' }
  const merged = mergeAnalysis(prev, next)
  assert.deepEqual(merged.sceneDetect, report)
  assert.equal(merged.scenes?.[0], 2.1)
  assert.equal(merged.brightness?.label, undefined)
  const changed = mergeAnalysis(prev, { ...next, source: '11|5' })
  assert.equal(changed.sceneDetect, undefined)
})

test('hard-cut fixture: known cut within ±1 frame; gradual tolerance recorded', async () => {
  const { detectScenesOnFile, sceneDetectTierArgs } = await import('../src/main/library/sceneDetect')
  const { FFMPEG } = await import('../src/main/ffmpeg')
  const hardArgs = sceneDetectTierArgs('f.mp4', 0.35)
  assert.ok(hardArgs.some((a) => a.includes("gt(scene\\,0.35)")))
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-nf3-'))
  try {
    const hardFile = path.join(dir, 'hard.mp4')
    const genHard = spawnSync(
      FFMPEG,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=black:s=320x240:r=25:d=3',
        '-f',
        'lavfi',
        '-i',
        'color=c=white:s=320x240:r=25:d=3',
        '-filter_complex',
        '[0][1]concat=n=2:v=1:a=0',
        '-t',
        '6',
        '-pix_fmt',
        'yuv420p',
        hardFile
      ],
      { encoding: 'utf8' }
    )
    assert.equal(genHard.status, 0, genHard.stderr)
    const progress: string[] = []
    const hard = await detectScenesOnFile(
      hardFile,
      { duration: 6, source: 's', fps: 25 },
      new AbortController().signal,
      (p) => progress.push(p.phase)
    )
    assert.ok(progress.includes('hard') && progress.includes('gradual'))
    assert.equal(hard.tolerances.hardFrames, 1)
    assert.equal(hard.tolerances.gradualSec, SCENE_GRADUAL_TOLERANCE_SEC)
    const band = sceneHardToleranceSec(25)
    assert.ok(
      hard.cuts.some((c) => c.kind === 'hard' && Math.abs(c.t - 3) <= band),
      `expected hard cut near 3s ±${band}s, got ${JSON.stringify(hard.cuts)}`
    )

    const fadeFile = path.join(dir, 'fade.mp4')
    const genFade = spawnSync(
      FFMPEG,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=black:s=320x240:r=25:d=3',
        '-f',
        'lavfi',
        '-i',
        'color=c=white:s=320x240:r=25:d=3',
        '-filter_complex',
        '[0][1]xfade=transition=fade:duration=1:offset=1.5',
        '-t',
        '4.5',
        '-pix_fmt',
        'yuv420p',
        fadeFile
      ],
      { encoding: 'utf8' }
    )
    assert.equal(genFade.status, 0, genFade.stderr)
    const fade = await detectScenesOnFile(fadeFile, { duration: 4.5, source: 'f', fps: 25 }, new AbortController().signal)
    const nearFade = fade.cuts.filter((c) => Math.abs(c.t - 2) <= SCENE_GRADUAL_TOLERANCE_SEC)
    assert.ok(nearFade.length >= 1, `expected a cut near fade midpoint, got ${JSON.stringify(fade.cuts)}`)
    assert.equal(fade.tolerances.gradualSec, SCENE_GRADUAL_TOLERANCE_SEC)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('cancelled scene-detect job leaves no stale commit', async () => {
  const { runSceneDetectJob, detectScenesOnFile } = await import('../src/main/library/sceneDetect')
  const { FFMPEG } = await import('../src/main/ffmpeg')
  const mediaDir = mkdtempSync(path.join(os.tmpdir(), 'mm-nf3-media-'))
  try {
    const file = path.join(mediaDir, 'clip.mp4')
    const gen = spawnSync(
      FFMPEG,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=red:s=160x120:r=25:d=4',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=160x120:r=25:d=4',
        '-filter_complex',
        '[0][1]concat=n=2:v=1:a=0',
        '-t',
        '8',
        '-pix_fmt',
        'yuv420p',
        file
      ],
      { encoding: 'utf8' }
    )
    assert.equal(gen.status, 0, gen.stderr)

    const acFile = new AbortController()
    acFile.abort()
    await assert.rejects(() => detectScenesOnFile(file, { duration: 8, source: '1|1', fps: 25 }, acFile.signal), /cancelled/)

    const prior: MediaAnalysis = { v: 2, at: 'before', source: '1|1', version: 1, scenes: [1.5] }
    const asset: Asset = {
      id: 'a1',
      kind: 'video',
      storage: { type: 'reference', path: file },
      originalName: 'clip.mp4',
      size: 1,
      mtimeMs: 1,
      folderId: null,
      favorite: false,
      tags: [],
      importedAt: '2026-01-01T00:00:00.000Z',
      prep: 'ready',
      version: 1,
      origin: 'import',
      duration: 8,
      fps: 25,
      analysis: { ...prior }
    }
    const ix = { domain: null, assets: [asset] } as DomainIndex
    const deps = { src: () => file, isUnlocked: () => true }

    const before = JSON.stringify(asset.analysis)
    const ac = new AbortController()
    ac.abort()
    const result = await runSceneDetectJob(deps, ix, asset, ac.signal)
    assert.equal(result, 'stopped')
    assert.equal(JSON.stringify(asset.analysis), before)
    assert.equal(asset.analysis?.sceneDetect, undefined)
    assert.deepEqual(asset.analysis?.scenes, [1.5])

    // Abort as soon as hard-tier progress is reported — still no commit.
    const acMid = new AbortController()
    const midResult = await runSceneDetectJob(deps, ix, asset, acMid.signal, (p) => {
      if (p.phase === 'hard') acMid.abort()
    })
    assert.equal(midResult, 'stopped')
    assert.equal(JSON.stringify(asset.analysis), before)
    assert.equal(asset.analysis?.sceneDetect, undefined)
  } finally {
    rmSync(mediaDir, { recursive: true, force: true })
  }
})
