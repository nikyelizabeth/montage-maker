import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  encoderUsedForLimits,
  exportAttentionFlags,
  exportFileBase,
  exportIsBlocked,
  exportWhyText,
  findMatchingExportPreset,
  likelyEncoder,
  orientationOf,
  sameExportAudio,
  sizeOf,
  sizesFor,
  watermarkFractionToPercent,
  watermarkPercentToFraction
} from '../src/renderer/src/components/exportSetupComplexityHelpers'
import { exportFormat, formatTestId } from '../src/shared/exportFormats'
import type { PerfSnapshot } from '../src/shared/perf'
import { defaultAudio } from '../src/shared/audioQuality'
import type { ExportPreset } from '../src/shared/types'

test('sizeOf / orientationOf / sizesFor round-trip orientations', () => {
  assert.equal(sizeOf('landscape', 1080), '1920x1080')
  assert.equal(sizeOf('vertical', 1080), '1080x1920')
  assert.equal(sizeOf('square', 1080), '1080x1080')
  assert.deepEqual(orientationOf('1920x1080'), { orientation: 'landscape', short: 1080 })
  assert.deepEqual(orientationOf('1080x1080'), { orientation: 'square', short: 1080 })
  assert.deepEqual(orientationOf('5120x1440'), { orientation: 'ultrawide', short: 1440 })
  assert.ok(sizesFor('landscape').some((x) => x.id === '1920x1080'))
  assert.ok(sizesFor('ultrawide').length >= 1)
})

test('likelyEncoder prefers planned GPU when the format test passed', () => {
  const h264 = exportFormat('mp4-h264')
  const hevc = exportFormat('mp4-hevc')
  const av1 = exportFormat('mp4-av1')
  assert.equal(likelyEncoder(av1, null), 'nvenc')
  assert.equal(likelyEncoder(h264, null), 'x264')
  const perf = {
    budget: { encoder: { kind: 'nvenc', testId: 'nvenc' } },
    hardware: { formatTests: [{ id: formatTestId(hevc.id, 'nvenc'), ok: true }] }
  } as unknown as PerfSnapshot
  assert.equal(likelyEncoder(h264, perf), 'nvenc')
  assert.equal(likelyEncoder(hevc, perf), 'nvenc')
  const miss = {
    budget: { encoder: { kind: 'nvenc', testId: 'nvenc' } },
    hardware: { formatTests: [{ id: formatTestId(hevc.id, 'nvenc'), ok: false }] }
  } as unknown as PerfSnapshot
  assert.equal(likelyEncoder(hevc, miss), 'x264')
})

test('exportWhyText priority matches the Export button title cascade', () => {
  const base = {
    space: null as null,
    problem: null as string | null,
    formatOk: true,
    formatChecking: false,
    formatReason: 'no',
    sizeBlocked: false,
    sizeProblem: null as string | null,
    targetsError: null as string | null,
    targetIssue: null as string | null,
    hasTargets: true
  }
  assert.match(exportWhyText({ ...base, space: 'insufficient' }), /disk space/)
  assert.equal(exportWhyText({ ...base, problem: 'Range bad' }), 'Range bad')
  assert.match(exportWhyText({ ...base, formatOk: false, formatChecking: true }), /still being checked/)
  assert.match(exportWhyText({ ...base, formatOk: false, formatReason: 'GPU' }), /GPU/)
  assert.equal(exportWhyText({ ...base, sizeBlocked: true, sizeProblem: 'Too big' }), 'Too big')
  assert.equal(exportWhyText({ ...base, targetsError: 'Names failed' }), 'Names failed')
  assert.equal(exportWhyText({ ...base, targetIssue: 'Locked' }), 'Locked')
  assert.match(exportWhyText({ ...base, hasTargets: false }), /Working out the file names/)
  assert.match(exportWhyText(base), /Jobs queue/)
})

