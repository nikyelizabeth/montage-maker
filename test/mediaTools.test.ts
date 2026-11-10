import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_CONVERT } from '../src/shared/convert'
import {
  alsoMakeCatalog,
  alsoMakeInfo,
  applyRecipeConvert,
  buildRecipe,
  cleanMediaToolsRecipes,
  decideLossless,
  emptyMediaToolsRecipe,
  initialStepForEntry,
  MEDIA_TOOLS_REGIONS,
  mediaToolsGapControls,
  mediaToolsPartRows,
  mediaToolsSmartSuggestions,
  nextStep,
  prevStep,
  trimConvertClickCount,
  trimConvertClickPath,
  upsertSavedRecipe
} from '../src/shared/mediaTools'
import { DEFAULT_SPLIT } from '../src/shared/split'

test('initialStepForEntry opens Convert on Output and Split on Cut', () => {
  assert.equal(initialStepForEntry('convert'), 'output')
  assert.equal(initialStepForEntry('split'), 'cut')
  assert.equal(initialStepForEntry('media-tools'), 'files')
})

test('buildRecipe copies files, convert op and split markers', () => {
  const recipe = buildRecipe({
    name: 'Friday stream',
    files: ['a.mp4', 'b.mov'],
    convert: { ...DEFAULT_CONVERT, op: 'extractAudio', trimStart: 4, trimDuration: 12 },
    split: { ...DEFAULT_SPLIT, mode: 'markers', markers: [4.12, 31.4] },
    cutMode: 'both',
    outputMode: 'keep',
    alsoMake: ['audio-wav', 'aspect-9-16']
  })
  assert.equal(recipe.name, 'Friday stream')
  assert.deepEqual(recipe.files, ['a.mp4', 'b.mov'])
  assert.equal(recipe.cut.mode, 'both')
  assert.equal(recipe.cut.inSec, 4)
  assert.equal(recipe.cut.outSec, 16)
  assert.deepEqual(recipe.cut.pointsSec, [4.12, 31.4])
  assert.equal(recipe.cut.splitBy, 'markers')
  assert.equal(recipe.output.mode, 'keep')
  assert.equal(recipe.output.convertOp, 'extractAudio')
  assert.deepEqual(recipe.output.alsoMake, ['audio-wav', 'aspect-9-16'])
})

test('decideLossless: keep-format on keyframes is lossless', () => {
  const d = decideLossless({
    wantKeepFormat: true,
    cutTimesSec: [0, 10, 20],
    keyframeTimesSec: [0, 10, 20, 30]
  })
  assert.equal(d.lossless, true)
  assert.match(d.label, /No quality loss/)
})

test('decideLossless: off-keyframe cuts need re-encode and offer snap', () => {
  const d = decideLossless({
    wantKeepFormat: true,
    cutTimesSec: [0, 10.5],
    keyframeTimesSec: [0, 10, 20],
    toleranceSec: 0.05
  })
  assert.equal(d.lossless, false)
  assert.match(d.label, /Needs re-encode/)
  assert.deepEqual(d.snapSuggestionSec, [0, 10])
})

test('decideLossless: convert mode always re-encodes', () => {
  const d = decideLossless({
    wantKeepFormat: false,
    cutTimesSec: [0, 10],
    keyframeTimesSec: [0, 10]
  })
  assert.equal(d.lossless, false)
  assert.match(d.detail, /Convert mode/)
})

test('decideLossless: no keyframes cannot copy', () => {
  const d = decideLossless({ wantKeepFormat: true, cutTimesSec: [1], keyframeTimesSec: [] })
  assert.equal(d.lossless, false)
  assert.match(d.detail, /No keyframes/)
})

test('applyRecipeConvert writes trim from cut and op from output', () => {
  const recipe = emptyMediaToolsRecipe('x')
  recipe.cut = { ...recipe.cut, mode: 'trim', inSec: 2, outSec: 8 }
  recipe.output = { ...recipe.output, mode: 'convert', convertOp: 'videoToWebm' }
  recipe.convert = { ...DEFAULT_CONVERT, op: 'videoToMp4' }
  const next = applyRecipeConvert(DEFAULT_CONVERT, recipe)
  assert.equal(next.trimStart, 2)
  assert.equal(next.trimDuration, 6)
  assert.equal(next.op, 'videoToWebm')
})

test('nextStep / prevStep walk the wizard', () => {
  assert.equal(nextStep('files'), 'cut')
  assert.equal(nextStep('queue'), 'queue')
  assert.equal(prevStep('files'), 'files')
  assert.equal(prevStep('output'), 'cut')
})

