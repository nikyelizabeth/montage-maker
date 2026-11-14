import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  INITIAL_MASTERING_REFERENCE,
  matchStatusText,
  parseLufs,
  referenceMatchGainDb,
  setListenSide,
  setMatchLoudness,
  setMixLufs,
  setReferenceLufs,
  toggleListenSide,
  toggleMatchLoudness
} from '../src/renderer/src/components/music/masteringReference'
import {
  EMPTY_MASTERING_METERS,
  formatLufs,
  formatPeakDb,
  masteringMetersFromEvent,
  peakToDb
} from '../src/renderer/src/components/music/masteringMeters'
import { commandById } from '../src/shared/commands'

test('loudness match gain equals mix minus reference when listening to reference', () => {
  let s = INITIAL_MASTERING_REFERENCE
  s = setMixLufs(s, -14)
  s = setReferenceLufs(s, -10)
  s = setMatchLoudness(s, true)
  s = setListenSide(s, 'reference')
  assert.equal(referenceMatchGainDb(s), -4)
  s = setListenSide(s, 'mix')
  assert.equal(referenceMatchGainDb(s), 0, 'mix listen never applies reference gain')
})

test('match toggle off always reports 0 gain; unknown LUFS yields null while match on', () => {
  let s = setMatchLoudness(INITIAL_MASTERING_REFERENCE, true)
  s = setListenSide(s, 'reference')
  assert.equal(referenceMatchGainDb(s), null)
  s = setMixLufs(s, -16)
  assert.equal(referenceMatchGainDb(s), null)
  s = setReferenceLufs(s, -14)
  assert.equal(referenceMatchGainDb(s), -2)
  s = toggleMatchLoudness(s)
  assert.equal(s.matchLoudness, false)
  assert.equal(referenceMatchGainDb(s), 0)
})

test('listen side toggle and status text stay honest', () => {
  let s = toggleListenSide(INITIAL_MASTERING_REFERENCE)
  assert.equal(s.side, 'reference')
  assert.match(matchStatusText(s), /off/i)
  s = setMatchLoudness(s, true)
  assert.match(matchStatusText(s), /need mix and reference/i)
  s = setMixLufs(s, -14)
  s = setReferenceLufs(s, -14)
  assert.match(matchStatusText(s), /already matches/i)
  s = setReferenceLufs(s, -11)
  assert.match(matchStatusText(s), /3\.0 dB quieter/i)
})

test('parseLufs rejects out-of-range and non-finite values', () => {
  assert.equal(parseLufs(-14), -14)
  assert.equal(parseLufs(NaN), null)
  assert.equal(parseLufs(-250), null)
  assert.equal(parseLufs('nope'), null)
})

test('masteringMetersFromEvent never invents loudness', () => {
  assert.deepEqual(masteringMetersFromEvent(null), EMPTY_MASTERING_METERS)
  const peakOnly = masteringMetersFromEvent({ outputPeak: 0.5 })
  assert.ok(peakOnly.outputPeak === 0.5)
  assert.equal(peakOnly.loudness, null)
  assert.ok(Math.abs(peakOnly.peakDb - peakToDb(0.5)) < 1e-9)
  assert.equal(formatPeakDb(-Infinity), '−∞ dB')
  assert.equal(formatLufs(null), '—')
})

test('mastering commands are registered', () => {
  for (const id of ['music.masteringPanel', 'music.editMasterEffects', 'music.masteringReferenceAB', 'music.masteringLoudnessMatch']) {
    assert.ok(commandById(id), id)
  }
})
