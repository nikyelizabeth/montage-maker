import { test } from 'node:test'
import assert from 'node:assert/strict'
import { confirmStack, recognizeTakeGroups, splitTake, stackGroup, stackRefusal, stackView, swapTake, takeStem, type TakeCandidate } from '../src/shared/montage/takeStacks'
import { alternateCount, type WithAlternates } from '../src/shared/montage/alternates'

const item = (id: string, name: string, dur: number | null = 10, extra: Partial<TakeCandidate> = {}): TakeCandidate => ({ id, name, kind: 'video', naturalDuration: dur, ...extra })

test('takeStem strips take numbers, counters and extensions', () => {
  assert.deepEqual(takeStem('Interview_take03.mp4'), { stem: 'interview', n: 3 })
  assert.deepEqual(takeStem('Beach (2).mov'), { stem: 'beach', n: 2 })
  assert.equal(takeStem('Beach - copy.mov').stem, 'beach')
  assert.equal(takeStem('intro.mp4').stem, 'intro')
})

test('recognition groups same-stem, similar-length takes and skips protected, missing, short names', () => {
  const items = [
    item('a', 'Interview_take2.mp4', 12), item('b', 'Interview_take1.mp4', 11), item('c', 'Interview_take3.mp4', 40),
    item('d', 'Beach.mp4', 5), item('e', 'Beach (2).mp4', 5.5), item('f', 'Beach (3).mp4', 5, { missing: true }),
    item('g', 'x1.mp4'), item('h', 'x2.mp4'), item('p1', 'Secret_take1.mp4'), item('p2', 'Secret_take2.mp4')
  ]
  const groups = recognizeTakeGroups(items, (id) => id.startsWith('p'))
  assert.deepEqual(groups.map((g) => g.ids), [['b', 'a'], ['d', 'e']])
  assert.equal(recognizeTakeGroups(items.filter((i) => i.id !== 'e' && i.id !== 'b'), (id) => id.startsWith('p')).length, 0)
})

test('stack, swap, split and confirm keep every choice until confirm and never touch media', () => {
  const c: WithAlternates = { sourceId: 'a', title: 'A' }
  assert.equal(stackGroup(c, { ids: ['a', 'b', 'c'] }), 2)
  assert.equal(stackGroup(c, { ids: ['b', 'c'] }), 0)
  assert.equal(alternateCount(c), 3)
  assert.equal(stackView(c)?.size, 3)
  const idB = c.alts?.find((x) => x.sourceId === 'b')?.id as string
  assert.ok(swapTake(c, idB))
  assert.equal(c.sourceId, 'b')
  assert.equal(alternateCount(c), 3)
  const idC = c.alts?.find((x) => x.sourceId === 'c')?.id as string
  assert.deepEqual(splitTake(c, idC), { sourceId: 'c' })
  assert.equal(splitTake(c, 'nope'), null)
  assert.deepEqual(confirmStack(c), ['a'])
  assert.equal(c.alts, undefined)
  assert.equal(c.sourceId, 'b')
  assert.equal(stackView(c), null)
})

test('refusals: protected media and stack limit', () => {
  const c: WithAlternates = { sourceId: 'a' }
  assert.match(stackRefusal(c, ['x'], (id) => id === 'x') ?? '', /Protected/)
  assert.match(stackRefusal(c, Array.from({ length: 13 }, (_, i) => `m${i}`), () => false) ?? '', /at most/)
  assert.equal(stackRefusal(c, ['x'], () => false), null)
})
