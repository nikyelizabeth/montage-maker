import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blendGroups, chainCount, mergeChains, mergeKey, shownAt, type Timed } from '../src/main/overlayMerge'
import type { PlacedLayer } from '../src/shared/montage/layers'

const chain = (merge: string | undefined, f0: number, f1: number, x = 0, y = 0, w = 100, h = 100): Timed & { id: string } => ({
  id: `${merge ?? 'own'}:${f0}`,
  merge,
  x,
  y,
  w,
  h,
  f0,
  f1
})

test('chains with one key become one chain showing in each of their ranges', () => {
  const out = mergeChains([chain('a', 0, 10), chain('b', 10, 20), chain('a', 20, 30), chain('a', 30, 40)])
  assert.equal(out.length, 2)
  assert.deepEqual(out[0].spans, [[0, 10], [20, 30], [30, 40]])
  assert.equal(out[0].f0, 0)
  assert.equal(out[0].f1, 40)
  assert.equal(shownAt(out[0].spans!, 10), 'between(t\\,-0.05\\,0.95)+between(t\\,1.95\\,3.95)')
})

test('a chain never moves below one it overlaps, so the stacking stays the same', () => {
  // The middle one covers the same place at the time the last one shows: the last stays on top.
  const out = mergeChains([chain('a', 0, 10), chain(undefined, 0, 40), chain('a', 20, 30)])
  assert.equal(out.length, 3)
  // Elsewhere on the frame it doesn't matter.
  const apart = mergeChains([chain('a', 0, 10), chain(undefined, 0, 40, 200, 0), chain('a', 20, 30)])
  assert.equal(apart.length, 2)
  // The same look shown twice at once (two looks added) still draws twice.
  assert.equal(mergeChains([chain('a', 0, 10), chain('a', 5, 15)]).length, 2)
})

test('layers blending one way that never touch are blended together, keeping the stacking', () => {
  const b = (blend: 'normal' | 'screen' | 'multiply', f0: number, f1: number, x = 0) => ({ ...chain(undefined, f0, f1, x), blend })
  const one = b('screen', 0, 10, 0)
  const two = b('screen', 0, 10, 200)
  const normal = b('normal', 0, 10, 400)
  const three = b('screen', 0, 10, 600)
  assert.deepEqual(blendGroups([one, normal, two, three]), [[one, two, three], [normal]])
  // Different blends, or touching each other, stay apart.
  assert.equal(blendGroups([one, b('multiply', 0, 10, 200)]).length, 2)
  assert.equal(blendGroups([one, b('screen', 5, 15, 50)]).length, 2)
  // Never moved below something it overlaps.
  const over = b('normal', 0, 10, 150)
  assert.deepEqual(blendGroups([one, over, two]), [[one], [over], [two]])
})

test('only preset layers without fades or masks can share a chain', () => {
  const rect = { x: 0, y: 0, w: 160, h: 90 }
  const place = (layer: object, more: Partial<PlacedLayer> = {}): PlacedLayer =>
    ({ layer: { id: 'l', name: 'L', start: 0, duration: 1, x: 0, y: 0, w: 1, h: 1, ...layer }, index: -1, f0: 0, f1: 30, box: rect, clip: rect, ...more }) as PlacedLayer
  const preset = { kind: 'hearts' }
  assert.ok(mergeKey(place({ preset }), 30))
  assert.equal(mergeKey(place({ preset }), 30), mergeKey(place({ preset }, { f0: 60, f1: 90 }), 30))
  assert.notEqual(mergeKey(place({ preset }), 30), mergeKey(place({ preset, blend: 'screen' }), 30))
  assert.equal(mergeKey(place({ preset, fadeIn: 0.5 }), 30), null)
  assert.equal(mergeKey(place({ preset }, { masks: [{ rect, f0: 0, f1: 10 }] }), 30), null)
  assert.equal(mergeKey(place({ shape: { kind: 'rect' } }), 30), null)
  assert.equal(chainCount([place({ preset }), place({ preset }, { f0: 60, f1: 90 }), place({ shape: { kind: 'rect' } })], 30), 2)
})
