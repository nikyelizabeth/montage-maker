// DAW-D9 checkpoint 4: the optional per-track synth `voice` on instrumentPrepare / renderOffline.instruments (protocol validator).
import assert from 'node:assert/strict'
import test from 'node:test'
import { validateRequest, validWireVoice } from '../src/shared/audioProtocol'
import { INSTRUMENT_PRESETS } from '../src/shared/music/instrumentPresets'

const voice = { attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.2, filter: true, cutoff: 8000, q: 0.5, lfoHz: 2, lfoDepth: 0.1, gain: 0.2 }
const prepare = (v: unknown) => validateRequest({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'syn', track: 7, voice: v }] })

test('every built-in preset is a valid wire voice', () => {
  for (const p of INSTRUMENT_PRESETS) assert.ok(validWireVoice(p.voice), p.id)
})

test('instrumentPrepare accepts no voice or a full valid voice', () => {
  assert.ok(validateRequest({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'syn', track: 7 }] }).ok)
  assert.ok(prepare(voice).ok)
})

test('instrumentPrepare refuses partial, extra, mistyped and out-of-range voices', () => {
  const { gain: _g, ...partial } = voice
  void _g
  const bad: unknown[] = [null, [], 'x', {}, partial, { ...voice, extra: 1 }, { ...voice, filter: 1 }, { ...voice, attack: -1 }, { ...voice, attack: 11 }, { ...voice, sustain: 1.5 },
    { ...voice, cutoff: 19 }, { ...voice, cutoff: 90000 }, { ...voice, q: 0.05 }, { ...voice, q: 2 }, { ...voice, lfoHz: 21 }, { ...voice, lfoDepth: 2 }, { ...voice, gain: 0.3 }, { ...voice, gain: NaN }]
  for (const v of bad) assert.equal(prepare(v).ok, false, JSON.stringify(v))
})

test('renderOffline.instruments applies the same voice rules', () => {
  const render = (v?: unknown) => validateRequest({
    type: 'renderOffline', id: 1, sampleRate: 48000, startSample: 0, lengthSamples: 480, format: 'wav', bitDepth: 24, dither: 'none', seed: 1,
    instruments: { tracks: [{ id: 'syn', track: 7, ...(v === undefined ? {} : { voice: v }) }], score: [] }
  })
  assert.ok(render().ok)
  assert.ok(render(voice).ok)
  assert.equal(render({ ...voice, gain: 1 }).ok, false)
  assert.equal(render({}).ok, false)
})
