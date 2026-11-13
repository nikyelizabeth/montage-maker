import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyKeys, planPaste } from '../src/shared/montage/keyClipboard'
import { MAX_KEYS, type Keyframe } from '../src/shared/montage/keyframes'

const k = (t: number, v: number, e: Keyframe['e'] = { k: 'linear' }): Keyframe => ({ t, v, e })

test('copyKeys makes times relative to the earliest key and copies bezier points', () => {
  const clip = copyKeys([
    { prop: 'volume', key: k(2, -6, { k: 'bezier', b: [0.1, 0.2, 0.3, 0.4] }) },
    { prop: 'opacity', key: k(3.5, 1) }
  ])!
  assert.deepEqual(clip.keys.map((x) => [x.prop, x.dt]), [['volume', 0], ['opacity', 1.5]])
  assert.deepEqual(clip.keys[0].e.b, [0.1, 0.2, 0.3, 0.4])
  assert.equal(copyKeys([]), null)
})

test('paste from a video clip onto music keeps volume and skips what music cannot animate', () => {
  const clip = copyKeys([
    { prop: 'volume', key: k(1, -12) },
    { prop: 'volume', key: k(2, 0, { k: 'out' }) },
    { prop: 'x', key: k(1, 0.5) }
  ])!
  const plan = planPaste(clip, 'music', 10, undefined, 4)
  assert.equal(plan.skipped, 1)
  assert.deepEqual(plan.calls.map((c) => [c.op, c.prop, c.t, c.value, c.e.k]), [['keyframe.add', 'volume', 4, -12, 'linear'], ['keyframe.add', 'volume', 5, 0, 'out']])
})

test('paste uses set on an existing key, clamps values and drops keys past the end', () => {
  const clip = copyKeys([{ prop: 'opacity', key: k(0, 5) }, { prop: 'opacity', key: k(3, 0.5) }])!
  const plan = planPaste(clip, 'clip', 4, { opacity: [k(2, 1)] }, 2)
  assert.deepEqual(plan.calls.map((c) => [c.op, c.t, c.value]), [['keyframe.set', 2, 1]])
  assert.equal(plan.skipped, 1)
})

test('paste respects the per-property key limit', () => {
  const have = Array.from({ length: MAX_KEYS }, (_, i) => k(i * 0.01, 0))
  const plan = planPaste(copyKeys([{ prop: 'x', key: k(0, 1) }])!, 'clip', 1000, { x: have }, 500)
  assert.equal(plan.calls.length, 0)
  assert.equal(plan.skipped, 1)
})
