import test from 'node:test'
import assert from 'node:assert/strict'
import { addSurfaceDevice, emptySurfaceConfig, loadSurfaceConfig, midiLearnConflict, removeSurfaceDevice, saveSurfaceConfig, surfaceStripOffset, validateSurfaceConfig, SURFACE_CONFIG_DROPPED_NOTICE, type SurfaceDevice } from '../src/shared/controlSurface/devices'

const none = { map: { bindings: [] }, inputs: [] as string[] }
const dev = (n: number, over: Partial<SurfaceDevice> = {}): SurfaceDevice => ({ id: `d${n}`, name: `Surface ${n}`, protocol: 'mcu', inputId: `in${n}`, outputId: `out${n}`, extender: n > 1, ...over })

test('adds main + extenders, offsets follow list order', () => {
  let cfg = emptySurfaceConfig()
  for (const n of [1, 2, 3]) { const r = addSurfaceDevice(cfg, dev(n), none); assert.equal(r.status, 'added'); if (r.status === 'added') cfg = r.config }
  assert.equal(surfaceStripOffset(cfg, 'd1'), 0)
  assert.equal(surfaceStripOffset(cfg, 'd3'), 16)
  assert.equal(surfaceStripOffset(cfg, 'nope'), null)
  assert.equal(removeSurfaceDevice(cfg, 'd2').devices.length, 2)
})

test('refuses duplicates, shared ports, second main, cap and invalid data', () => {
  const first = addSurfaceDevice(emptySurfaceConfig(), dev(1), none)
  assert.equal(first.status, 'added')
  const cfg = first.status === 'added' ? first.config : emptySurfaceConfig()
  assert.equal(addSurfaceDevice(cfg, dev(1, { inputId: 'x', outputId: 'y' }), none).status, 'refused')
  assert.equal(addSurfaceDevice(cfg, dev(2, { inputId: 'in1' }), none).status, 'refused')
  assert.equal(addSurfaceDevice(cfg, dev(2, { outputId: 'out1' }), none).status, 'refused')
  assert.equal(addSurfaceDevice(cfg, dev(2, { extender: false }), none).status, 'refused')
  assert.equal(addSurfaceDevice(cfg, dev(2, { protocol: 'x' as never }), none).status, 'refused')
  assert.equal(addSurfaceDevice(cfg, dev(2, { name: 'bad\nname' }), none).status, 'refused')
  let full = cfg
  for (const n of [2, 3, 4]) { const r = addSurfaceDevice(full, dev(n), none); if (r.status === 'added') full = r.config }
  assert.equal(full.devices.length, 4)
  assert.equal(addSurfaceDevice(full, dev(5), none).status, 'refused')
})

test('conflict with MIDI-learn bindings is refused with a message, both directions', () => {
  const learn = { map: { bindings: [{ id: 'b', source: { kind: 'cc' as const, channel: 0, number: 7 }, target: { kind: 'trackVolume' as const, trackId: 't' } }] }, inputs: ['in1'] }
  const r = addSurfaceDevice(emptySurfaceConfig(), dev(1), learn)
  assert.equal(r.status, 'refused')
  if (r.status === 'refused') assert.match(r.reason, /controller mappings/)
  assert.equal(addSurfaceDevice(emptySurfaceConfig(), dev(1, { inputId: 'other' }), learn).status, 'added')
  const ok = addSurfaceDevice(emptySurfaceConfig(), dev(1), none)
  const cfg = ok.status === 'added' ? ok.config : emptySurfaceConfig()
  assert.match(midiLearnConflict(cfg, ['in1']) ?? '', /control surface/)
  assert.equal(midiLearnConflict(cfg, ['elsewhere']), null)
})

test('stored config validates whole; damaged data is cleared with a notice; save refuses invalid', async () => {
  assert.equal(validateSurfaceConfig({ devices: [dev(1), dev(1)] }), null)
  assert.equal(validateSurfaceConfig({ devices: 'x' }), null)
  assert.equal(validateSurfaceConfig({ devices: [dev(1), { ...dev(2), extra: 1 }] })?.devices[1] && 'extra' in (validateSurfaceConfig({ devices: [dev(1), { ...dev(2), extra: 1 }] })!.devices[1]), false)
  let written: unknown = null
  const storage = { read: async () => ({ devices: [dev(1)] }), write: async (v: unknown) => { written = v } }
  assert.equal((await loadSurfaceConfig(storage)).config.devices.length, 1)
  assert.equal((await loadSurfaceConfig({ read: async () => ({ devices: [{ id: 1 }] }), write: storage.write })).notice, SURFACE_CONFIG_DROPPED_NOTICE)
  assert.equal((await loadSurfaceConfig({ read: async () => { throw new Error('x') }, write: storage.write })).notice, SURFACE_CONFIG_DROPPED_NOTICE)
  assert.equal((await loadSurfaceConfig({ read: async () => null, write: storage.write })).notice, undefined)
  assert.deepEqual(await saveSurfaceConfig(storage, { devices: [dev(1)] }), { ok: true })
  assert.deepEqual(written, { devices: [dev(1)] })
  assert.equal((await saveSurfaceConfig(storage, { devices: [{ ...dev(1), name: '' }] })).ok, false)
})
