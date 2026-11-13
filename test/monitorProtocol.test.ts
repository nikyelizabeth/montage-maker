// MX-2b: the monitor wire requests (protocol 22): version gate, field table and range checks (the native service repeats them).
import assert from 'node:assert/strict'
import test from 'node:test'
import { PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { MONITOR_PROTOCOL, talkbackCueMask } from '../src/shared/monitorProtocol'

const ok = (m: Record<string, unknown>) => validateRequest({ id: 1, ...m }).ok
const err = (m: Record<string, unknown>) => {
  const r = validateRequest({ id: 1, ...m })
  return r.ok ? '' : r.error
}

test('monitor requests need protocol 22 and are listed', () => {
  assert.equal(MONITOR_PROTOCOL, 22)
  assert.ok(PROTOCOL_VERSION >= MONITOR_PROTOCOL)
  for (const type of ['monitorSource', 'monitorCue', 'monitorSend', 'monitorTalkback', 'monitorStatus']) assert.equal(requiredVersion(type), 22, type)
})

test('monitorSource: ranges, mono/stereo inputs, modes', () => {
  assert.ok(ok({ type: 'monitorSource', source: 0, inL: 0, inR: -1, mode: 'auto', armed: true, gain: 1, pan: -0.5, mainLevel: 1, extraFrames: 64 }))
  assert.ok(ok({ type: 'monitorSource', source: 31, mode: 'off' }))
  assert.equal(err({ type: 'monitorSource', source: 32 }), 'bad monitor source')
  assert.equal(err({ type: 'monitorSource', source: 0, inR: 1 }), 'bad input channel') // inR needs inL
  assert.equal(err({ type: 'monitorSource', source: 0, inL: 64 }), 'bad input channel')
  assert.equal(err({ type: 'monitorSource', source: 0, mode: 'software' }), 'bad monitor mode')
  assert.equal(err({ type: 'monitorSource', source: 0, pan: 2 }), 'pan out of range')
  assert.equal(err({ type: 'monitorSource', source: 0, gain: -1 }), 'gain out of range')
  assert.equal(err({ type: 'monitorSource', source: 0, bogus: 1 }), 'unexpected field')
})

test('monitorSection (MX-2g): gain and mono, protocol 22', () => {
  assert.equal(requiredVersion('monitorSection'), 22)
  assert.ok(ok({ type: 'monitorSection', gain: 0.1, mono: true }))
  assert.ok(ok({ type: 'monitorSection' }))
  assert.equal(err({ type: 'monitorSection', gain: -1 }), 'level out of range')
  assert.equal(err({ type: 'monitorSection', mono: 1 }), 'bad flag')
  assert.ok(ok({ type: 'monitorSection', autoMute: false })) // feedback guard (MX-2i cp2)
  assert.ok(ok({ type: 'monitorSection', clearFeedback: true }))
  assert.equal(err({ type: 'monitorSection', autoMute: 'yes' }), 'bad flag')
  assert.equal(err({ type: 'monitorSection', bogus: 1 }), 'unexpected field')
})

test('monitorCue: a cue needs both output channels or none', () => {
  assert.ok(ok({ type: 'monitorCue', cue: 3, outL: 2, outR: 3, level: 0.5, limiter: true, ceilingDb: -6 }))
  assert.ok(ok({ type: 'monitorCue', cue: 0, outL: -1, outR: -1 }))
  assert.equal(err({ type: 'monitorCue', cue: 4 }), 'bad cue')
  assert.equal(err({ type: 'monitorCue', cue: 0, outL: 2 }), 'bad output channel')
  assert.equal(err({ type: 'monitorCue', cue: 0, outL: 2, outR: -1 }), 'a cue needs both output channels or none')
  assert.equal(err({ type: 'monitorCue', cue: 0, ceilingDb: 3 }), 'ceiling out of range')
})

test('monitorSend and monitorTalkback', () => {
  assert.ok(ok({ type: 'monitorSend', cue: 1, source: 2, level: 0.7, post: false, mute: false, followPan: false, pan: 1 }))
  assert.equal(err({ type: 'monitorSend', cue: 1, source: 2 }), 'level out of range') // a send is set whole: level required
  assert.ok(ok({ type: 'monitorTalkback', action: 'config', input: 4, latch: true, cues: [0, 2], dimDb: -20 }))
  assert.ok(ok({ type: 'monitorTalkback', action: 'press' }))
  assert.equal(err({ type: 'monitorTalkback', action: 'press', input: 1 }), 'settings only with config')
  assert.equal(err({ type: 'monitorTalkback', action: 'hold' }), 'bad talkback action')
  assert.equal(err({ type: 'monitorTalkback', action: 'config', cues: [4] }), 'bad cue list')
  assert.equal(talkbackCueMask([0, 2]), 5)
  assert.ok(ok({ type: 'monitorStatus' }))
})
