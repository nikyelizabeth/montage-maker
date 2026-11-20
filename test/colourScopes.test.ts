/**
 * COLOUR-C2: pure video scope samplers (histogram, waveform, vectorscope).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  SKIN_TONE_DEG,
  buildHistogram,
  buildVectorscope,
  buildWaveform,
  luma709,
  lumaRampFrame,
  meanLuma,
  peakBin,
  solidFrame
} from '../src/shared/colour/scopeSample'

test('luma709 weights Rec.709', () => {
  assert.ok(Math.abs(luma709(255, 0, 0) - 0.2126 * 255) < 0.01)
  assert.ok(Math.abs(luma709(0, 255, 0) - 0.7152 * 255) < 0.01)
  assert.ok(Math.abs(luma709(0, 0, 255) - 0.0722 * 255) < 0.01)
  assert.equal(luma709(0, 0, 0), 0)
})

test('solid mid-grey histogram peaks near mid bin', () => {
  const frame = solidFrame(16, 16, 128, 128, 128)
  const h = buildHistogram(frame, 256)
  const peak = peakBin(h.luma)
  assert.ok(peak >= 120 && peak <= 136, `peak=${peak}`)
  assert.equal(h.luma.reduce((a, b) => a + b, 0), 16 * 16)
})

test('black vs white mean luma and histogram extremes', () => {
  const black = solidFrame(8, 8, 0, 0, 0)
  const white = solidFrame(8, 8, 255, 255, 255)
  assert.ok(meanLuma(black) < 1)
  assert.ok(meanLuma(white) > 254)
  assert.equal(peakBin(buildHistogram(black).luma), 0)
  assert.equal(peakBin(buildHistogram(white).luma), 255)
})

test('luma ramp waveform densest along diagonal', () => {
  const frame = lumaRampFrame(64, 8)
  const wf = buildWaveform(frame, 32, 32, 'luma')
  assert.equal(wf.bands, 1)
  // Left column → low levels; right column → high levels
  let leftMax = 0
  let leftAt = 0
  let rightMax = 0
  let rightAt = 0
  for (let row = 0; row < wf.levels; row++) {
    const l = wf.data[0 * wf.levels + row]!
    const r = wf.data[(wf.cols - 1) * wf.levels + row]!
    if (l > leftMax) {
      leftMax = l
      leftAt = row
    }
    if (r > rightMax) {
      rightMax = r
      rightAt = row
    }
  }
  assert.ok(leftAt < wf.levels / 3, `leftAt=${leftAt}`)
  assert.ok(rightAt > (2 * wf.levels) / 3, `rightAt=${rightAt}`)
})

test('RGB parade separates channel columns', () => {
  const red = solidFrame(8, 8, 255, 0, 0)
  const wf = buildWaveform(red, 16, 16, 'parade')
  assert.equal(wf.bands, 3)
  // R band should have energy at high levels; G/B near black
  let rHi = 0
  let gHi = 0
  for (let col = 0; col < wf.cols; col++) {
    rHi += wf.data[(0 * wf.cols + col) * wf.levels + (wf.levels - 1)]!
    gHi += wf.data[(1 * wf.cols + col) * wf.levels + (wf.levels - 1)]!
  }
  assert.ok(rHi > 0)
  assert.equal(gHi, 0)
})

test('vectorscope centres grey; red sits toward +Cr; skin line at 123°', () => {
  assert.equal(SKIN_TONE_DEG, 123)
  const grey = buildVectorscope(solidFrame(8, 8, 128, 128, 128), 64)
  const mid = (64 / 2) | 0
  assert.ok(grey.data[mid * 64 + mid]! > 0)

  const red = buildVectorscope(solidFrame(8, 8, 255, 0, 0), 64)
  // Red → positive Cr → above centre (smaller y)
  let best = 0
  let by = mid
  let bx = mid
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const v = red.data[y * 64 + x]!
      if (v > best) {
        best = v
        by = y
        bx = x
      }
    }
  }
  assert.ok(by < mid, `red y=${by}`)
  assert.ok(Math.abs(bx - mid) < 20, `red x=${bx}`)
  assert.ok(Number.isFinite(red.skin.x0) && Number.isFinite(red.skin.y1))
})

test('grading changes histogram peak (brighter after white solid vs dark)', () => {
  const dark = buildHistogram(solidFrame(16, 16, 40, 40, 40))
  const bright = buildHistogram(solidFrame(16, 16, 200, 200, 200))
  assert.ok(peakBin(bright.luma) > peakBin(dark.luma) + 50)
})
