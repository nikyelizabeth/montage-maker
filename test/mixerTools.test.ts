import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_MIXER_TOOLS,
  closeMixerTools,
  dockMixerTools,
  openMixerTools,
  parseMixerTools,
  undockMixerTools
} from '../src/shared/music/mixerTools'
import { clampLowerHeight, LOWER_DEFAULT, LOWER_MAX, LOWER_MIN, setHeight } from '../src/shared/music/lowerPanel'

test('parseMixerTools accepts docked / undocked / closed', () => {
  assert.deepEqual(parseMixerTools(null), DEFAULT_MIXER_TOOLS)
  assert.deepEqual(parseMixerTools({ mode: 'undocked' }), { mode: 'undocked' })
  assert.deepEqual(parseMixerTools({ mode: 'closed' }), { mode: 'closed' })
  assert.deepEqual(parseMixerTools({ mode: 'nope' }), DEFAULT_MIXER_TOOLS)
})

test('undock / dock / close / open remember mode', () => {
  const u = undockMixerTools(DEFAULT_MIXER_TOOLS)
  assert.equal(u.mode, 'undocked')
  assert.equal(dockMixerTools(u).mode, 'docked')
  const c = closeMixerTools(u)
  assert.equal(c.mode, 'closed')
  assert.equal(openMixerTools(c).mode, 'docked')
  assert.equal(openMixerTools(DEFAULT_MIXER_TOOLS).mode, 'docked')
})

test('lower splitter height clamps and resets to default', () => {
  assert.equal(clampLowerHeight(1), LOWER_MIN)
  assert.equal(clampLowerHeight(9999), LOWER_MAX)
  assert.equal(setHeight({ open: true, tab: 'piano', height: 200 }, LOWER_DEFAULT).height, LOWER_DEFAULT)
})
