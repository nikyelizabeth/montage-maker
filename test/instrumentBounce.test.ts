import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planInstrumentBounce } from '../src/shared/music/instrumentBounce'
import { derivedCommands } from '../src/shared/music/derivedAudio'

const SR = 48000
// 120 bpm: one quarter = 24000 samples, 480 ticks.
const sec = (track: Record<string, unknown> = {}) => ({
  sampleRate: SR,
  tempoMap: [{ tick: 0, bpm: 120 }],
  timeSigMap: [{ bar: 1, num: 4, den: 4 }],
  markers: [],
  master: { gainDb: 0 },
  tracks: [
    { id: 'i1', type: 'instrument', name: 'Keys', gainDb: -3, pan: 0.2, mute: false, solo: false, instrument: { preset: 'pad' }, ...track },
    { id: 'i2', type: 'instrument', name: 'Other', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'a1', type: 'audio', name: 'Au', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
  ],
  midi: { formatVersion: 1, clips: [
    { id: 'c1', trackId: 'i1', startTick: 0, lengthTicks: 1920, events: [], notes: [
      { id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 },
      { id: 'n2', tick: 480, duration: 480, channel: 0, pitch: 62, velocity: 90 }
    ] },
    { id: 'c2', trackId: 'i2', startTick: 0, lengthTicks: 480, events: [], notes: [{ id: 'n3', tick: 0, duration: 480, channel: 0, pitch: 40, velocity: 80 }] }
  ] }
}) as never

test('plans a bounce of one instrument track only', () => {
  const r = planInstrumentBounce(sec(), 'i1')
  assert.ok(r.ok)
  if (!r.ok) return
  const p = r.plan
  assert.equal(p.op, 'bounce')
  assert.equal(p.startSample, 0)
  assert.ok(p.lengthSamples > 48000, 'covers the notes (48000) plus a tail')
  assert.deepEqual(p.renderSection.tracks.map((t) => t.id), ['i1'])
  assert.deepEqual(p.instruments!.tracks.map((t) => t.id), ['i1'])
  assert.equal(p.instruments!.score.length, 4)
  assert.equal(p.muteTrackId, undefined)
})

test('freeze mutes the track in the same batch; bounce does not', () => {
  const s = sec()
  const fr = planInstrumentBounce(s, 'i1', { freeze: true })
  assert.ok(fr.ok)
  if (!fr.ok) return
  const made = { source: { id: 's1', ref: 'x', name: 'n', duration: 1, channels: 2, sampleRate: SR, contentHash: 'h' }, clipId: 'k1', newTrackId: 't1' }
  const cmd = derivedCommands(s, fr.plan, made)
  assert.equal('op' in cmd && cmd.op, 'batch')
  if (!('commands' in cmd)) return
  assert.deepEqual(cmd.commands.map((c) => c.op), ['addTrack', 'addClip', 'setTrack'])
  assert.deepEqual(cmd.commands[2], { op: 'setTrack', id: 'i1', mute: true })
  const bo = planInstrumentBounce(s, 'i1')
  assert.ok(bo.ok)
  if (!bo.ok) return
  const c2 = derivedCommands(s, bo.plan, made)
  if ('commands' in c2) assert.deepEqual(c2.commands.map((c) => c.op), ['addTrack', 'addClip'])
})

test('refuses audio tracks, muted tracks, tracks without notes', () => {
  assert.equal(planInstrumentBounce(sec(), 'a1').ok, false)
  assert.equal(planInstrumentBounce(sec(), 'nope').ok, false)
  assert.equal(planInstrumentBounce(sec({ mute: true }), 'i1').ok, false)
  const s = sec() as unknown as { midi: { clips: { notes: unknown[] }[] } }
  s.midi.clips[0].notes = []
  assert.equal(planInstrumentBounce(s as never, 'i1').ok, false)
})