test('trim+convert click path is at most 5 clicks', () => {
  const path = trimConvertClickPath()
  assert.ok(path.length >= 1)
  assert.ok(trimConvertClickCount() <= 5, `got ${trimConvertClickCount()}`)
  assert.deepEqual(
    path.map((s) => s.id),
    ['add-file', 'cut-trim', 'output', 'pick-convert', 'export']
  )
})

test('cleanMediaToolsRecipes and upsertSavedRecipe round-trip', () => {
  const r = buildRecipe({ name: 'Batch', files: ['a.mp4'], cutMode: 'trim', outputMode: 'convert' })
  const list = upsertSavedRecipe([], r)
  assert.equal(list.length, 1)
  const cleaned = cleanMediaToolsRecipes([{ ...list[0], extra: 1 }, { id: 1 }, null])
  assert.equal(cleaned.length, 1)
  assert.equal(cleaned[0].name, 'Batch')
  assert.deepEqual(cleaned[0].files, ['a.mp4'])
})

test('MediaToolsV2 board regions stay Files|Cut|Output|Queue', () => {
  assert.deepEqual([...MEDIA_TOOLS_REGIONS], ['files', 'cut', 'output', 'queue'])
})

test('Also-make maps to existing Convert ops; thumb stays unavailable', () => {
  const wav = alsoMakeInfo('audio-wav', DEFAULT_CONVERT)
  assert.equal(wav.settings?.op, 'extractAudio')
  assert.equal(wav.settings?.audioFormat, 'wav')
  const gif = alsoMakeInfo('gif', { ...DEFAULT_CONVERT, trimDuration: 4 })
  assert.equal(gif.settings?.op, 'videoToGif')
  assert.equal(gif.settings?.gifMaxDuration, 4)
  const nine = alsoMakeInfo('aspect-9-16', DEFAULT_CONVERT)
  assert.equal(nine.settings?.op, 'resizeVideo')
  assert.equal(nine.settings?.maxWidth, 1080)
  assert.equal(nine.settings?.maxHeight, 1920)
  const thumb = alsoMakeInfo('thumb', DEFAULT_CONVERT)
  assert.equal(thumb.settings, null)
  assert.match(thumb.reason ?? '', /not a Convert op/)
  assert.equal(alsoMakeCatalog(DEFAULT_CONVERT).length, 6)
})

test('GAPS and smart-split helpers mark unavailable engines honestly', () => {
  const gaps = mediaToolsGapControls()
  assert.ok(gaps.some((g) => g.id === 'keepMetadata' && g.available))
  assert.ok(gaps.some((g) => g.id === 'chaptersFile' && !g.available))
  assert.ok(gaps.some((g) => g.id === 'captionsSrt' && !g.available))
  assert.ok(gaps.some((g) => g.id === 'partBudget' && g.available))
  assert.ok(gaps.every((g) => g.reason), 'reasons stay on the model for title/?/help, not inline UI essays')
  const smart = mediaToolsSmartSuggestions()
  assert.equal(smart.length, 4)
  assert.ok(smart.every((s) => !s.available && s.reason))
})

test('mediaToolsPartRows names parts with proportional size and mode', () => {
  assert.deepEqual(mediaToolsPartRows([], null, (b) => `${b}`, (s) => `${s}s`), [])
  const rows = mediaToolsPartRows(
    [
      { index: 0, at: 0, to: 60 },
      { index: 1, at: 60, to: 180 },
      { index: 2, at: 180, to: 240 }
    ],
    { size: { mid: 1200 }, seconds: 240, copy: true },
    (b) => `${Math.round(b)} B`,
    (s) => `${s}s`
  )
  assert.equal(rows.length, 3)
  assert.equal(rows[0]!.label, 'Part 1')
  assert.equal(rows[0]!.durationLabel, '60s')
  assert.equal(rows[0]!.sizeLabel, '300 B')
  assert.equal(rows[1]!.sizeLabel, '600 B')
  assert.equal(rows[2]!.sizeLabel, '300 B')
  assert.ok(rows.every((r) => r.modeLabel === 'fast'))
  const precise = mediaToolsPartRows([{ index: 0, at: 0, to: 10 }], { size: { mid: 100 }, seconds: 10, copy: false }, (b) => `${b}`, (s) => `${s}`)
  assert.equal(precise[0]!.modeLabel, 'precise')
})
