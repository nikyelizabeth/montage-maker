// Channel strip finish: the de-esser insert (type 15, native deEss in native/audio-service/src/Dsp.h). Checks the parameter
// table, the factory presets, the field-level protocol version, the graph and request validators, that a chain with a
// de-esser is one undoable `setInserts` step and grows the saved format (backup before the first such save), and that a
// build that does not know it keeps it as an unavailable effect (G4 format note (f)).
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FACTORY_PRESETS, INSERT_PARAMS, INSERT_TYPES, INSERT_TYPE_ID, LATENCY_MS, applyPreset, changeInsert, chainFormatGrowsOnSave, defaultParams,
  insertGrowsFormat, insertProblem, insertRequest, newInsert, paramAutomatable, presetFileVersion
} from '../src/shared/audioInserts'
import { MAX_INSERT_KIND, validateGraphDescription } from '../src/shared/audioGraph'
import { DE_ESSER_PROTOCOL, PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { musicRenderRefusal } from '../src/shared/music/availability'
import { stripChips } from '../src/shared/mixerView'
import { applyMusicCommand } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

test('de-esser: wire id 15, table with units and ranges, no latency', () => {
  assert.equal(INSERT_TYPE_ID.deEsser, 15)
  assert.ok(MAX_INSERT_KIND >= 15) // 16: multiband compressor
  const t = INSERT_PARAMS.deEsser
  assert.deepEqual(t.map((p) => p.key), ['freq', 'threshold', 'range', 'release', 'mode', 'listen'])
  assert.deepEqual(defaultParams('deEsser'), [6000, -30, 6, 60, 0, 0])
  assert.deepEqual(t.map((p) => [p.unit, p.min, p.max]), [['Hz', 2000, 12000], ['dB', -60, 0], ['dB', 0, 24], ['ms', 10, 500], ['', 0, 1], ['', 0, 1]])
  assert.deepEqual(t.filter(paramAutomatable).map((p) => p.key), ['freq', 'threshold', 'range', 'release'])
  assert.equal(LATENCY_MS.deEsser, undefined)
})

test('de-esser factory presets are valid inserts and are written as preset file version 2', () => {
  const ps = FACTORY_PRESETS.filter((p) => p.type === 'deEsser')
  assert.ok(ps.length >= 3)
  for (const p of ps) {
    assert.equal(insertProblem(applyPreset('x', p)), null, p.name)
    assert.equal(presetFileVersion(p), 2, `${p.name}: a 1.6.10 build does not know the type`)
  }
})

test('de-esser: values out of range or off the choices are refused, never clamped', () => {
  const ins = newInsert('d', 'deEsser')
  assert.equal(insertProblem(ins), null)
  assert.ok(!changeInsert([ins], 'd', { params: { 0: 1500 } }).ok, 'frequency below 2 kHz')
  assert.ok(!changeInsert([ins], 'd', { params: { 2: 30 } }).ok, 'range above 24 dB')
  assert.ok(!changeInsert([ins], 'd', { params: { 4: 0.5 } }).ok, 'mode not a choice')
  const r = changeInsert([ins], 'd', { params: { 0: 8000, 4: 1 } })
  assert.ok(r.ok && r.chain[0].params[0] === 8000 && r.chain[0].params[4] === 1)
})

test('protocol: only a request with a de-esser needs 32; the validator and the graph accept kind 15', () => {
  assert.ok(PROTOCOL_VERSION >= DE_ESSER_PROTOCOL) // 33 added the audio follower
  const req = { ...insertRequest('t1', 0, newInsert('d', 'deEsser')), id: 1 }
  assert.equal(req.kind, 15)
  assert.equal(requiredVersion('setInsert', req), DE_ESSER_PROTOCOL)
  assert.ok(requiredVersion('setInsert', insertRequest('t1', 0, newInsert('c', 'compressor'))) < DE_ESSER_PROTOCOL)
  assert.equal(validateRequest(req as unknown as Record<string, unknown>).ok, true)
  assert.equal(validateRequest({ ...req, kind: 25 } as unknown as Record<string, unknown>).ok, false, 'kind 25 does not exist')
})

test('a de-esser on a track: one setInserts step (undo = the section before), graph kind 15, renders, backup before the first save', () => {
  const s = starterMusicSection()
  const id = s.tracks[0]!.id
  const before = JSON.stringify(s.tracks[0]!.inserts ?? [])
  const set = applyMusicCommand(s, { op: 'setInserts', target: id, inserts: [newInsert('de1', 'deEsser')], label: 'Add De-esser' })
  assert.ok(set.ok, set.ok ? '' : set.reason)
  if (!set.ok) return
  assert.equal(set.section.tracks.find((t) => t.id === id)!.inserts?.at(-1)?.type, 'deEsser')
  assert.equal(JSON.stringify(s.tracks[0]!.inserts ?? []), before, 'the section before is untouched (what undo restores)')
  const g = sectionToGraph(set.section, () => 1)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  assert.ok(validateGraphDescription(g.value).ok)
  const chain = g.value.tracks.find((t) => t.id === id)!.inserts!
  assert.deepEqual([chain.at(-1)!.kind, chain.at(-1)!.params], [15, [6000, -30, 6, 60, 0, 0]], 'graph carries the de-esser')
  assert.equal(musicRenderRefusal(set.section), null, 'a known type never blocks the mix render')
  assert.ok(insertGrowsFormat(newInsert('x', 'deEsser')))
  assert.ok(chainFormatGrowsOnSave(s, set.section), 'the writer backs the file up before the first save with a de-esser')
})

test('every built-in type has a short strip-chip name (never its raw saved id); the de-esser shows "De-ess"', () => {
  for (const type of INSERT_TYPES) {
    const [chip] = stripChips({ inserts: [{ type, bypass: false }] })
    assert.ok(chip && chip.label !== type && chip.label.length <= 7, `${type}: ${chip?.label}`)
  }
  assert.equal(stripChips({ inserts: [{ type: 'deEsser', bypass: false }] })[0]?.label, 'De-ess')
})

test('a build that does not know the de-esser keeps it as an unavailable effect (sent as an empty bypassed position)', () => {
  // the 1.6.11+ reader rule: an unknown type with well-formed fields is kept verbatim and never run
  const fromNewer = { id: 'z', type: 'deEsser2', bypass: false, mix: 1, params: [6000, -30, 6, 60, 0, 0], extra: 'kept' }
  assert.equal(insertProblem(fromNewer), null)
  const req = insertRequest('t', 0, fromNewer as never)
  assert.deepEqual([req.kind, req.bypass, req.params.length], [0, true, 0])
})
