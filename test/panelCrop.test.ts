import { test } from 'node:test'
import assert from 'node:assert/strict'
import { panelCrop } from '../src/shared/montage/panelCrop'

test('panelCrop: full size is the panel rect', () => {
  assert.deepEqual(panelCrop({ x: 960, y: 0, w: 960, h: 1080 }, 1920, 1080, 1920, 1080), { x: 960, y: 0, w: 960, h: 1080 })
})
test('panelCrop: scales to a smaller canvas', () => {
  assert.deepEqual(panelCrop({ x: 960, y: 540, w: 960, h: 540 }, 1920, 1080, 960, 540), { x: 480, y: 270, w: 480, h: 270 })
})
test('panelCrop: clamps and never empty', () => {
  const c = panelCrop({ x: 1900, y: 1070, w: 500, h: 500 }, 1920, 1080, 1920, 1080)
  assert.deepEqual(c, { x: 1900, y: 1070, w: 20, h: 10 })
  const z = panelCrop({ x: 5000, y: 5000, w: 0, h: 0 }, 1920, 1080, 1920, 1080)
  assert.ok(z.w >= 1 && z.h >= 1 && z.x < 1920 && z.y < 1080)
})
