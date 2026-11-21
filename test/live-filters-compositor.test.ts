import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LIVE_FILTER_TOLERANCE,
  blitCoverRgba,
  composeLiveProgram,
  meanAbsDiffRgba,
  type LivePictureFrame
} from '../src/shared/live/compositor'
import { chartLutCube, cleanLiveFilterStack } from '../src/shared/live/filters'
import type { LiveScene, LiveSceneSet } from '../src/shared/live/scene'
import { composeLiveProgram as programCompose } from '../src/main/liveRecord'

function solid(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    out[o] = r
    out[o + 1] = g
    out[o + 2] = b
    out[o + 3] = a
  }
  return out
}

function greenScreenFixture(w: number, h: number): Uint8ClampedArray {
  const out = solid(w, h, 0, 255, 0, 255)
  for (let y = 0; y < h; y++) {
    for (let x = Math.floor(w / 2); x < w; x++) {
      const o = (y * w + x) * 4
      out[o] = 200
      out[o + 1] = 40
      out[o + 2] = 180
      out[o + 3] = 255
    }
  }
  return out
}

const sceneSingle = (): LiveScene => ({
  id: 's1',
  name: 'Main',
  layout: { id: 'single' },
  sources: ['cam']
})

const setWithCrop = (): LiveSceneSet => ({
  sources: [
    {
      id: 'cam',
      kind: 'camera',
      label: 'Cam',
      filters: cleanLiveFilterStack([
        { id: 'f1', opId: 'geometry.crop', params: { cropX: 0.25, cropY: 0.25, cropW: 0.5, cropH: 0.5 } }
      ])
    }
  ],
  scenes: [sceneSingle()]
})

test('composeLiveProgram: fixture frame runs applyLiveFilterStack; preview≈program', () => {
  const set = setWithCrop()
  const scene = set.scenes[0]!
  const fw = 16
  const fh = 16
  const frame: LivePictureFrame = {
    sourceId: 'cam',
    rgba: solid(fw, fh, 120, 130, 140),
    width: fw,
    height: fh
  }
  const outW = 32
  const outH = 18
  const preview = composeLiveProgram(scene, set.sources, [frame], outW, outH, { backend: 'preview-canvas' })
  const program = composeLiveProgram(scene, set.sources, [frame], outW, outH, { backend: 'ffmpeg' })
  assert.deepEqual(preview.painted, ['cam'])
  assert.deepEqual(program.painted, ['cam'])
  assert.equal(preview.skipped.length, 0)
  assert.ok(meanAbsDiffRgba(preview.rgba, program.rgba) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)
  // Crop zeros outside the window before blit — centre of the panel should still be opaque picture.
  const mid = ((Math.floor(outH / 2) * outW) + Math.floor(outW / 2)) * 4
  assert.ok((preview.rgba[mid + 3] ?? 0) > 200)
})

test('composeLiveProgram: chroma fixture + hardware loss / missing LUT stay honest', () => {
  const scene = sceneSingle()
  const sources: LiveSceneSet['sources'] = [
    {
      id: 'cam',
      kind: 'camera',
      label: 'Cam',
      filters: cleanLiveFilterStack([
        {
          id: 'c1',
          opId: 'key.chroma',
          params: { keyR: 0, keyG: 1, keyB: 0, threshold: 0.2, softness: 0.05, spill: 0.2 }
        },
        { id: 'l1', opId: 'colour.lut', params: { intensity: 1 } }
      ])
    }
  ]
  const fw = 8
  const fh = 8
  const frame: LivePictureFrame = { sourceId: 'cam', rgba: greenScreenFixture(fw, fh), width: fw, height: fh }

  const lost = composeLiveProgram(scene, sources, [frame], 16, 16, { backend: 'none' })
  assert.ok(lost.skipped.some((s) => /No picture backend/i.test(s)))
  // Unfiltered green screen still painted (honest skip, no invented picture).
  assert.deepEqual(lost.painted, ['cam'])

  const noLut = composeLiveProgram(scene, sources, [frame], 16, 16, { backend: 'cpu' })
  assert.ok(noLut.skipped.some((s) => /no LUT/i.test(s)))
  assert.deepEqual(noLut.painted, ['cam'])

  const withLut = composeLiveProgram(scene, sources, [frame], 16, 16, {
    backend: 'cpu',
    lutCube: chartLutCube()
  })
  assert.equal(withLut.skipped.length, 0)
  assert.deepEqual(withLut.painted, ['cam'])
})

test('composeLiveProgram: missing picture frame is skipped without inventing pixels', () => {
  const set = setWithCrop()
  const r = composeLiveProgram(set.scenes[0]!, set.sources, [], 20, 12, { backend: 'cpu' })
  assert.deepEqual(r.painted, [])
  assert.match(r.skipped[0] ?? '', /no picture frame/)
  // Cleared black frame only.
  assert.equal(r.rgba[0], 0)
  assert.equal(r.rgba[3], 255)
})

test('blitCoverRgba places opaque source into the rect', () => {
  const dest = solid(8, 8, 0, 0, 0, 255)
  const src = solid(2, 2, 255, 0, 0, 255)
  blitCoverRgba(dest, 8, 8, { x: 2, y: 2, w: 4, h: 4 }, src, 2, 2)
  const o = (3 * 8 + 3) * 4
  assert.equal(dest[o], 255)
  assert.equal(dest[o + 1], 0)
})

test('program path re-exports the same composeLiveProgram symbol', () => {
  assert.equal(programCompose, composeLiveProgram)
})
