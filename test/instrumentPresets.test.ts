import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INSTRUMENT_PRESETS, INSTRUMENT_TEMPLATES, builtinPreset, defaultTemplateFor } from '../src/shared/music/instrumentPresets'
import { INSTRUMENT_HOST_TRACK_TYPES } from '../src/shared/music/model'

/** Stable bank-index order (first four = original D9 starters). */
const BANK_IDS = [
  'builtin.init', 'builtin.keys', 'builtin.pad', 'builtin.bass',
  'builtin.subbass', 'builtin.reese', 'builtin.growl', 'builtin.wobble',
  'builtin.supersaw', 'builtin.needle', 'builtin.softlead', 'builtin.brass',
  'builtin.warmpad', 'builtin.darkpad', 'builtin.strings', 'builtin.choir',
  'builtin.epiano', 'builtin.organ', 'builtin.clav', 'builtin.bell',
  'builtin.pluck', 'builtin.harp', 'builtin.kalimba',
  'builtin.riser', 'builtin.sweep', 'builtin.noise',
] as const

test('built-in preset ids are stable, unique and namespaced', () => {
  const ids = INSTRUMENT_PRESETS.map((p) => p.id)
  assert.deepEqual(ids, [...BANK_IDS])
  assert.equal(ids.length, 26)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.match(id, /^builtin\.[a-z]+$/)
})

test('every preset voice is inside the native Parameters ranges', () => {
  for (const p of INSTRUMENT_PRESETS) {
    const v = p.voice
    for (const t of [v.attack, v.decay, v.release]) assert.ok(Number.isFinite(t) && t >= 0 && t <= 10, `${p.id} time ${t}`)
    for (const u of [v.sustain, v.lfoDepth]) assert.ok(u >= 0 && u <= 1, `${p.id} unit ${u}`)
    assert.ok(v.gain >= 0 && v.gain <= 0.25, `${p.id} gain`)
    assert.ok(v.cutoff >= 20 && v.cutoff <= 18000, `${p.id} cutoff`)
    assert.ok(v.q >= 0.1 && v.q <= 1 && Number.isFinite(v.lfoHz), `${p.id} q/lfo`)
    assert.equal(typeof v.filter, 'boolean', `${p.id} filter`)
  }
})

test('builtin.init is the native default voice (what plays today)', () => {
  assert.deepEqual(builtinPreset('builtin.init')?.voice, { attack: 0.005, decay: 0.05, sustain: 0.7, release: 0.1, filter: true, cutoff: 18000, q: 0.7071067811865476, lfoHz: 5, lfoDepth: 0, gain: 0.25 })
})

test('unknown or third-party preset ids are not found and not an error', () => {
  assert.equal(builtinPreset('third-party.synth/xyz'), undefined)
  assert.equal(builtinPreset('builtin.missing'), undefined)
})

test('templates reference existing presets and fit only instrument host track types', () => {
  const ids = new Set(INSTRUMENT_PRESETS.map((p) => p.id))
  const tids = INSTRUMENT_TEMPLATES.map((t) => t.id)
  assert.equal(new Set(tids).size, tids.length)
  for (const t of INSTRUMENT_TEMPLATES) {
    assert.ok(ids.has(t.presetId), `${t.id} -> ${t.presetId}`)
    for (const type of t.trackTypes) assert.ok(INSTRUMENT_HOST_TRACK_TYPES.includes(type), `${t.id} ${type}`)
  }
})

test('default template: midi/instrument/drum get one; audio, folder, bus and aux get none', () => {
  for (const type of ['midi', 'instrument', 'drum']) assert.ok(defaultTemplateFor(type), type)
  for (const type of ['audio', 'folder', 'bus', 'aux']) assert.equal(defaultTemplateFor(type), undefined, type)
})

test('preset data is plain JSON and frozen', () => {
  const copy = JSON.parse(JSON.stringify(INSTRUMENT_PRESETS))
  assert.deepEqual(copy, INSTRUMENT_PRESETS)
  assert.ok(Object.isFrozen(INSTRUMENT_PRESETS))
  assert.ok(Object.isFrozen(INSTRUMENT_PRESETS[0]))
})
