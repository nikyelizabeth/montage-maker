import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error plain .mjs script without types
import { countViolations, findExcess } from '../scripts/design-check.mjs'

test('countViolations counts raw colours and font sizes per line', () => {
  const css = ['a { color: #fff; }', 'b { background: rgba(0,0,0,.5); font-size: 13px; }', 'c { color: var(--text); font-size: var(--font-sm); }'].join('\n')
  assert.deepEqual(countViolations(css), { colour: 2, fontSize: 1 })
})

test('countViolations ignores allow-marked lines and token usage', () => {
  assert.deepEqual(countViolations('x { color: #abc; } /* design-check-allow */\ny { color: var(--accent); }'), { colour: 0, fontSize: 0 })
})

test('findExcess flags growth and unlisted files only', () => {
  const allow = { 'a.css': { colour: 2, fontSize: 1 } }
  assert.deepEqual(findExcess({ 'a.css': { colour: 2, fontSize: 1 } }, allow), [])
  assert.deepEqual(findExcess({ 'a.css': { colour: 1, fontSize: 0 } }, allow), [])
  assert.deepEqual(findExcess({ 'a.css': { colour: 3, fontSize: 1 } }, allow), [{ file: 'a.css', rule: 'colour', count: 3, allowed: 2 }])
  assert.equal(findExcess({ 'new.tsx': { colour: 1, fontSize: 0 } }, allow).length, 1)
})
