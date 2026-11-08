import test from 'node:test'
import assert from 'node:assert/strict'
import { addZone, setZoneSlices } from '../src/shared/music/samplerEdit'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'
import { exportPatch } from '../src/shared/music/samplerPatch'
import { attachSamplers } from '../src/main/instrumentLive'
import type { MusicInstrument } from '../src/shared/music/model'

const ok = (r: ReturnType<typeof addZone>): MusicInstrument => { assert.equal(r.ok, true); return (r as { instrument: MusicInstrument }).instrument }

test('slice markers are sanitised against the sample length and kept across save and reopen', () => {
  let i = ok(addZone({ preset: 'builtin.init', keep: 7 } as MusicInstrument, 'src1'))
  i = ok(setZoneSlices(i, 0, [100, 5000, 5000, -3, 99999, Number.NaN, 'x', 0, 10000], 10000))
  assert.deepEqual(samplerFromInstrument(i)!.zones[0]!.slices, [100, 5000])
  // "Save and reopen": a JSON round trip of the project data.
  const reopened = JSON.parse(JSON.stringify(i)) as MusicInstrument
  assert.deepEqual(samplerFromInstrument(reopened)!.zones[0]!.slices, [100, 5000])
  assert.equal((reopened as Record<string, unknown>)['keep'], 7)
})

test('a zone with slice markers still passes the audio wire validation and sends no slices', async () => {
  let i = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  i = ok(setZoneSlices(i, 0, [1000, 2000], 4000))
  const plan = samplerFromInstrument(i)
  assert.ok(plan, 'stored plan with slices must stay valid')
  const loaded: number[] = []
  const r = await attachSamplers([{ id: 't1', track: 1, instrument: 'builtin.init' } as never], {
    plan: () => plan,
    loader: { load: async () => ({ ok: true, handle: 9 }), unload: async () => undefined }
  }, loaded)
  assert.equal(r.ok, true)
  if (r.ok) assert.equal('slices' in (r.tracks[0] as unknown as { sampler: { zones: object[] } }).sampler.zones[0]!, false)
})

test('empty or cleared markers remove the key; bad zone index is refused', () => {
  let i = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  i = ok(setZoneSlices(i, 0, [10, 20], 100))
  i = ok(setZoneSlices(i, 0, [], 100))
  assert.equal('slices' in samplerFromInstrument(i)!.zones[0]!, false)
  assert.equal(setZoneSlices(i, 3, [10], 100).ok, false)
})

test('patch export does not carry slice markers', () => {
  let i = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  i = ok(setZoneSlices(i, 0, [10, 20], 100))
  const r = exportPatch(samplerFromInstrument(i)!, () => 'kick.wav')
  assert.equal(r.ok, true)
  if (r.ok) assert.equal(r.text.includes('slices'), false)
})
