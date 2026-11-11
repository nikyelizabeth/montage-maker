import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exportFormat } from '../src/shared/exportFormats'
import {
  checkOutput,
  encoderMaxSide,
  isValidResolution,
  parseCustomResolution,
  RES_MAX,
  RES_MIN,
  RESOLUTION_PRESETS,
  resolutionLabel,
  resolutionProblem
} from '../src/shared/outputLimits'
import { ADVANCED_FPS, cleanDraft, draftFrom, FPS_CHOICES, fpsChoices } from '../src/shared/setup'
import { DEFAULT_AUTO_LOCK } from '../src/shared/library'
import { DEFAULT_CONVERT } from '../src/shared/convert'
import { DEFAULT_PERFORMANCE } from '../src/shared/perf'
import { DEFAULT_RENDER_SETTINGS, DEFAULT_UI, type AppSettings } from '../src/shared/types'

test('presets: existing sizes kept, ultrawide group added, grouped landscape → ultrawide → vertical/square', () => {
  const ids = RESOLUTION_PRESETS.map((p) => p.id)
  for (const old of ['1920x1080', '1280x720', '3840x2160', '1080x1920', '1080x1080']) assert.ok(ids.includes(old as never), old)
  assert.deepEqual(
    RESOLUTION_PRESETS.filter((p) => p.group === 'ultrawide').map((p) => p.id),
    ['5120x1440', '3840x1080', '3440x1440', '2560x1080']
  )
  assert.equal(resolutionLabel('5120x1440'), 'Ultrawide 32:9 (5120×1440)')
  assert.equal(resolutionLabel('1234x568'), '1234×568')
  const groups = RESOLUTION_PRESETS.map((p) => p.group)
  // Groups are contiguous and in order.
  assert.deepEqual([...new Set(groups)], ['landscape', 'ultrawide', 'vertical'])
  assert.equal(groups.lastIndexOf('landscape') < groups.indexOf('ultrawide'), true)
  for (const p of RESOLUTION_PRESETS) assert.ok(isValidResolution(p.id), p.id)
})

test('custom resolution: even, whole numbers, 16 to 8192 a side', () => {
  assert.equal(resolutionProblem(5120, 1440), null)
  assert.equal(resolutionProblem(RES_MIN, RES_MIN), null)
  assert.equal(resolutionProblem(RES_MAX, RES_MAX), null)
  assert.match(resolutionProblem(1921, 1080)!, /even/)
  assert.match(resolutionProblem(1920, 1081)!, /even/)
  assert.match(resolutionProblem(14, 1080)!, /at least 16/)
  assert.match(resolutionProblem(8194, 1080)!, /at most 8,192/)
  assert.match(resolutionProblem(1920.5, 1080)!, /whole/)
  assert.deepEqual(parseCustomResolution(' 5120 ', '1440'), { resolution: '5120x1440' })
  assert.match((parseCustomResolution('', '1440') as { problem: string }).problem, /Type a width/)
  assert.match((parseCustomResolution('abc', '1440') as { problem: string }).problem, /Type a width/)
  assert.match((parseCustomResolution('5121', '1440') as { problem: string }).problem, /even/)
  assert.equal(isValidResolution('5120x1440'), true)
  assert.equal(isValidResolution('8200x1440'), false)
  assert.equal(isValidResolution('5121x1440'), false)
  assert.equal(isValidResolution('5120 x 1440'), false)
  assert.equal(isValidResolution(5120), false)
})

