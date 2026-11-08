import test from 'node:test'
import assert from 'node:assert/strict'
import { agoLabel, normalizeRecentMeta, recentKind, recentMetaLine, touchRecentMeta } from '../src/shared/recentMeta'

test('old entries without meta are Video', () => {
  assert.equal(recentKind(undefined, 'a'), 'video')
  assert.equal(normalizeRecentMeta(undefined, ['a']), undefined)
  assert.equal(recentMetaLine(undefined, 'a', 1000), 'Video')
})

test('normalize keeps only listed files and repairs unknown kinds', () => {
  const m = normalizeRecentMeta({ a: { kind: 'music', at: 5 }, b: { kind: 'bogus', at: 'x' }, gone: { kind: 'music', at: 1 } }, ['a', 'b'])
  assert.deepEqual(m, { a: { kind: 'music', at: 5 }, b: { kind: 'video', at: 0 } })
})

test('touch records kind and time and drops files off the list', () => {
  const m = touchRecentMeta({ old: { kind: 'music', at: 1 }, keep: { kind: 'combined', at: 2 } }, ['keep'], 'new', 'music', 9)
  assert.deepEqual(m, { keep: { kind: 'combined', at: 2 }, new: { kind: 'music', at: 9 } })
})

test('relative time labels', () => {
  const now = Date.UTC(2026, 10, 7, 12)
  assert.equal(agoLabel(now - 30_000, now), 'Just now')
  assert.equal(agoLabel(now - 2 * 3600_000, now), '2 h ago')
  assert.equal(agoLabel(now - 26 * 3600_000, now), 'Yesterday')
  assert.equal(agoLabel(now - 3 * 86400_000, now), '3 days ago')
  assert.equal(agoLabel(0, now), '')
  assert.equal(recentMetaLine({ a: { kind: 'combined', at: now - 26 * 3600_000 } }, 'a', now), 'Music Video · Yesterday')
})
