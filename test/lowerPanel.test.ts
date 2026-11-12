import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_LOWER, LOWER_MAX, LOWER_MIN, lowerAutoCollapsed, openFor, parseLower, setHeight, setTab, toggleOpen } from '../src/shared/music/lowerPanel'

test('parseLower falls back to defaults and clamps', () => {
  assert.deepEqual(parseLower(null), DEFAULT_LOWER)
  assert.deepEqual(parseLower({ tab: 'bogus', height: 'x' }), DEFAULT_LOWER)
  assert.equal(parseLower({ height: 5 }).height, LOWER_MIN)
  assert.equal(parseLower({ height: 99999 }).height, LOWER_MAX)
  assert.equal(parseLower({ open: false, tab: 'song' }).open, false)
})

test('F11: audio-only song keeps the MIDI editor collapsed until opened', () => {
  const audio = [{ type: 'audio' }]
  assert.equal(lowerAutoCollapsed(DEFAULT_LOWER, [], false), true)
  assert.equal(lowerAutoCollapsed(DEFAULT_LOWER, audio, false), true)
  assert.equal(lowerAutoCollapsed(DEFAULT_LOWER, audio, true), false)
  assert.equal(lowerAutoCollapsed(DEFAULT_LOWER, [...audio, { type: 'midi' }], false), false)
  assert.equal(lowerAutoCollapsed({ ...DEFAULT_LOWER, tab: 'clip' }, audio, false), false)
})

test('double-click opens the matching tab and expands a collapsed panel', () => {
  const closed = toggleOpen(DEFAULT_LOWER)
  assert.equal(closed.open, false)
  assert.deepEqual([openFor(closed, 'audio').tab, openFor(closed, 'audio').open], ['clip', true])
  assert.equal(openFor(closed, 'midi').tab, 'piano')
})

test('collapse keeps height and tab; choosing a tab expands', () => {
  const s = setHeight(setTab(DEFAULT_LOWER, 'song'), 400)
  const c = toggleOpen(s)
  assert.deepEqual([c.height, c.tab, c.open], [400, 'song', false])
  assert.equal(setTab(c, 'piano').open, true)
})