test('encoder limits: hardware H.264 stops at 4096, HEVC/AV1 and the CPU go to 8192', () => {
  for (const k of ['nvenc', 'qsv', 'amf'] as const) assert.equal(encoderMaxSide('h264', k), 4096)
  assert.equal(encoderMaxSide('h264', 'x264'), 8192)
  assert.equal(encoderMaxSide('hevc', 'nvenc'), 8192)
  assert.equal(encoderMaxSide('av1', 'nvenc'), 8192)

  const h264 = exportFormat('mp4-h264')
  const big = checkOutput(h264, 'nvenc', 5120, 1440, 60)
  assert.match(big.sizeProblem!, /4,096/)
  assert.match(big.sizeProblem!, /HEVC or AV1/)
  assert.equal(big.cpuCanDo, true)
  assert.equal(checkOutput(h264, 'nvenc', 4096, 2160, 60).sizeProblem, null)
  assert.match(checkOutput(h264, 'nvenc', 1440, 5120, 60).sizeProblem!, /4,096/)
  assert.equal(checkOutput(h264, 'x264', 5120, 1440, 60).sizeProblem, null)
  assert.equal(checkOutput(exportFormat('mkv-h264'), 'qsv', 5120, 1440, 60).sizeProblem !== null, true)
  for (const id of ['mp4-hevc', 'mkv-hevc', 'mp4-av1'] as const) {
    assert.equal(checkOutput(exportFormat(id), 'nvenc', 8192, 4320, 30).sizeProblem, null, id)
    assert.equal(checkOutput(exportFormat(id), 'nvenc', 5120, 1440, 240).sizeProblem, null, id)
  }
  // AV1 has a CPU encoder (SVT-AV1) since the AV1 CPU option.
  assert.equal(checkOutput(exportFormat('mp4-av1'), 'nvenc', 5120, 1440, 60).cpuCanDo, true)
})

test('rate and level limits: 5120×1440@240 fits the top levels; bigger pictures or rates get a note', () => {
  const hevc = exportFormat('mp4-hevc')
  assert.deepEqual(checkOutput(hevc, 'nvenc', 5120, 1440, 240).notes, [])
  assert.deepEqual(checkOutput(exportFormat('mp4-av1'), 'nvenc', 5120, 1440, 240).notes, [])
  assert.match(checkOutput(hevc, 'nvenc', 7680, 4320, 240).notes[0], /240 fps is more than HEVC level 6.2/)
  assert.match(checkOutput(hevc, 'nvenc', 8192, 8192, 30).notes[0], /larger than HEVC level 6.2/)
  assert.deepEqual(checkOutput(exportFormat('mov-prores'), 'x264', 8192, 8192, 240).notes, [])
})

test('frame rates: 50 and 120 for everyone, 144 and 240 in Advanced Mode only', () => {
  assert.deepEqual(FPS_CHOICES, [24, 25, 30, 50, 60, 120])
  assert.deepEqual(ADVANCED_FPS, [144, 240])
  assert.deepEqual(fpsChoices(false), [24, 25, 30, 50, 60, 120])
  assert.deepEqual(fpsChoices(true), [24, 25, 30, 50, 60, 120, 144, 240])
  // A project already at 240 keeps showing it in Quick Mode.
  assert.deepEqual(fpsChoices(false, 240), [24, 25, 30, 50, 60, 120, 240])
  assert.deepEqual(fpsChoices(true, 60), fpsChoices(true))
})

test('setup draft keeps ultrawide/custom sizes and the high frame rates', () => {
  const s: AppSettings = {
    outputDir: 'D:\\Out',
    ui: { ...DEFAULT_UI },
    render: { ...DEFAULT_RENDER_SETTINGS },
    convert: { ...DEFAULT_CONVERT },
    performance: { ...DEFAULT_PERFORMANCE }
  } as AppSettings
  const base = draftFrom(s, DEFAULT_AUTO_LOCK)
  const d = cleanDraft({ ...base, resolution: '5120x1440', fps: 240 }, base)
  assert.equal(d.resolution, '5120x1440')
  assert.equal(d.fps, 240)
  assert.equal(cleanDraft({ ...base, resolution: '5121x1440', fps: 59 }, base).resolution, base.resolution)
  assert.equal(cleanDraft({ ...base, resolution: '20000x1440' }, base).resolution, base.resolution)
})
