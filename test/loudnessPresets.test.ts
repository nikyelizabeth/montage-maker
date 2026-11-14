// R12b-targets-ui-b: loudness presets match the sources table and the predicted-gain readout (pure, no UI).
import assert from 'node:assert/strict'
import test from 'node:test'
import { LOUDNESS_PRESETS, loudnessPreset, predictLoudness } from '../src/shared/loudnessPresets'

test('presets match docs/benchmarks/loudness-targets-sources.md', () => {
  const want: Record<string, [number, number]> = {
    spotify: [-14, -1],
    youtube: [-14, -1],
    'apple-music': [-16, -1],
    podcast: [-16, -1],
    'ebu-r128': [-23, -1],
    'atsc-a85': [-24, -2]
  }
  assert.equal(LOUDNESS_PRESETS.length, Object.keys(want).length)
  for (const [id, [lufs, tp]] of Object.entries(want)) {
    const p = loudnessPreset(id)
    assert.ok(p, id)
    assert.equal(p.lufs, lufs, `${id} lufs`)
    assert.equal(p.truePeakMax, tp, `${id} true peak`)
  }
  assert.equal(new Set(LOUDNESS_PRESETS.map((p) => p.id)).size, LOUDNESS_PRESETS.length)
  assert.equal(loudnessPreset('nope'), undefined)
})

test('labels and notes name no third-party products', () => {
  const banned = /spotify|youtube|apple|podcasts? app/i
  for (const p of LOUDNESS_PRESETS) {
    assert.doesNotMatch(p.label, banned)
    assert.doesNotMatch(p.note, banned)
  }
})

test('predictLoudness: unmeasured or silent gives null', () => {
  assert.equal(predictLoudness(undefined, loudnessPreset('spotify')!), null)
  assert.equal(predictLoudness(null, loudnessPreset('spotify')!), null)
})

test('predictLoudness: turn down, raise, no change, and boost cap', () => {
  const spotify = loudnessPreset('spotify')!
  const atsc = loudnessPreset('atsc-a85')!
  const loud = predictLoudness(-8, spotify)!
  assert.equal(loud.gainDb, -6)
  assert.equal(loud.text, 'About 6 dB quieter to reach -14 LUFS.')
  const soft = predictLoudness(-20, spotify)!
  assert.equal(soft.gainDb, 6)
  assert.equal(soft.capped, false)
  assert.equal(soft.text, 'About 6 dB louder to reach -14 LUFS.')
  const same = predictLoudness(-14.2, spotify)!
  assert.equal(same.gainDb, 0)
  assert.equal(same.text, 'Already about -14 LUFS; no change.')
  const quiet = predictLoudness(-40, atsc)!
  assert.equal(quiet.gainDb, 16)
  assert.equal(quiet.capped, false)
  const silentish = predictLoudness(-60, spotify)!
  assert.equal(silentish.gainDb, 20)
  assert.equal(silentish.capped, true)
  assert.match(silentish.text, /out of reach/)
})
