import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applySpeakerMapPatch, bassManaged, biquadMagnitude, butterworth2, cleanSpeakerMapPatch, defaultSpeakerMaps, delaySamples, delayToMetres, isIdentitySpeakerMap, speakerWire
} from '../src/shared/monitorSpeakers'
import { validateMonitorRequest } from '../src/shared/monitorProtocol'
import { MONITOR_SPEAKERS_PROTOCOL, requiredVersion } from '../src/shared/audioProtocol'
import { applyMonitorPatch, cleanMonitorPatch, defaultMonitorState, monitorRequests } from '../src/main/audio/monitorControl'

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`)

test('default speaker maps are the plain stereo write (originals preserved) on both sets', () => {
  const m = defaultSpeakerMaps()
  assert.ok(isIdentitySpeakerMap(m.main) && isIdentitySpeakerMap(m.alt))
  assert.deepEqual(speakerWire(m.main), { outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80 })
  assert.equal(bassManaged({ ...m.main, bassManagement: true }), false, 'no Sub output: no bass management')
})

test('speaker map patch: clamps, drops bad fields, touches only its set', () => {
  assert.equal(cleanSpeakerMapPatch({ left: { out: 2 } }), null, 'a set is required')
  const p = cleanSpeakerMapPatch({ set: 'alt', left: { out: 2, trimDb: 40, delayMs: -3, bogus: 1 }, sub: { out: 64 }, crossoverHz: 500, bassManagement: 'yes' })
  assert.deepEqual(p, { set: 'alt', left: { out: 2, trimDb: 12, delayMs: 0 }, sub: {}, crossoverHz: 200 })
  const next = applySpeakerMapPatch(defaultSpeakerMaps(), p!)
  assert.ok(isIdentitySpeakerMap(next.main), 'Main unchanged')
  assert.equal(next.alt.left.out, 2)
  assert.equal(next.alt.right.out, 1)
  assert.ok(!isIdentitySpeakerMap(next.alt))
})

test('wire: dB trims become linear gains, delays in ms; delay samples and distance readout', () => {
  const m = applySpeakerMapPatch(defaultSpeakerMaps(), { set: 'main', left: { trimDb: -6, delayMs: 1 }, sub: { out: 2, trimDb: 3 }, bassManagement: true, crossoverHz: 100 }).main
  const w = speakerWire(m)
  near(w.trims[0], Math.pow(10, -6 / 20))
  near(w.trims[2], Math.pow(10, 3 / 20))
  assert.deepEqual(w.outs, [0, 1, 2])
  assert.equal(w.delays[0], 1)
  assert.equal(w.bass, true)
  assert.ok(bassManaged(m))
  assert.equal(delaySamples(1, 48000), 48)
  assert.equal(delaySamples(25, 48000), 960, 'clamped to 20 ms')
  near(delayToMetres(10), 3.43)
  assert.equal(validateMonitorRequest({ type: 'monitorSpeakers', ...w }), null, 'the wire passes the protocol check')
})

test('crossover sections: Butterworth -3 dB at the crossover, LR4 branches -6 dB and summing flat in power', () => {
  for (const [fc, rate] of [[80, 48000], [120, 44100], [40, 192000]] as const) {
    const lp = butterworth2(fc, rate, false), hp = butterworth2(fc, rate, true)
    near(biquadMagnitude(lp, fc, rate), Math.SQRT1_2, 1e-4)
    near(biquadMagnitude(hp, fc, rate), Math.SQRT1_2, 1e-4)
    near(biquadMagnitude(lp, fc, rate) ** 2, 0.5, 1e-4) // LR4 low branch (two sections) is -6 dB at fc
    near(biquadMagnitude(lp, fc / 8, rate), 1, 1e-3)
    assert.ok(biquadMagnitude(hp, fc / 8, rate) < 0.02)
  }
})

test('protocol 37: monitorSpeakers needs all fields in range', () => {
  assert.equal(requiredVersion('monitorSpeakers'), MONITOR_SPEAKERS_PROTOCOL)
  assert.ok(MONITOR_SPEAKERS_PROTOCOL >= 37)
  const ok = { type: 'monitorSpeakers', outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80 }
  assert.equal(validateMonitorRequest(ok), null)
  assert.equal(validateMonitorRequest({ ...ok, outs: [0, 1] })?.error, 'bad output channel')
  assert.equal(validateMonitorRequest({ ...ok, outs: [0, 1, 64] })?.error, 'bad output channel')
  assert.equal(validateMonitorRequest({ ...ok, trims: [5, 1, 1] })?.error, 'trim out of range')
  assert.equal(validateMonitorRequest({ ...ok, delays: [0, 21, 0] })?.error, 'delay out of range')
  assert.equal(validateMonitorRequest({ ...ok, bass: 1 })?.error, 'bad flag')
  assert.equal(validateMonitorRequest({ ...ok, crossoverHz: 30 })?.error, 'crossover out of range')
})

test('monitor control: the selected set goes to the engine; Alt can map other outputs', () => {
  let s = defaultMonitorState()
  const last = (): Record<string, unknown> => monitorRequests(s).find((r) => r.type === 'monitorSpeakers') as Record<string, unknown>
  assert.deepEqual(last()['outs'], [0, 1, -1])
  const p = cleanMonitorPatch({ speakerMap: { set: 'alt', left: { out: 2 }, right: { out: 3 } } })
  assert.ok(p)
  s = applyMonitorPatch(s, p!)
  assert.deepEqual(last()['outs'], [0, 1, -1], 'Main still selected')
  s = applyMonitorPatch(s, { section: { speakers: 'alt' } })
  assert.deepEqual(last()['outs'], [2, 3, -1])
  assert.equal(cleanMonitorPatch({ speakerMap: { set: 'side' } }), null, 'an unknown set refuses the patch')
})
