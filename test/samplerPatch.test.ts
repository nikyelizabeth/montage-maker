import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { exportPatch, parsePatch, bindPatch, parseSfz, sfzKey } from '../src/shared/music/samplerPatch'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'
import type { StoredSampler } from '../src/shared/music/instrumentSampler'

const sfz = readFileSync(new URL('./fixtures/sampler-fixture.sfz', import.meta.url), 'utf8')

test('sfzKey numbers and note names', () => {
  assert.equal(sfzKey('c4'), 60); assert.equal(sfzKey('C#4'), 61); assert.equal(sfzKey('db4'), 61); assert.equal(sfzKey('a-1'), 9)
  assert.equal(sfzKey('127'), 127); assert.equal(sfzKey('128'), null); assert.equal(sfzKey('h4'), null)
})

test('fixture SFZ: regions, ranges, round-robin, envelopes, inheritance', () => {
  const r = parseSfz(sfz)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const z = r.patch.zones
  assert.equal(z.length, 3)
  assert.deepEqual(z[0], { sample: 'samples/piano soft c3.wav', lowNote: 48, highNote: 59, rootNote: 48, lowVel: 1, highVel: 63, rrIndex: 0, release: 0.3 })
  assert.equal(z[1]!.sample, 'samples/piano soft c3 b.wav')
  assert.equal(z[1]!.rrIndex, 1); assert.equal(z[1]!.tuneCents, -12)
  assert.ok(Math.abs(z[1]!.gain! - 0.501) < 0.001)
  assert.deepEqual([z[2]!.lowNote, z[2]!.highNote, z[2]!.rootNote, z[2]!.lowVel, z[2]!.highVel], [61, 61, 61, 64, 127])
  assert.equal(z[2]!.tuneCents, 100); assert.equal(z[2]!.startOffset, 100)
  assert.deepEqual([z[2]!.attack, z[2]!.decay, z[2]!.sustain, z[2]!.release], [0.01, 0.5, 0.5, 0.3])
})

test('fixture SFZ: unsupported opcodes and headers are reported, never dropped silently', () => {
  const r = parseSfz(sfz)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.ok(r.unsupported.includes('<filter>'))
  assert.ok(r.unsupported.some((u) => u.startsWith('loop_mode')))
  assert.ok(r.unsupported.includes('pan'))
})

test('SFZ failures: no regions, bad range, too many regions', () => {
  assert.equal(parseSfz('<global> volume=0').ok, false)
  assert.equal(parseSfz('<region> sample=a.wav lokey=70 hikey=60').ok, false)
  assert.equal(parseSfz('<region> sample=a.wav lokey=zz').ok, true) // value not understood is reported, region kept
  const many = Array.from({ length: 1025 }, (_, i) => `<region> sample=s${i}.wav`).join('\n')
  assert.equal(parseSfz(many).ok, false)
  const big = Array.from({ length: 1024 }, (_, i) => `<region> sample=s${i}.wav`).join('\n')
  assert.equal(parseSfz(big).ok, true) // FIL-SAMPLER-1: >64 regions load up to the new cap
  const bad = parseSfz('<region> sample=a.wav lokey=zz')
  assert.ok(bad.ok && bad.unsupported.some((u) => u.includes('lokey')))
})

test('SFZ comments and #include are handled', () => {
  const r = parseSfz('// c\n/* x\ny */ <region> sample=a.wav // tail\n#include "x.sfz"')
  assert.ok(r.ok)
  if (r.ok) { assert.equal(r.patch.zones[0]!.sample, 'a.wav'); assert.ok(r.unsupported.includes('#include/#define')) }
})

const stored: StoredSampler = { voices: 12, zones: [{ media: 'm1', lowNote: 0, highNote: 59, rootNote: 48, tuneCents: -7, gain: 0.8, release: 0.2 }, { media: 'm2', lowNote: 60, highNote: 127, rrIndex: 1 }] }
const names: Record<string, string> = { m1: 'low.wav', m2: 'high.wav' }

test('JSON patch round trip is identical', () => {
  const e = exportPatch(stored, (m) => names[m] ?? null)
  assert.equal(e.ok, true)
  if (!e.ok) return
  const p = parsePatch(e.text)
  assert.equal(p.ok, true)
  if (!p.ok) return
  const media: Record<string, string> = { 'low.wav': 'm1', 'high.wav': 'm2' }
  const b = bindPatch(p.patch, (s) => media[s] ?? null)
  assert.equal(b.ok, true)
  if (!b.ok) return
  assert.deepEqual(b.sampler, stored)
  assert.notEqual(samplerFromInstrument({ preset: 'x', sampler: b.sampler }), null)
})

test('patch export/import rejections', () => {
  assert.equal(exportPatch(stored, () => null).ok, false)
  assert.equal(parsePatch('nope').ok, false)
  assert.equal(parsePatch('{"format":"other","version":1,"zones":[]}').ok, false)
  assert.equal(parsePatch('{"format":"montage-sampler-patch","version":2,"zones":[]}').ok, false)
  assert.equal(parsePatch('{"format":"montage-sampler-patch","version":1,"zones":[{"sample":"a.wav","lowNote":300}]}').ok, false)
  assert.equal(parsePatch('{"format":"montage-sampler-patch","version":1,"zones":[{"sample":"a.wav","evil":1}]}').ok, false)
  const p = parsePatch('{"format":"montage-sampler-patch","version":1,"zones":[{"sample":"a.wav"},{"sample":"b.wav"}]}')
  assert.ok(p.ok)
  if (p.ok) {
    const b = bindPatch(p.patch, (s) => (s === 'a.wav' ? 'm1' : null))
    assert.deepEqual(b, { ok: false, missing: ['b.wav'] })
  }
})
