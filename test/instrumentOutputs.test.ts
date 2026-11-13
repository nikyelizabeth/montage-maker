// DAW-G2 cp2: multi-output instruments in the project model (src/shared/music/instrumentOutputs.ts, model.ts
// setInstrumentOutput, plugins/slotPlan.ts linkedSlotOutputs, main/instrumentLive.ts attachSamplers outputs).
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, commandLabel, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { availableOutputBuses, linkedOutputs, outputBusName, setOutputsCommand, slotOutputs, wireOutputs } from '../src/shared/music/instrumentOutputs'
import { linkedSlotOutputs } from '../src/shared/plugins/slotPlan'
import { attachSamplers } from '../src/main/instrumentLive'

function base(): MusicSection {
  const s = emptyMusicSection()
  return {
    ...s,
    tracks: [
      { id: 'keys', type: 'instrument', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 'vox', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] },
    ],
  }
}
const ids = (): (() => string) => { let n = 0; return () => `out${++n}` }
const apply = (s: MusicSection, c: Parameters<typeof applyMusicCommand>[1]): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}

test('Activate outputs: one undo step creates linked aux channels named from the track and bus', () => {
  const s0 = base()
  const cmd = setOutputsCommand(s0, 'keys', [2, 1], ids())
  assert.ok(cmd)
  assert.equal(commandLabel(cmd), 'Activate outputs')
  const s1 = apply(s0, cmd)
  assert.deepEqual(linkedOutputs(s1, 'keys'), [{ bus: 1, trackId: 'out1', name: 'Keys Output 2' }, { bus: 2, trackId: 'out2', name: 'Keys Output 3' }])
  for (const id of ['out1', 'out2']) assert.equal(s1.tracks.find((t) => t.id === id)?.type, 'aux')
  assert.deepEqual(wireOutputs(s1, 'keys'), [{ id: 'out1', bus: 1 }, { id: 'out2', bus: 2 }])
  assert.equal(slotOutputs(s1, 'keys'), 3)
  assert.equal(linkedSlotOutputs(s1, 'keys'), 3)
  // undo = the previous section, untouched (commands are pure)
  assert.equal(s0.tracks.length, 2)
  assert.equal(linkedOutputs(s0, 'keys').length, 0)
  assert.equal(wireOutputs(s0, 'keys'), undefined)
  assert.equal(slotOutputs(s0, 'keys'), undefined)
  assert.equal(setOutputsCommand(s1, 'keys', [1, 2], ids()), null, 'nothing to change')
})

test('saved with the project: the link survives save/load', () => {
  const s1 = apply(base(), setOutputsCommand(base(), 'keys', [1], ids())!)
  const loaded = readMusic(JSON.parse(JSON.stringify(s1)))
  assert.equal(loaded.status, 'ok')
  if (loaded.status !== 'ok') return
  assert.deepEqual(loaded.section.tracks.find((t) => t.id === 'out1')?.instrumentOutput, { track: 'keys', bus: 1 })
  assert.deepEqual(linkedOutputs(loaded.section, 'keys').map((o) => o.bus), [1])
})

