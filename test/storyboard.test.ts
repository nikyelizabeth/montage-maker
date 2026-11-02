import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keepOrder, moveScene, retimeScenes } from '../src/shared/montage/scenes'
import type { Arrangement, Scene } from '../src/shared/montage/model'
import { clickSelection, dropIndex, sceneIndexAt, sceneSourceId, visibleRange } from '../src/shared/storyboard'


const scene = (id: string, duration: number, src: string | null = null): Scene => ({
  id,
  start: 0,
  duration,
  layout: { kind: 'custom', rects: [] },
  panels: src
    ? [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: duration, itemCount: 1, passLength: duration, clips: [{ id: 'c', sourceId: src, start: 0, duration, hold: 0, filter: 'none' }] }]
    : []
})
const arr = (): Arrangement => {
  const a = { scenes: [scene('a', 2), scene('b', 3), scene('c', 5)], duration: 0 } as unknown as Arrangement
  retimeScenes(a)
  return a
}

test('moveScene reorders and re-times', () => {
  const a = arr()
  assert.equal(moveScene(a, 2, 0), true)
  assert.deepEqual(a.scenes.map((s) => [s.id, s.start]), [['c', 0], ['a', 5], ['b', 7]])
  assert.equal(a.duration, 10)
})

test('moveScene no-ops and bounds', () => {
  const a = arr()
  assert.equal(moveScene(a, 1, 1), false)
  assert.equal(moveScene(a, 5, 0), false)
  assert.equal(moveScene(a, 0, 99), true)
  assert.deepEqual(a.scenes.map((s) => s.id), ['b', 'c', 'a'])
})

test('moveScene refuses an app-locked scene', () => {
  const a = arr()
  a.scenes[0].card = { color: '#000', owner: { by: 'app', entitlement: 'x', lock: ['move'] } }
  assert.equal(moveScene(a, 0, 2), false)
  assert.equal(a.scenes[0].id, 'a')
})

test('visibleRange renders only tiles near the view', () => {
  assert.deepEqual(visibleRange(10000, 100, 50000, 800), [497, 511])
  assert.deepEqual(visibleRange(5, 100, 0, 800), [0, 5])
  assert.deepEqual(visibleRange(0, 100, 0, 800), [0, 0])
})

test('sceneIndexAt, dropIndex, sceneSourceId, clickSelection', () => {
  const a = arr()
  assert.equal(sceneIndexAt(a.scenes, 0), 0)
  assert.equal(sceneIndexAt(a.scenes, 2), 1)
  assert.equal(sceneIndexAt(a.scenes, 4.99), 1)
  assert.equal(sceneIndexAt(a.scenes, 99), 2)
  assert.equal(dropIndex(250, 100, 3), 2)
  assert.equal(dropIndex(-5, 100, 3), 0)
  assert.equal(sceneSourceId(scene('x', 1, 'm7')), 'm7')
  assert.equal(sceneSourceId(scene('y', 1)), null)
  assert.deepEqual(clickSelection(['a'], 'b', false), ['b'])
  assert.deepEqual(clickSelection(['a'], 'b', true), ['a', 'b'])
  assert.deepEqual(clickSelection(['a', 'b'], 'b', true), ['a'])
})

test('a move-locked scene stays pinned while others move around it', () => {
  const a = { scenes: [scene('a', 1), scene('b', 1), scene('c', 1), scene('d', 1)], duration: 0 } as unknown as Arrangement
  a.scenes[1].card = { template: 'intro', owner: { lock: ['move'] } } as never
  retimeScenes(a)
  assert.equal(moveScene(a, 1, 3), false)
  assert.equal(moveScene(a, 0, 2), true)
  assert.deepEqual(a.scenes.map((s) => s.id), ['c', 'b', 'a', 'd'])
  assert.equal(moveScene(a, 3, 0), true)
  assert.deepEqual(a.scenes.map((s) => s.id), ['d', 'b', 'c', 'a'])
  assert.deepEqual(a.scenes.map((s) => s.start), [0, 1, 2, 3])
})

test('keepOrder keeps a hand reorder across regenerating', () => {
  const old = arr()
  moveScene(old, 2, 0) // c a b
  const fresh = arr()
  fresh.scenes.push(scene('d', 1))
  const out = keepOrder(fresh, old)
  assert.deepEqual(out.scenes.map((s) => s.id), ['c', 'a', 'b', 'd'])
  assert.deepEqual(out.scenes.map((s) => s.start), [0, 5, 7, 10])
})
