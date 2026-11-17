import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avatarAttempts, firstFitting, squareCrop } from '../src/shared/avatarFit'
import { AVATAR_MAX_BYTES, AVATAR_MAX_SIDE } from '../src/shared/profiles'

test('attempts never exceed the avatar side limit and start at the largest', () => {
  const a = avatarAttempts()
  assert.equal(a[0].side, AVATAR_MAX_SIDE)
  assert.ok(a.every((x) => x.side <= AVATAR_MAX_SIDE && x.quality > 0 && x.quality <= 1))
})

test('squareCrop centres a wide image and clamps zoom and pan', () => {
  assert.deepEqual(squareCrop(400, 200), { sx: 100, sy: 0, size: 200 })
  const z = squareCrop(400, 200, 2, 5, -5)
  assert.equal(z.size, 100)
  assert.equal(z.sx, 300)
  assert.equal(z.sy, 0)
  assert.equal(squareCrop(100, 100, 0.2).size, 100)
  assert.equal(squareCrop(100, 100, NaN, NaN, NaN).size, 100)
})

test('firstFitting returns the first attempt within 24 KB, or null', () => {
  const hit = firstFitting((side, q) => (side <= 96 && q <= 0.7 ? AVATAR_MAX_BYTES : AVATAR_MAX_BYTES + 1))
  assert.deepEqual(hit, { side: 96, quality: 0.7 })
  assert.equal(firstFitting(() => AVATAR_MAX_BYTES + 1), null)
})
