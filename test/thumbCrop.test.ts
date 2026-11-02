import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canEmbedCover, cropRect, outputSize } from '../src/shared/thumbCrop'

test('cropRect: whole picture, shapes, zoom and position', () => {
  assert.deepEqual(cropRect(1920, 1080, { aspect: null, zoom: 1, x: 0.5, y: 0.5 }), { sx: 0, sy: 0, sw: 1920, sh: 1080 })
  const sq = cropRect(1920, 1080, { aspect: 1, zoom: 1, x: 0.5, y: 0.5 })
  assert.equal(sq.sw, 1080)
  assert.equal(sq.sh, 1080)
  assert.equal(sq.sx, 420)
  const z = cropRect(1000, 1000, { aspect: null, zoom: 2, x: 1, y: 0 })
  assert.deepEqual(z, { sx: 500, sy: 0, sw: 500, sh: 500 })
  const tall = cropRect(1000, 500, { aspect: 9 / 16, zoom: 1, x: 0, y: 0 })
  assert.ok(tall.sh <= 500 && tall.sw <= 1000)
  const wild = cropRect(100, 100, { aspect: 2, zoom: 99, x: 9, y: -3 })
  assert.ok(wild.sx >= 0 && wild.sx + wild.sw <= 100 && wild.sy >= 0 && wild.sy + wild.sh <= 100)
  assert.ok(wild.sw >= 1)
})

test('outputSize never enlarges; canEmbedCover', () => {
  assert.deepEqual(outputSize(200, 100, 640), { w: 200, h: 100 })
  assert.deepEqual(outputSize(1280, 640, 640), { w: 640, h: 320 })
  assert.equal(canEmbedCover('C:\a\B.MP4'), true)
  assert.equal(canEmbedCover('x.gif'), false)
})
