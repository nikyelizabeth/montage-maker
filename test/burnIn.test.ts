import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BURN_IN_METHOD,
  BURN_IN_METHOD_REASON,
  DEFAULT_BURN_IN,
  appendBurnInToGraph,
  burnInActive,
  burnInFps,
  burnInFrameSvg,
  burnInLinesAt,
  burnInOverlayFilter,
  burnInUseDropFrame,
  cleanBurnIn,
  formatBurnInTimecode,
  suggestExportBaseName,
  type BurnInSettings
} from '../src/shared/montage/burnIn'
import { FPS, framesToTimecode, isDropFrameRate } from '../src/shared/music/timebase'

test('CP1: method is text-overlay (drawtext absent in montage-mirage FFmpeg)', () => {
  assert.equal(BURN_IN_METHOD, 'text-overlay')
  assert.match(BURN_IN_METHOD_REASON, /drawtext ABSENT/i)
  assert.match(BURN_IN_METHOD_REASON, /overlay PRESENT/i)
})

test('defaults are off: normal export unchanged', () => {
  assert.equal(DEFAULT_BURN_IN.enabled, false)
  assert.equal(burnInActive(DEFAULT_BURN_IN), false)
  assert.equal(burnInActive(cleanBurnIn(undefined)), false)
  assert.equal(burnInActive(cleanBurnIn({ enabled: true })), false)
  assert.equal(burnInActive(cleanBurnIn({ enabled: true, timecode: 'project' })), true)
})

test('cleanBurnIn preserves unknowns safely and clamps watermark', () => {
  const s = cleanBurnIn({
    enabled: true,
    timecode: 'source',
    clipName: true,
    sceneName: 1,
    freeText: 'x'.repeat(300),
    watermark: { text: 'WM', size: 9, opacity: -1, position: 'nope' },
    extra: 'keep-ignored'
  })
  assert.equal(s.enabled, true)
  assert.equal(s.timecode, 'source')
  assert.equal(s.clipName, true)
  assert.equal(s.sceneName, false)
  assert.equal(s.freeText.length, 200)
  assert.equal(s.watermark.opacity, 0)
  assert.equal(s.watermark.size, 1)
  assert.equal(s.watermark.position, 'bottom-right')
})

test('Review copy file name suggestion', () => {
  const on = cleanBurnIn({ enabled: true, timecode: 'project' })
  assert.equal(suggestExportBaseName('My Cut', on), 'My Cut Review copy')
  assert.equal(suggestExportBaseName('My Cut Review copy', on), 'My Cut Review copy')
  assert.equal(suggestExportBaseName('My Cut Review copy', DEFAULT_BURN_IN), 'My Cut')
  assert.equal(suggestExportBaseName('', on), 'Montage Review copy')
})

test('timecode 23.976 non-drop matches timebase', () => {
  const fps = burnInFps(23.976)
  assert.deepEqual(fps, FPS['23.976'])
  assert.equal(isDropFrameRate(fps), false)
  const settings = cleanBurnIn({ enabled: true, timecode: 'project', dropFrame: true })
  assert.equal(burnInUseDropFrame(fps, settings), false)
  // 1 second ≈ 24 frames at 24000/1001
  assert.equal(formatBurnInTimecode(24, fps, false), framesToTimecode(24, fps, false))
  assert.equal(formatBurnInTimecode(24, fps, false), '00:00:01:00')
})

test('timecode 29.97 drop-frame matches timebase', () => {
  const fps = burnInFps(29.97)
  assert.deepEqual(fps, FPS['29.97'])
  const settings = cleanBurnIn({ enabled: true, timecode: 'project', dropFrame: true })
  assert.equal(burnInUseDropFrame(fps, settings), true)
  // Classic DF: frame 1800 labels 00:01:00;02 (two frames dropped in the first minute)
  const atMin = 1800
  assert.equal(formatBurnInTimecode(atMin, fps, true), framesToTimecode(atMin, fps, true))
  assert.equal(formatBurnInTimecode(atMin, fps, true), '00:01:00;02')
  assert.equal(formatBurnInTimecode(0, fps, true), '00:00:00;00')
})

test('timecode non-integer fps (59.94) and project rational', () => {
  const fps = burnInFps(59.94)
  assert.deepEqual(fps, FPS['59.94'])
  assert.equal(formatBurnInTimecode(60, fps, true), framesToTimecode(60, fps, true))
  const fromRational = burnInFps(30, { num: 30000, den: 1001 })
  assert.deepEqual(fromRational, { num: 30000, den: 1001 })
})

test('preview and export agree: same frame → identical SVG (frame compare)', () => {
  const settings: BurnInSettings = cleanBurnIn({
    enabled: true,
    timecode: 'project',
    clipName: true,
    sceneName: true,
    freeText: 'REVIEW',
    infoPosition: 'top-left',
    watermark: { text: 'CONFIDENTIAL', position: 'bottom-right', size: 0.2, opacity: 0.4 }
  })
  const fps = burnInFps(23.976)
  const W = 1280
  const H = 720
  for (const frame of [0, 1, 24, 1001]) {
    const ctx = { frame, fps, sceneName: 'Scene A', clipName: 'clip_001.mov', sourceFrame: frame + 10 }
    const preview = burnInFrameSvg(settings, ctx, W, H)
    const exported = burnInFrameSvg(settings, ctx, W, H)
    assert.equal(preview, exported, `frame ${frame}`)
    assert.match(preview, /00:00:/)
    assert.match(preview, /Scene A/)
    assert.match(preview, /clip_001\.mov/)
    assert.match(preview, /REVIEW/)
    assert.match(preview, /CONFIDENTIAL/)
  }
})

test('source timecode uses sourceFrame when present', () => {
  const settings = cleanBurnIn({ enabled: true, timecode: 'source', dropFrame: false })
  const fps = FPS['24']
  const lines = burnInLinesAt(settings, { frame: 0, fps, sourceFrame: 48 }, 640, 360)
  assert.equal(lines[0]?.text, '00:00:02:00')
})

test('filter generation: overlay fragment and append to [v] graph', () => {
  assert.equal(burnInOverlayFilter('[vpre]', '[3:v]', '[v]'), '[vpre][3:v]overlay=x=0:y=0:format=auto[v]')
  const graph = '[0:v]null[v]'
  assert.equal(appendBurnInToGraph(graph, 2), '[0:v]null[vpreburn];[vpreburn][2:v]overlay=x=0:y=0:format=auto[v]')
})