test('exportIsBlocked / attention / matching / audio helpers', () => {
  assert.equal(
    exportIsBlocked({
      problem: null,
      hdrProblem: null,
      formatOk: true,
      sizeBlocked: false,
      hasTargets: true,
      targetsError: null,
      targetIssue: null
    }),
    false
  )
  assert.equal(
    exportIsBlocked({
      problem: null,
      hdrProblem: null,
      formatOk: true,
      sizeBlocked: false,
      hasTargets: false,
      targetsError: null,
      targetIssue: null
    }),
    true
  )
  assert.deepEqual(
    exportAttentionFlags({
      formatOk: false,
      sizeBlocked: true,
      hdrProblem: 'hdr',
      problem: 'range',
      targetsError: null,
      targetIssue: 'dest'
    }),
    { format: true, video: true, colour: true, range: true, after: true }
  )
  assert.equal(exportFileBase('C:\\\\out\\\\clip.mp4'), 'clip.mp4')
  assert.equal(exportFileBase('/tmp/a/b.mov'), 'b.mov')
  assert.equal(encoderUsedForLimits('too big', 'nvenc'), 'x264')
  assert.equal(encoderUsedForLimits(null, 'nvenc'), 'nvenc')

  const audio = defaultAudio('mp4')
  assert.equal(sameExportAudio('mp4', audio, audio), true)
  const presets: ExportPreset[] = [
    { id: '1', name: 'A', format: 'mp4-h264', quality: 'standard', resolution: '1920x1080', fps: 30, audio },
    { id: '2', name: 'B', format: 'mp4-h264', quality: 'high', resolution: '1920x1080', fps: 30, audio }
  ]
  assert.equal(
    findMatchingExportPreset(presets, {
      formatId: 'mp4-h264',
      quality: 'standard',
      resolution: '1920x1080',
      fps: 30,
      audio,
      hdr: null,
      container: 'mp4'
    })?.id,
    '1'
  )
  assert.equal(
    findMatchingExportPreset(presets, {
      formatId: 'mp4-h264',
      quality: 'standard',
      resolution: '1920x1080',
      fps: 60,
      audio,
      hdr: null,
      container: 'mp4'
    }),
    undefined
  )
})

test('ExportSetup still wires applyPreset / view memory / footer estimate (source)', () => {
  const setup = readFileSync('src/renderer/src/components/ExportSetup.tsx', 'utf8')
  assert.match(setup, /const applyPreset = \(p: ExportPreset\): void => onRender\(presetPatch\(p\)\)/)
  assert.match(setup, /<ExportEstimateFoot expanded=\{estOpen\} onExpanded=\{setEstOpen\} \/>/)
  assert.match(setup, /useState\(!!props\.openDetails\)/)
  assert.ok(setup.indexOf('className="export-adv"') < setup.indexOf("{view === 'advanced' && checks}"))
  assert.match(setup, /useState<ExportView>\(\(\) => exportViewOf\(props\.exportView, props\.quick\)\)/)
  assert.match(setup, /props\.onExportView\?\.\(v\)/)
})

test('FIX-UIREVIEW-1.6.16 cp1: watermark Size / Opacity percent <-> stored fraction; empty/invalid keeps the last value, values clamp', () => {
  assert.equal(watermarkFractionToPercent(0.12), 12)
  assert.equal(watermarkFractionToPercent(0.35), 35)
  // Opacity (0–100 %): an empty or invalid entry never stores 0 (invisible watermark) — the previous value stays.
  assert.equal(watermarkPercentToFraction('', 0.35, 0, 100), 0.35)
  assert.equal(watermarkPercentToFraction('  ', 0.35, 0, 100), 0.35)
  assert.equal(watermarkPercentToFraction('abc', 0.35, 0, 100), 0.35)
  assert.equal(watermarkPercentToFraction(Number.NaN, 0.35, 0, 100), 0.35)
  assert.equal(watermarkPercentToFraction(undefined, 0.35, 0, 100), 0.35)
  assert.equal(watermarkPercentToFraction(40, 0.35, 0, 100), 0.4)
  assert.equal(watermarkPercentToFraction('55', 0.35, 0, 100), 0.55)
  assert.equal(watermarkPercentToFraction(250, 0.35, 0, 100), 1, 'clamped to 100 %')
  assert.equal(watermarkPercentToFraction(-5, 0.35, 0, 100), 0, 'clamped to 0 % (only a deliberate move to 0 reaches it)')
  // Size (5–100 %)
  assert.equal(watermarkPercentToFraction(0, 0.12, 5, 100), 0.05, 'Size never below 5 %')
  assert.equal(watermarkPercentToFraction('', 0.12, 5, 100), 0.12)
  assert.equal(watermarkPercentToFraction(130, 0.12, 5, 100), 1)
})

test('FIX-UIREVIEW-1.6.16 cp1/cp4: burn-in uses the shared Slider in percent; Choose… has a contextual accessible name (source)', () => {
  const setup = readFileSync('src/renderer/src/components/ExportSetup.tsx', 'utf8')
  const start = setup.indexOf('data-testid="export-burn-in"')
  const burn = setup.slice(start, setup.indexOf('export-burn-in-review-name', start))
  assert.ok(start > 0 && burn.length > 0)
  assert.equal(/type="number"/.test(burn), false, 'no raw number inputs in the burn-in section')
  assert.equal((burn.match(/<Slider/g) ?? []).length, 2)
  assert.match(burn, /aria-label="Choose watermark image"/)
})
