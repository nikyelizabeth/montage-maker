import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooserMove, chooserTiles } from '../src/shared/loginChooser'
import type { VisibleEntry } from '../src/shared/profiles'

const DAY = 86_400_000
const now = 100 * DAY
const e = (id: string, over: Partial<VisibleEntry> = {}): VisibleEntry => ({
  id,
  displayName: `Name ${id}`,
  location: `C:\\secret\\${id}`,
  isAdmin: false,
  visibility: 'always',
  lastUsed: now - DAY,
  usernameHash: 'h',
  ...over
})

test('tiles carry only id, displayName, avatar and protected (no location, no admin flag)', () => {
  const t = chooserTiles([e('a', { avatar: 'AAAA', isAdmin: true }), e('b')], 'a', true, now)
  assert.deepEqual(Object.keys(t[0]).sort(), ['avatar', 'displayName', 'id', 'protected'])
  assert.deepEqual(Object.keys(t[1]).sort(), ['displayName', 'id', 'protected'])
  assert.ok(!JSON.stringify(t).includes('secret'))
})

test('own tile first, then most recently used; own protected flag, others unknown', () => {
  const t = chooserTiles([e('x', { lastUsed: now - 5 * DAY }), e('me', { lastUsed: now - 9 * DAY }), e('y', { lastUsed: now - 2 * DAY })], 'me', false, now)
  assert.deepEqual(t.map((x) => x.id), ['me', 'y', 'x'])
  assert.equal(t[0].protected, false)
  assert.equal(t[1].protected, null)
})

test('unlisted and expired profiles are not shown, the own profile always is', () => {
  const t = chooserTiles([e('u', { visibility: 'unlisted' }), e('old', { visibility: 'for-a-while', visibleDays: 7, lastUsed: now - 30 * DAY }), e('me', { visibility: 'unlisted' }), e('ok')], 'me', true, now)
  assert.deepEqual(t.map((x) => x.id), ['me', 'ok'])
})

test('hidden entries are not part of the input type and never listed (visible-only list in, nothing hidden out)', () => {
  const t = chooserTiles([e('a'), e('b')], 'a', true, now)
  assert.equal(t.length, 2)
  assert.ok(t.every((x) => !('hidden' in x)))
})

test('arrow keys move and wrap, Home/End jump, other keys are ignored', () => {
  assert.equal(chooserMove('ArrowRight', 0, 3), 1)
  assert.equal(chooserMove('ArrowRight', 2, 3), 0)
  assert.equal(chooserMove('ArrowLeft', 0, 3), 2)
  assert.equal(chooserMove('Home', 2, 3), 0)
  assert.equal(chooserMove('End', 0, 3), 2)
  assert.equal(chooserMove('Enter', 0, 3), null)
  assert.equal(chooserMove('ArrowRight', 0, 0), null)
})
