import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planInstrumentBounce } from '../src/shared/music/instrumentBounce'
import { derivedCommands, unfreezeCommands } from '../src/shared/music/derivedAudio'
import { applyMusicCommand, emptyMusicSection, type MusicCommand } from '../src/shared/music/model'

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
  assert.deepEqual(cmd.commands.map((c) => c.op), ['addTrack', 'addClip', 'setTrack', 'setFrozen'])
  assert.deepEqual(cmd.commands[2], { op: 'setTrack', id: 'i1', mute: true })
  assert.deepEqual(cmd.commands[3], { op: 'setFrozen', id: 'i1', frozen: { audioTrackId: 't1', clipId: 'k1' } })
  const bo = planInstrumentBounce(s, 'i1')
  assert.ok(bo.ok)
  if (!bo.ok) return
  const c2 = derivedCommands(s, bo.plan, made)
  if ('commands' in c2) assert.deepEqual(c2.commands.map((c) => c.op), ['addTrack', 'addClip'])
})

const applyAll = (s: unknown, cmd: MusicCommand): Record<string, unknown> => {
  const list = cmd.op === 'batch' ? cmd.commands : [cmd]
  let cur = s
  for (const c of list) {
    const r = applyMusicCommand(cur, c)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    cur = r.section
  }
  return cur as Record<string, unknown>
}

test('freeze marks the track frozen; unfreeze restores the section exactly', () => {
  const s = { ...(sec() as object), version: emptyMusicSection().version } as never
  const fr = planInstrumentBounce(s, 'i1', { freeze: true })
  assert.ok(fr.ok)
  if (!fr.ok) return
  const made = { source: { id: 's1', ref: 'x', name: 'n', duration: 1, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }, clipId: 'k1', newTrackId: 't1' }
  const cmd = derivedCommands(s, fr.plan, made)
  assert.ok('op' in cmd)
  if (!('op' in cmd)) return
  const frozen = applyAll(s, cmd) as { tracks: { id: string; mute: boolean; frozen?: unknown }[] }
  const t = frozen.tracks.find((x) => x.id === 'i1')!
  assert.equal(t.mute, true)
  assert.deepEqual(t.frozen, { audioTrackId: 't1', clipId: 'k1' })
  assert.equal(frozen.tracks.some((x) => x.id === 't1'), true)
  // A frozen track cannot be frozen or bounced again.
  assert.equal(planInstrumentBounce(frozen as never, 'i1').ok, false)
  const un = unfreezeCommands(frozen as never, 'i1')
  assert.ok('op' in un)
  if (!('op' in un)) return
  const back = applyAll(frozen, un) as { tracks: unknown[] }
  const orig = s as unknown as { tracks: unknown[] }
  assert.deepEqual(back.tracks, orig.tracks)
  assert.deepEqual((back as { midi?: unknown }).midi, (orig as { midi?: unknown }).midi)
  assert.ok('reason' in unfreezeCommands(back as never, 'i1'))
})

test('setFrozen refuses audio tracks', () => {
  const r = applyMusicCommand(sec(), { op: 'setFrozen', id: 'a1', frozen: { audioTrackId: 'x', clipId: 'y' } })
  assert.equal(r.ok, false)
})

test('refuses audio tracks, muted tracks, tracks without notes', () => {
  assert.equal(planInstrumentBounce(sec(), 'a1').ok, false)
  assert.equal(planInstrumentBounce(sec(), 'nope').ok, false)
  assert.equal(planInstrumentBounce(sec({ mute: true }), 'i1').ok, false)
  const s = sec() as unknown as { midi: { clips: { notes: unknown[] }[] } }
  s.midi.clips[0].notes = []
  assert.equal(planInstrumentBounce(s as never, 'i1').ok, false)
})
