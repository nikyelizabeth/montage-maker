import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  batchFinalMode,
  batchOutFrames,
  mixTreeCounts,
  pictureCacheStatus,
  pictureStreamPlanWorthy,
  renderPictureStreamOn,
  versionsAllowed
} from '../src/main/renderComplexityHelpers'

test('mixTreeCounts: empty and single partial', () => {
  assert.deepEqual(mixTreeCounts(0), { partials: 0, sums: 0 })
  assert.deepEqual(mixTreeCounts(1), { partials: 1, sums: 0 })
  assert.deepEqual(mixTreeCounts(32), { partials: 1, sums: 0 })
})

test('mixTreeCounts: two levels and odd leftover', () => {
  // 33 events → 2 partials → 1 sum group (33%32===1 → groups-1 = 0? wait: level=2, groups=1, 2%32!==1 → sums+=1)
  assert.deepEqual(mixTreeCounts(33), { partials: 2, sums: 1 })
  // 64 → 2 partials → 1 sum
  assert.deepEqual(mixTreeCounts(64), { partials: 2, sums: 1 })
  // 65 → 3 partials → 1 sum (3%32 !== 1)
  assert.deepEqual(mixTreeCounts(65), { partials: 3, sums: 1 })
  // 33*32 = 1056 → 33 partials → level 33 → groups 2 (33%32===1 → sums += 1), then level 2 → sums += 1
  assert.deepEqual(mixTreeCounts(1056), { partials: 33, sums: 2 })
})

test('batchOutFrames / pictureCacheStatus', () => {
  assert.equal(batchOutFrames(100, undefined), 100)
  assert.equal(batchOutFrames(100, { f0: 10, f1: 40 }), 30)
  assert.equal(pictureCacheStatus(null, true), 'new')
  assert.equal(pictureCacheStatus('a.mp4', true), 'cached')
  assert.equal(pictureCacheStatus('a.mp4', false), 'new')
})

test('batchFinalMode mirrors describeBatch final field', () => {
  assert.equal(batchFinalMode({ pictureCached: true, sceneCount: 3, hasOverlays: true, hasCut: true, hasParts: true }), 'copy')
  assert.equal(batchFinalMode({ pictureCached: false, sceneCount: 1, hasOverlays: false, hasCut: false, hasParts: false }), 'single')
  assert.equal(batchFinalMode({ pictureCached: false, sceneCount: 2, hasOverlays: true, hasCut: false, hasParts: false }), 'reencode')
  assert.equal(batchFinalMode({ pictureCached: false, sceneCount: 2, hasOverlays: false, hasCut: true, hasParts: false }), 'reencode')
  assert.equal(batchFinalMode({ pictureCached: false, sceneCount: 2, hasOverlays: false, hasCut: false, hasParts: true }), 'reencode')
  assert.equal(batchFinalMode({ pictureCached: false, sceneCount: 2, hasOverlays: false, hasCut: false, hasParts: false }), 'copy')
})

test('pictureStreamPlanWorthy / renderPictureStreamOn / versionsAllowed', () => {
  assert.equal(pictureStreamPlanWorthy({ keepsPicture: true, sceneCount: 1, hasOverlays: false, hasCut: false }), true)
  assert.equal(pictureStreamPlanWorthy({ keepsPicture: true, sceneCount: 2, hasOverlays: false, hasCut: false }), false)
  assert.equal(pictureStreamPlanWorthy({ keepsPicture: true, sceneCount: 2, hasOverlays: true, hasCut: false }), true)
  assert.equal(pictureStreamPlanWorthy({ keepsPicture: false, sceneCount: 1, hasOverlays: false, hasCut: false }), false)

  assert.equal(renderPictureStreamOn({ keepsPicture: true, onTiming: false, referenceOut: false, protectedWithoutPrivate: false }), true)
  assert.equal(renderPictureStreamOn({ keepsPicture: true, onTiming: true, referenceOut: false, protectedWithoutPrivate: false }), false)
  assert.equal(renderPictureStreamOn({ keepsPicture: true, onTiming: false, referenceOut: true, protectedWithoutPrivate: false }), false)
  assert.equal(renderPictureStreamOn({ keepsPicture: true, onTiming: false, referenceOut: false, protectedWithoutPrivate: true }), false)

  assert.equal(versionsAllowed(0, true, 2), true)
  assert.equal(versionsAllowed(1, false, 1), true)
  assert.equal(versionsAllowed(1, true, 1), false)
  assert.equal(versionsAllowed(1, false, 2), false)
})
