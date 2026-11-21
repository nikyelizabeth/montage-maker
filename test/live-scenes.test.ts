import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  clampGainDb,
  clampSyncMs,
  liveSceneRects,
  removeLiveSource,
  validateLiveSceneSet,
  type LiveSceneSet
} from '../src/shared/live/scene'

const cam = (id: string) => ({ id, kind: 'camera' as const, label: id })
const set = (): LiveSceneSet => ({
  sources: [cam('a'), cam('b'), { id: 'd', kind: 'display', label: 'Screen' }],
  scenes: [{ id: 's1', name: 'Main', layout: { id: 'side-by-side' }, sources: ['a', 'b'] }]
})

test('side-by-side gives two non-overlapping even rects', () => {
  const [l, r] = liveSceneRects(set().scenes[0], 1920, 1080)
  assert.equal(l.w, 960)
  assert.equal(r.x, l.x + l.w)
  assert.ok(l.w % 2 === 0 && l.h % 2 === 0)
})

test('pip main fills frame and inset sits inside it', () => {
  const sc = { id: 'p', name: 'P', layout: { id: 'pip' as const, corner: 'br' as const }, sources: ['d', 'a'] }
  const [main, inset] = liveSceneRects(sc, 1920, 1080)
  assert.deepEqual(main, { x: 0, y: 0, w: 1920, h: 1080 })
  assert.ok(inset.x > 960 && inset.y > 540 && inset.x + inset.w <= 1920 && inset.y + inset.h <= 1080)
})

test('single and empty scenes', () => {
  assert.deepEqual(liveSceneRects({ id: 'e', name: 'E', layout: { id: 'grid' }, sources: [] }, 1280, 720), [])
  const one = liveSceneRects({ id: 'o', name: 'O', layout: { id: 'single' }, sources: ['a'] }, 1280, 720)
  assert.equal(one.length, 1)
})

test('validation: limits and dangling ids', () => {
  assert.equal(validateLiveSceneSet(set()), null)
  const three = set()
  three.sources.push(cam('c'))
  assert.match(validateLiveSceneSet(three) ?? '', /cameras/)
  const bad = set()
  bad.scenes[0].sources = ['a', 'zzz']
  assert.match(validateLiveSceneSet(bad) ?? '', /missing source/)
  const dup = set()
  dup.sources.push(cam('a'))
  assert.match(validateLiveSceneSet(dup) ?? '', /unique/)
})

test('removing a source clears it from scenes', () => {
  const r = removeLiveSource(set(), 'b')
  assert.deepEqual(r.scenes[0].sources, ['a'])
  assert.equal(validateLiveSceneSet(r), null)
})

test('audio clamps', () => {
  assert.equal(clampGainDb(99), 12)
  assert.equal(clampGainDb(-999), -60)
  assert.equal(clampSyncMs(900), 500)
  assert.equal(clampSyncMs(NaN), 0)
})
