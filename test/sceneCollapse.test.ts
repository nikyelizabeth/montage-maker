import test from 'node:test'
import assert from 'node:assert/strict'
import { clipCount, collapsedHeader, collapsedSpans, liveIds, pathKey, spanAt } from '../src/shared/sceneCollapse'
import type { Scene } from '../src/shared/montage/model'

const scene = (id: string, start: number, duration: number, clips: number[]): Scene =>
  ({ id, start, duration, layout: {} as never, panels: clips.map((n, i) => ({ id: `${id}p${i}`, index: i, mirrorOf: i === 9 ? 0 : null, clips: Array(n).fill({}) })) }) as unknown as Scene

test('spans are in time order and found by binary search', () => {
  const scenes = [scene('a', 0, 4, [2]), scene('b', 4, 6, [3, 1]), scene('c', 10, 2, [1])]
  const spans = collapsedSpans(scenes, new Set(['a', 'c', 'gone']))
  assert.deepEqual(spans.map((s) => s.id), ['a', 'c'])
  assert.equal(spanAt(spans, 3.9)?.id, 'a')
  assert.equal(spanAt(spans, 4), null)
  assert.equal(spanAt(spans, 11)?.id, 'c')
  assert.equal(spanAt(spans, 12), null)
  assert.equal(spanAt([], 1), null)
  assert.deepEqual([...liveIds(scenes, new Set(['b', 'gone']))], ['b'])
})

test('clip count skips mirrors; header text; path key', () => {
  assert.equal(clipCount(scene('b', 0, 1, [3, 1])), 4)
  assert.equal(collapsedHeader('Scene 2', 12.54, 8), 'Scene 2 · 12.5s · 8 clips')
  assert.equal(collapsedHeader('x', 75, 1), 'x · 1:15 · 1 clip')
  assert.equal(pathKey(null), '')
  assert.notEqual(pathKey('C:\a.mmproj'), pathKey('C:\b.mmproj'))
  assert.ok(!pathKey('C:\a.mmproj').includes('a.mmproj'))
})
