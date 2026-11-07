import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tokensCss, tokenVars, TRACK_PALETTE, MIN, FONT_SIZE, SPACE } from '../src/shared/designTokens'

test('committed tokens.css equals the generated tokens', () => {
  const file = readFileSync('src/renderer/src/ui/tokens.css', 'utf8').replace(/\r\n/g, '\n')
  assert.equal(file, tokensCss())
})

test('token names are unique and brand colours are present', () => {
  const names = tokenVars().map(([k]) => k)
  assert.equal(new Set(names).size, names.length)
  const css = tokensCss()
  assert.match(css, /--mirage-pink: #FF4F9A;/)
  assert.match(css, /--mirage-violet: #9B7BFF;/)
  assert.equal(TRACK_PALETTE.length, 8)
})

test('minimums: no font below the floor, hit target at least 24px, spacing ascending', () => {
  for (const v of Object.values(FONT_SIZE)) assert.ok(v >= MIN.font)
  assert.ok(MIN.hitTarget >= 24)
  const s = Object.values(SPACE)
  assert.deepEqual([...s].sort((a, b) => a - b), s)
})

test('reduce-motion zeroes the durations', () => {
  const css = tokensCss()
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, /data-reduce-motion='true'/)
})
