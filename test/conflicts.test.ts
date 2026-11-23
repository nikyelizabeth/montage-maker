import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_CONFLICTS, canonicalConflicts, classifyThreeWay, cleanConflicts, makeConflict } from '../src/shared/conflicts/model'

test('classifyThreeWay: the five cases', () => {
  assert.equal(classifyThreeWay('a', 'a', 'x'), null, 'master unchanged')
  assert.equal(classifyThreeWay('a', 'b', 'b'), null, 'both converged')
  assert.equal(classifyThreeWay('a', null, 'x'), 'removed-in-master')
  assert.equal(classifyThreeWay('a', 'b', null), 'removed-in-overlay')
  assert.equal(classifyThreeWay('a', 'b', 'x'), 'both-changed')
})

test('conflict records: deterministic ids, dedupe, sorted, bounded, malformed dropped, unknown fields kept', () => {
  const c1 = makeConflict('clip:b', 'both-changed', 'h0', 'h1', 'h2')
  const c0 = makeConflict('clip:a', 'removed-in-master', 'h0', null, 'h2')
  assert.equal(c1.id, makeConflict('clip:b', 'both-changed', 'h0', 'h1', 'h2').id)
  assert.deepEqual(canonicalConflicts([c1, c0, c1]).map((c) => c.itemId), ['clip:a', 'clip:b'])
  const many = Array.from({ length: MAX_CONFLICTS + 5 }, (_, i) => makeConflict(`clip:${String(i).padStart(6, '0')}`, 'both-changed', 'h0', 'h1', 'h2'))
  assert.equal(canonicalConflicts(many).length, MAX_CONFLICTS)
  const cleaned = cleanConflicts([{ ...c1, future: 1 }, { id: 5 }, null, { ...c0, kind: 'nonsense' }])
  assert.equal(cleaned.length, 1)
  assert.equal(cleaned[0].future, 1)
  assert.deepEqual(cleanConflicts('x'), [])
})
