import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LiveAudioInputs, liveAudioGuard } from '../src/shared/live/audioInput'

const block = (v: number, n = 8): Float32Array => new Float32Array(n).fill(v)

test('mic feed updates the meter with gain and mute applied', () => {
  const i = new LiveAudioInputs(4)
  assert.equal(i.feed('a', 'mic', block(0.5), 48000), null)
  assert.equal(i.meter('a').peak, 0.5)
  i.setSettings('a', { gainDb: -6.0206 })
  i.feed('a', 'mic', block(0.5), 48000)
  assert.ok(Math.abs(i.meter('a').peak - 0.25) < 1e-3)
  i.setSettings('a', { muted: true })
  i.feed('a', 'mic', block(0.5), 48000)
  assert.equal(i.meter('a').peak, 0)
})

test('feed never blocks: full tap drops oldest and counts it', () => {
  const i = new LiveAudioInputs(2)
  for (let k = 0; k < 5; k++) assert.equal(i.feed('a', 'mic', block(0.1), 48000), null)
  assert.equal(i.tap('a').length, 2)
  assert.equal(i.meter('a').dropped, 3)
})

test('protected guard refuses system/mixer audio but not the mic, and flushes buffered audio', () => {
  const i = new LiveAudioInputs(4)
  i.feed('s', 'system', block(0.3), 48000)
  assert.equal(i.tap('s').length, 1)
  i.setProtectedContentActive(true)
  assert.equal(i.tap('s').length, 0)
  assert.match(i.feed('s', 'system', block(0.3), 48000) ?? '', /Protected media/)
  assert.match(i.feed('s', 'mixer', block(0.3), 48000) ?? '', /Protected media/)
  assert.equal(i.tap('s').length, 0)
  assert.equal(i.feed('m', 'mic', block(0.3), 48000), null)
  assert.equal(liveAudioGuard('system', false), null)
})