test('Deactivate outputs removes only the linked channels; recorded audio and other tracks stay', () => {
  let s = base()
  s = { ...s, tracks: s.tracks.map((t) => (t.id === 'vox' ? { ...t, clips: [{ id: 'c1', media: { kind: 'project', id: 'm1' }, sourceStart: 0, length: 48000, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] } : t)) } as MusicSection
  s = apply(s, setOutputsCommand(s, 'keys', [1, 2], ids())!)
  const off = setOutputsCommand(s, 'keys', [2], ids())!
  assert.equal(commandLabel(off), 'Deactivate outputs')
  const s2 = apply(s, off)
  assert.deepEqual(linkedOutputs(s2, 'keys').map((o) => o.bus), [2])
  assert.ok(!s2.tracks.some((t) => t.id === 'out1'))
  assert.equal(s2.tracks.find((t) => t.id === 'vox')?.clips?.length, 1, 'audio clips untouched')
  assert.ok(s2.tracks.some((t) => t.id === 'keys'))
  const mixed = setOutputsCommand(s2, 'keys', [1], ids())!
  assert.equal(commandLabel(mixed), 'Change instrument outputs')
  const all = apply(s2, setOutputsCommand(s2, 'keys', [], ids())!)
  assert.equal(linkedOutputs(all, 'keys').length, 0)
  assert.equal(all.tracks.length, 2)
})

test('setInstrumentOutput refusals and validation', () => {
  let s = apply(base(), { op: 'addTrack', id: 'ax', name: 'Aux', type: 'aux' })
  const refuse = (c: Parameters<typeof applyMusicCommand>[1], re: RegExp): void => {
    const r = applyMusicCommand(s, c)
    assert.ok(!r.ok && re.test(r.reason), JSON.stringify(c))
  }
  refuse({ op: 'setInstrumentOutput', id: 'vox', output: { track: 'keys', bus: 1 } }, /only an aux channel/)
  refuse({ op: 'setInstrumentOutput', id: 'ax', output: { track: 'vox', bus: 1 } }, /choose an instrument track/)
  refuse({ op: 'setInstrumentOutput', id: 'ax', output: { track: 'keys', bus: 8 } }, /out of range/)
  refuse({ op: 'setInstrumentOutput', id: 'ax', output: { track: 'keys', bus: 0 } }, /out of range/)
  s = apply(s, { op: 'setInstrumentOutput', id: 'ax', output: { track: 'keys', bus: 3 } })
  s = apply(s, { op: 'addTrack', id: 'ay', name: 'Aux 2', type: 'aux' })
  refuse({ op: 'setInstrumentOutput', id: 'ay', output: { track: 'keys', bus: 3 } }, /already has a channel/)
  const un = apply(s, { op: 'setInstrumentOutput', id: 'ax', output: null })
  assert.equal(un.tracks.find((t) => t.id === 'ax')?.instrumentOutput, undefined)
  // a stored link on a non-aux track or with a bad bus is a corrupt project
  const bad = { ...s, tracks: s.tracks.map((t) => (t.id === 'vox' ? { ...t, instrumentOutput: { track: 'keys', bus: 1 } } : t)) }
  assert.equal(readMusic(JSON.parse(JSON.stringify(bad))).status, 'corrupt')
  // a link to a track that is gone is kept (plays nothing)
  const orphan = { ...s, tracks: s.tracks.filter((t) => t.id !== 'keys') }
  assert.equal(readMusic(JSON.parse(JSON.stringify(orphan))).status, 'ok')
  assert.equal(wireOutputs(orphan as MusicSection, 'keys')?.length, 1)
})

test('available buses from the scan record, bus names', () => {
  assert.equal(availableOutputBuses(undefined), 1)
  assert.equal(availableOutputBuses([{ outputs: [2] }]), 1)
  assert.equal(availableOutputBuses([{ outputs: [2] }, { outputs: [2, 2, 2] }]), 3)
  assert.equal(availableOutputBuses([{ outputs: Array(16).fill(2) }]), 8)
  assert.equal(outputBusName(0), 'Output 1')
  assert.equal(outputBusName(3), 'Output 4')
})

test('main: plugin instrument wire track carries its linked outputs (protocol 21)', async () => {
  const loader = { load: async () => ({ ok: false as const, error: 'x' }), unload: async () => undefined }
  const r = await attachSamplers([{ id: 'keys', track: 1 }, { id: 'pad', track: 2 }], {
    plan: () => null, loader, plugin: (id) => id === 'keys' || id === 'pad', outputs: (id) => (id === 'keys' ? [{ id: 'out1', bus: 1 }] : undefined),
  }, [])
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(r.tracks, [{ id: 'keys', track: 1, plugin: true, outputs: [{ id: 'out1', bus: 1 }] }, { id: 'pad', track: 2, plugin: true }])
})
