/**
 * COLOUR-HDR: grade vs tonemap order quotes + graph placement.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EXPORT_HDR_NATIVE_ORDER_QUOTE,
  EXPORT_HDR_WITH_GRADE_ORDER_QUOTE,
  EXPORT_SDR_LIMITED_WITH_GRADE,
  EXPORT_SDR_WITH_GRADE,
  PREVIEW_GRADE_AFTER_TONEMAP,
  PREVIEW_ORDER_QUOTE,
  gradeRunsAfterTonemap,
  previewRequiresTonemapBeforeGrade,
  quoteHdrColourOrder
} from '../src/shared/colour/hdrGradeOrder'
import { HDR_PREVIEW_ALLOWED } from '../src/shared/colour/policy'
import { identityGrade, type GradeSpec } from '../src/shared/colour/gradeSpec'
import { colourFxAfterTonemap, HDR_COLOUR_PIPELINE_QUOTES, stagesBeforeColourFx } from '../src/shared/montage/hdrColourPipeline'
import { ffGrade, ffLook, ffUserLut } from '../src/shared/montage/filters'
import { hdrMetaFor, toSdr, toSdrPrefix, x265OutParams, type ColorInfo } from '../src/main/hdr'
import { hdrNative, hdrLimit, segmentPicture, sdrPrefix } from '../src/main/segmentGraph'
import type { HdrSettings } from '../src/shared/color'
import type { MediaItem } from '../src/shared/types'

const pq: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv', mastering: { maxLum: 1000, minLum: 0.005 }, maxCll: 800 }
const hlg: HdrSettings = { transfer: 'hlg', refWhite: 203 }
const look = {
  cw: 128,
  ch: 72,
  fit: 'contain' as const,
  focusX: 0.5,
  focusY: 0.5,
  letterbox: 'color' as const,
  background: '#000000'
}
const video = (p: string): MediaItem => ({
  id: 'v',
  path: p,
  name: 'v',
  kind: 'video',
  naturalDuration: 2,
  width: 128,
  height: 72,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

const graded: GradeSpec = {
  version: 1,
  workingSpace: 'display-srgb',
  adjustments: {
    exposure: 0.2,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    saturation: 0,
    vibrance: 0
  }
}

test('COLOUR-HDR quotes: preview tonemap then display-referred grade', () => {
  assert.equal(HDR_PREVIEW_ALLOWED, false)
  assert.equal(previewRequiresTonemapBeforeGrade(), true)
  assert.equal(gradeRunsAfterTonemap(), true)
  assert.equal(
    PREVIEW_ORDER_QUOTE,
    'source-hdr → tonemap-hdr-to-sdr → display-referred-grade → creative-looks → user-lut → sdr-preview-display'
  )
  assert.equal(quoteHdrColourOrder(PREVIEW_GRADE_AFTER_TONEMAP), PREVIEW_ORDER_QUOTE)
  assert.equal(HDR_COLOUR_PIPELINE_QUOTES.preview, PREVIEW_ORDER_QUOTE)
})

test('COLOUR-HDR quotes: HDR export with grade is SDR-limited; native has no grade', () => {
  assert.equal(
    EXPORT_HDR_WITH_GRADE_ORDER_QUOTE,
    'source-hdr → tonemap-hdr-to-sdr → display-referred-grade → creative-looks → user-lut → sdr-to-hdr-output'
  )
  assert.equal(EXPORT_HDR_NATIVE_ORDER_QUOTE, 'source-hdr → hdr-native-to-output')
  assert.equal(quoteHdrColourOrder(EXPORT_SDR_LIMITED_WITH_GRADE), EXPORT_HDR_WITH_GRADE_ORDER_QUOTE)
  assert.ok(quoteHdrColourOrder(EXPORT_SDR_WITH_GRADE).includes('display-referred-grade'))
  assert.equal(HDR_COLOUR_PIPELINE_QUOTES.exportHdrWithGrade, EXPORT_HDR_WITH_GRADE_ORDER_QUOTE)
  assert.equal(HDR_COLOUR_PIPELINE_QUOTES.exportHdrNative, EXPORT_HDR_NATIVE_ORDER_QUOTE)
})

test('colourFxAfterTonemap joins grade after the tonemap prefix stages', () => {
  assert.deepEqual(stagesBeforeColourFx(true), ['source-hdr', 'tonemap-hdr-to-sdr'])
  assert.deepEqual(stagesBeforeColourFx(false), [])
  const gradeFx = ffGrade(graded, 'C:/cache/grade.cube')
  const lookFx = ffLook([{ name: 'sepia', strength: 1 }], 128, 72)
  const lutFx = ffUserLut('C:/cache/user.cube')
  assert.ok(gradeFx.includes('lut3d'))
  assert.equal(colourFxAfterTonemap(gradeFx, lookFx, lutFx, 'grade-then-lut'), gradeFx + lookFx + lutFx)
  assert.equal(colourFxAfterTonemap(gradeFx, lookFx, lutFx, 'lut-then-grade'), lutFx + gradeFx + lookFx)
  const chain = toSdrPrefix(pq) + colourFxAfterTonemap(gradeFx, lookFx, lutFx)
  const tonemapAt = chain.indexOf('tonemap')
  const lutAt = chain.indexOf('lut3d')
  assert.ok(tonemapAt >= 0 && lutAt > tonemapAt, `tonemap before lut3d: ${chain}`)
})

test('graph placement: graded HDR clip is SDR-limited; tonemap precedes grade lut3d', () => {
  const item = video('C:/a.mp4')
  const plain = { item, start: 0, duration: 1, hold: 0, filter: 'none' as const }
  const withGrade = { ...plain, grade: graded }
  assert.equal(hdrNative(plain as never, look, pq, hlg), true)
  assert.equal(hdrNative(withGrade as never, look, pq, hlg), false)
  assert.equal(hdrLimit(withGrade as never, look, pq, hlg), 'effects')

  const gradeFx = ffGrade(graded, 'C:/g.cube')
  const fx = (): string => gradeFx
  const graph = segmentPicture({ clip: withGrade as never, look, play: 25, skip: 0, lead: 0, color: pq }, 25, fx, hlg)
  const prefix = sdrPrefix(withGrade as never, look, pq)
  assert.ok(prefix.includes('tonemap'), prefix)
  assert.ok(toSdr(pq).includes('tonemap'))
  assert.ok(graph.includes('tonemap'), graph)
  assert.ok(graph.includes('lut3d'), graph)
  assert.ok(graph.indexOf('tonemap') < graph.indexOf('lut3d'), graph)
  // SDR-limited tail converts graded SDR into the HDR output signal
  assert.ok(graph.includes('zscale=tin=709') || graph.includes('graphicsToOutput') || /t=arib-std-b67|t=smpte2084/.test(graph), graph)
})

test('identity grade does not force SDR-limited; metadata path still quotes MaxCLL/MaxFALL', () => {
  const item = video('C:/b.mp4')
  const idClip = { item, start: 0, duration: 1, hold: 0, filter: 'none' as const, grade: identityGrade() }
  assert.equal(hdrNative(idClip as never, look, pq, hlg), true)
  assert.equal(ffGrade(identityGrade(), 'C:/g.cube'), '')

  const meta = hdrMetaFor([pq, { ...pq, mastering: { maxLum: 4000, minLum: 0.005 }, maxCll: 3000 }])
  assert.deepEqual(meta, { maxLum: 4000, minLum: 0.005, maxCll: 3000, maxFall: 400 })
  const params = x265OutParams({ transfer: 'pq', refWhite: 203 }, meta)
  assert.ok(params.includes('master-display=') && params.includes('max-cll=3000,400') && params.includes('hdr10=1'), params)
})
