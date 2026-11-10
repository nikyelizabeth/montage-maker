import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NO_FLOAT, floatOnEnqueue, floatOnView, floatShown, playerStatusLine } from '../src/shared/playerFloat'

const PAGES = ['home', 'library', 'browser', 'split', 'convert', 'jobs', 'montage']

test('a queue action on a page floats on that page only', () => {
  for (const origin of PAGES) {
    const f = floatOnEnqueue(origin)
    assert.equal(floatShown(f, origin, true), true, `${origin}: shown`)
    for (const other of PAGES) if (other !== origin) assert.equal(floatShown(f, other, true), false, `${origin} -> ${other}: never follows`)
    assert.equal(floatShown(f, 'player', true), false, 'never on the Player page')
    assert.equal(floatShown(f, origin, false), false, 'nothing queued: nothing floats')
  }
})

test('the Player page adopts a floating queue; it does not float again on its origin', () => {
  let f = floatOnEnqueue('library')
  f = floatOnView(f, 'jobs')
  assert.equal(floatShown(f, 'jobs', true), false)
  assert.equal(floatShown(f, 'library', true), true, 'back on its page, still there')
  f = floatOnView(f, 'player')
  assert.deepEqual(f, NO_FLOAT)
  assert.equal(floatShown(floatOnView(f, 'library'), 'library', true), false)
})

test('the Player page status line names the Player and the item, never a studio or project (UIREVIEW D4)', () => {
  assert.equal(playerStatusLine(null, 0), 'Player · nothing playing')
  assert.equal(playerStatusLine('clip1', 1), 'Player · clip1')
  assert.equal(playerStatusLine('clip1', 3), 'Player · clip1 · 3 in queue')
  assert.doesNotMatch(playerStatusLine('clip1', 3), /Studio/)
})

test('a queue action on the Player page itself does not float; Play (no float) never floats', () => {
  assert.deepEqual(floatOnEnqueue('player'), NO_FLOAT)
  for (const v of [...PAGES, 'player']) assert.equal(floatShown(NO_FLOAT, v, true), false)
})
