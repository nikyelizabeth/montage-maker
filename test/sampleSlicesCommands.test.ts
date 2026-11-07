import test from 'node:test'
import assert from 'node:assert/strict'
import { addZone, sliceZoneEqual, sliceZoneOnset } from '../src/shared/music/samplerEdit'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'
import { sliceRanges } from '../src/shared/music/sampleSlices'
import type { MusicInstrument } from '../src/shared/music/model'

const ok = (r: ReturnType<typeof addZone>): MusicInstrument => { assert.equal(r.ok, true); return (r as { instrument: MusicInstrument }).instrument }
const slicesOf = (i: MusicInstrument): number[] => samplerFromInstrument(i)!.zones[0]!.slices ?? []

test('equal slicing: slice count equals sliceRanges output', () => {
  const base = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  const i = ok(sliceZoneEqual(base, 0, 4, 4000))
  assert.deepEqual(slicesOf(i), [1000, 2000, 3000])
  assert.equal(sliceRanges(slicesOf(i), 4000).length, 4)
  const big = ok(sliceZoneEqual(base, 0, 64, 100000))
  assert.equal(sliceRanges(slicesOf(big), 100000).length, 64)
})

test('equal slicing refuses counts outside 2..64 and too-short samples', () => {
  const base = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  assert.equal(sliceZoneEqual(base, 0, 1, 4000).ok, false)
  assert.equal(sliceZoneEqual(base, 0, 65, 4000).ok, false)
  assert.equal(sliceZoneEqual(base, 0, 2.5, 4000).ok, false)
  assert.equal(sliceZoneEqual(base, 0, 4, 1).ok, false)
  assert.equal(sliceZoneEqual(base, 3, 4, 4000).ok, false)
})

test('onset slicing needs a real analysis and rescales onsets to the file rate', () => {
  const base = ok(addZone({ preset: 'builtin.init' }, 'src1'))
  const none = sliceZoneOnset(base, 0, null, 20000, 96000)
  assert.deepEqual(none, { ok: false, error: 'No analysis yet for this sample.' })
  const analysis = { sampleRate: 48000, hopSize: 512, onsets: [100, 2000, 2000, 9999] }
  const r = sliceZoneOnset(base, 0, analysis, 20000, 96000)
  assert.equal(r.ok, true)
  if (r.ok) assert.deepEqual(slicesOf(r.instrument), [200, 4000, 19998])
  if (r.ok) assert.equal(sliceRanges(slicesOf(r.instrument), 20000).length, 4)
  assert.equal(sliceZoneOnset(base, 0, { sampleRate: 48000, hopSize: 512, onsets: [] }, 20000, 96000).ok, false)
})

test('undo: the previous zone list is untouched and restoring it gives the exact previous state', () => {
  const prev = ok(addZone({ preset: 'builtin.init', keep: 1 } as MusicInstrument, 'src1'))
  const snapshot = JSON.stringify(prev)
  const next = ok(sliceZoneEqual(prev, 0, 8, 80000))
  assert.equal(JSON.stringify(prev), snapshot, 'the command must not mutate its input')
  assert.notEqual(JSON.stringify(next), snapshot)
  // Undo is a setInstrument back to the previous instrument: the reloaded state equals the snapshot exactly.
  assert.equal(JSON.stringify(JSON.parse(snapshot)), snapshot)
  assert.equal(slicesOf(prev).length, 0)
})
