import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUSTOM_THUMB_PREFIX, customThumbName, fitInside, thumbnailRefusal } from '../src/shared/customThumb'

test('an unprotected item may take an unprotected picture', () => {
  assert.equal(thumbnailRefusal({ targetProtected: false, targetLocked: false, sourceProtected: false }), null)
})

test('a locked protected item is refused', () => {
  assert.match(thumbnailRefusal({ targetProtected: true, targetLocked: true, sourceProtected: false })!, /locked/)
})

test('protected pictures never go to an unprotected item', () => {
  assert.match(thumbnailRefusal({ targetProtected: false, targetLocked: false, sourceProtected: true })!, /protected/)
})

test('a protected item may take protected or plain pictures while unlocked', () => {
  assert.equal(thumbnailRefusal({ targetProtected: true, targetLocked: false, sourceProtected: true }), null)
  assert.equal(thumbnailRefusal({ targetProtected: true, targetLocked: false, sourceProtected: false }), null)
})

test('custom names carry the prefix the cleaner skips', () => {
  assert.ok(customThumbName('abc').startsWith(CUSTOM_THUMB_PREFIX))
})

test('fitInside scales down but never up', () => {
  assert.deepEqual(fitInside(1920, 1080), { w: 640, h: 360 })
  assert.deepEqual(fitInside(100, 50), { w: 100, h: 50 })
  assert.deepEqual(fitInside(0, 0), { w: 1, h: 1 })
})
