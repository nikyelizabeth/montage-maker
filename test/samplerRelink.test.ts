import test from 'node:test'
import assert from 'node:assert/strict'
import { addZone, relinkZone, missingZoneIndexes } from '../src/shared/music/samplerEdit'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'
import { matchingZones, pickZone, type SamplerZone } from '../src/shared/music/samplerZones'
import { parsePatch } from '../src/shared/music/samplerPatch'
import type { MusicInstrument } from '../src/shared/music/model'

// DAW-D11: relink of absent samples, mapping boundary fixtures, deterministic round-robin, malformed patch fixtures.
const ok = (r: ReturnType<typeof addZone>): MusicInstrument => { assert.equal(r.ok, true); return (r as { instrument: MusicInstrument }).instrument }

test('missingZoneIndexes lists zones whose sample is not a registered source', () => {
  let i = ok(addZone({ preset: 'piano', keep: 1 }, 'a'))
  i = ok(addZone(i, 'gone'))
  i = ok(addZone(i, 'b'))
  assert.deepEqual(missingZoneIndexes(i, new Set(['a', 'b'])), [1])
  assert.deepEqual(missingZoneIndexes(i, new Set(['a', 'b', 'gone'])), [])
  assert.deepEqual(missingZoneIndexes({ preset: 'piano' }, new Set()), [])
})

test('relinkZone points one zone at a registered source and keeps every other field and unknown keys', () => {
  let i = ok(addZone({ preset: 'piano', keep: 7 }, 'gone', { lowNote: 40, highNote: 52, rootNote: 46, lowVel: 20, highVel: 90, rrIndex: 2, tuneCents: -12, gain: 0.5, attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.3 }))
  const before = samplerFromInstrument(i)!.zones[0]!
  const r = relinkZone(i, 0, 'b', new Set(['b']))
  assert.equal(r.ok, true)
  if (!r.ok) return
  const after = samplerFromInstrument(r.instrument)!.zones[0]!
  assert.deepEqual({ ...after, media: 'gone' }, before)
  assert.equal(after.media, 'b')
  assert.equal((r.instrument as Record<string, unknown>)['keep'], 7)
  assert.deepEqual(missingZoneIndexes(r.instrument, new Set(['b'])), [])
})

test('relinkZone refuses unregistered targets, bad indexes and leaves the input untouched', () => {
  const i = ok(addZone({ preset: 'piano' }, 'gone'))
  const snapshot = JSON.stringify(i)
  assert.equal(relinkZone(i, 0, 'C:/secret/file.wav', new Set(['b'])).ok, false)
  assert.equal(relinkZone(i, 0, '', new Set(['']) ).ok, false)
  assert.equal(relinkZone(i, 3, 'b', new Set(['b'])).ok, false)
  assert.equal(relinkZone(i, -1, 'b', new Set(['b'])).ok, false)
  assert.equal(relinkZone({ preset: 'piano' }, 0, 'b', new Set(['b'])).ok, false)
  assert.equal(JSON.stringify(i), snapshot)
})

test('key boundaries: single-key zones and the 0 and 127 edges are inclusive, outside notes never match', () => {
  const z = (id: string, lowNote: number, highNote: number, extra: Partial<SamplerZone> = {}): SamplerZone =>
    ({ id, lowNote, highNote, lowVel: 1, highVel: 127, rootNote: lowNote, ...extra })
  const zones = [z('one', 60, 60), z('lo', 0, 0), z('hi', 127, 127), z('all', 0, 127)]
  assert.deepEqual(matchingZones(zones, 60, 100).map((x) => x.id), ['one', 'all'])
  assert.deepEqual(matchingZones(zones, 0, 100).map((x) => x.id), ['lo', 'all'])
  assert.deepEqual(matchingZones(zones, 127, 100).map((x) => x.id), ['hi', 'all'])
  assert.deepEqual(matchingZones(zones, 61, 100).map((x) => x.id), ['all'])
  assert.deepEqual(matchingZones([z('one', 60, 60)], 59, 100), [])
})

test('velocity boundaries: 1 and 127 are inclusive, velocity 0 never plays', () => {
  const zones = [{ id: 'soft', lowNote: 0, highNote: 127, lowVel: 1, highVel: 63, rootNote: 60 }, { id: 'hard', lowNote: 0, highNote: 127, lowVel: 64, highVel: 127, rootNote: 60 }]
  assert.deepEqual(matchingZones(zones, 60, 1).map((x) => x.id), ['soft'])
  assert.deepEqual(matchingZones(zones, 60, 63).map((x) => x.id), ['soft'])
  assert.deepEqual(matchingZones(zones, 60, 64).map((x) => x.id), ['hard'])
  assert.deepEqual(matchingZones(zones, 60, 127).map((x) => x.id), ['hard'])
  assert.deepEqual(matchingZones(zones, 60, 0), [])
})

test('round-robin cycles the same way every time: rrIndex order, then original order, wraps by counter', () => {
  const zones: SamplerZone[] = [
    { id: 'c', lowNote: 60, highNote: 60, lowVel: 1, highVel: 127, rootNote: 60, rrIndex: 2 },
    { id: 'a', lowNote: 60, highNote: 60, lowVel: 1, highVel: 127, rootNote: 60, rrIndex: 0 },
    { id: 'b', lowNote: 60, highNote: 60, lowVel: 1, highVel: 127, rootNote: 60, rrIndex: 0 },
  ]
  const seq = (): string[] => [0, 1, 2, 3, 4, 5].map((n) => pickZone(zones, 60, 100, n)!.id)
  assert.deepEqual(seq(), ['a', 'b', 'c', 'a', 'b', 'c'])
  assert.deepEqual(seq(), seq())
  assert.equal(pickZone(zones, 61, 100, 0), null)
})

test('malformed JSON patches are refused with a message, never a partial import', () => {
  const zone = (extra: Record<string, unknown>): string => JSON.stringify({ format: 'montage-sampler-patch', version: 1, zones: [{ sample: 'a.wav', rootNote: 60, ...extra }] })
  assert.equal(parsePatch('{"format":').ok, false)
  assert.equal(parsePatch('[]').ok, false)
  assert.equal(parsePatch(JSON.stringify({ format: 'other', version: 1, zones: [] })).ok, false)
  assert.equal(parsePatch(JSON.stringify({ format: 'montage-sampler-patch', version: 2, zones: [] })).ok, false)
  assert.equal(parsePatch(JSON.stringify({ format: 'montage-sampler-patch', version: 1, zones: 'x' })).ok, false)
  assert.equal(parsePatch(zone({ lowNote: 90, highNote: 10 })).ok, false)
  assert.equal(parsePatch(zone({ lowNote: 200 })).ok, false)
  assert.equal(parsePatch(zone({ rootNote: -1 })).ok, false)
  assert.equal(parsePatch(JSON.stringify({ format: 'montage-sampler-patch', version: 1, zones: [{ sample: '', rootNote: 60 }] })).ok, false)
  assert.equal(parsePatch(zone({ lowNote: 0, highNote: 127, lowVel: 1, highVel: 127 })).ok, true)
})
