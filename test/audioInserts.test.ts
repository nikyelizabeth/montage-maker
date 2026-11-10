// DAW-C8: insert chain data, pure chain edits, project command (undoable), protocol request, and parity with the native header.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  FACTORY_PRESETS, INSERT_PARAMS, INSERT_TYPES, INSERT_TYPE_ID, MAX_INSERTS, addInsert, applyPreset, chainProblem, changeInsert, copyChain,
  defaultParams, insertProblem, insertRequest, moveInsert, newInsert, removeInsert, type MusicInsert
} from '../src/shared/audioInserts'
import { requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { applyMusicCommand, commandLabel, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

test('defaults are valid and every type has at most 16 parameters', () => {
  for (const t of INSERT_TYPES) {
    assert.equal(insertProblem(newInsert('i1', t)), null, t)
    assert.ok(INSERT_PARAMS[t].length <= 16, t)
    for (const p of INSERT_PARAMS[t]) assert.ok(p.min <= p.def && p.def <= p.max, `${t}.${p.key}`)
  }
})

test('type ids and default parameters match native/audio-service/src/Dsp.h', () => {
  const src = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  const enumLine = /enum class FxType[^{]*\{([^}]*)\}/.exec(src)![1]
  for (const t of INSERT_TYPES) {
    const name = { eq: 'Eq', highpass: 'HighPass', lowpass: 'LowPass', compressor: 'Compressor', limiter: 'Limiter', gate: 'Gate', delay: 'Delay', reverb: 'Reverb' }[t]
    assert.match(enumLine, new RegExp(`${name} = ${INSERT_TYPE_ID[t]}\\b`), `${t} id`)
    const body = new RegExp(`case FxType::${name}:([^\\n]*(?:\\n(?!\\s*(?:case|default|break)\\b)[^\\n]*)*)`).exec(src)
    assert.ok(body, `${t} defaults found`)
    const found = new Map<number, number>()
    for (const m of body![1].matchAll(/p\[(\d+)\]\s*=\s*(-?[\d.]+)f?/g)) found.set(Number(m[1]), Number(m[2]))
    const ts = defaultParams(t)
    ts.forEach((v, i) => assert.ok(Math.abs((found.get(i) ?? 0) - v) < 1e-6, `${t} p[${i}] native ${found.get(i)} vs ${v}`))
  }
})

test('chain edits: add, remove, reorder, change, copy, limits', () => {
  let chain: MusicInsert[] = []
  for (const [i, t] of (['eq', 'compressor', 'limiter'] as const).entries()) {
    const r = addInsert(chain, newInsert(`i${i}`, t))
    assert.ok(r.ok)
    if (r.ok) chain = r.chain
  }
  assert.deepEqual(chain.map((x) => x.id), ['i0', 'i1', 'i2'])
  const m = moveInsert(chain, 'i2', 0)
  assert.ok(m.ok && m.chain.map((x) => x.id).join() === 'i2,i0,i1')
  assert.ok(!moveInsert(chain, 'i2', 3).ok)
  const c = changeInsert(chain, 'i1', { bypass: true, mix: 0.5, params: { 0: -30 } })
  assert.ok(c.ok && c.chain[1].bypass && c.chain[1].mix === 0.5 && c.chain[1].params[0] === -30)
  assert.equal(chain[1].params[0], -18, 'input chain is not changed')
  assert.ok(!changeInsert(chain, 'i1', { params: { 0: 5 } }).ok, 'threshold above 0 dB refused')
  assert.ok(!changeInsert(chain, 'i1', { params: { 99: 1 } }).ok)
  assert.ok(!changeInsert(chain, 'i1', { mix: 2 }).ok)
  const rm = removeInsert(chain, 'i0')
  assert.ok(rm.ok && rm.chain.length === 2)
  assert.ok(!removeInsert(chain, 'nope').ok)
  assert.ok(!addInsert(chain, newInsert('i0', 'gate')).ok, 'duplicate id')
  let full = chain
  for (let i = 0; full.length < MAX_INSERTS; i++) {
    const r = addInsert(full, newInsert(`x${i}`, 'gate'))
    assert.ok(r.ok)
    if (r.ok) full = r.chain
  }
  assert.ok(!addInsert(full, newInsert('over', 'gate')).ok, 'chain limit')
  const copy = copyChain(chain, (i) => `c${i}`)
  assert.deepEqual(copy.map((x) => x.id), ['c0', 'c1', 'c2'])
  copy[0].params[0] = 123
  assert.notEqual(chain[0].params[0], 123, 'a pasted chain does not share parameter arrays')
  assert.equal(chainProblem(chain), null)
  assert.ok(chainProblem([chain[0], chain[0]]))
})

test('factory presets are valid inserts', () => {
  assert.equal(FACTORY_PRESETS.length, 18)
  const names = new Set(FACTORY_PRESETS.map((p) => p.name))
  const ids = new Set(FACTORY_PRESETS.map((p) => p.id))
  assert.equal(names.size, 18)
  assert.equal(ids.size, 18)
  for (const p of FACTORY_PRESETS) {
    assert.match(p.id ?? '', /^factory\.[a-z0-9]+$/)
    assert.equal(insertProblem(applyPreset('p', p)), null, p.name)
  }
})

test('setInserts command: track and master, one undo step label, input unchanged, bad data refused', () => {
  let s: MusicSection = emptyMusicSection()
  const add = applyMusicCommand(s, { op: 'addTrack', id: 't1', name: 'Vox' })
  assert.ok(add.ok)
  if (add.ok) s = add.section
  const eq = newInsert('e1', 'eq')
  const r = applyMusicCommand(s, { op: 'setInserts', target: 't1', inserts: [eq], label: 'Add EQ' })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.section.tracks[0].inserts?.length, 1)
  assert.equal(s.tracks[0].inserts, undefined, 'input section is not changed')
  assert.equal(commandLabel({ op: 'setInserts', target: 't1', inserts: [eq], label: 'Add EQ' }), 'Add EQ')
  const m = applyMusicCommand(r.section, { op: 'setInserts', target: '@master', inserts: [newInsert('l1', 'limiter')] })
  assert.ok(m.ok && m.section.master.inserts?.length === 1)
  // undo by the inverse command: set the previous chain back
  const back = applyMusicCommand(r.section, { op: 'setInserts', target: 't1', inserts: [] })
  assert.ok(back.ok && back.section.tracks[0].inserts?.length === 0)
  assert.ok(!applyMusicCommand(s, { op: 'setInserts', target: 'nope', inserts: [] }).ok)
  const badInsert = { ...eq, mix: 3 }
  assert.ok(!applyMusicCommand(s, { op: 'setInserts', target: 't1', inserts: [badInsert] }).ok)
  // a stored section with a corrupt chain is reported, not repaired
  const corrupt = { ...r.section, tracks: [{ ...r.section.tracks[0], inserts: [{ ...eq, params: [1] }] }] }
  assert.ok(!applyMusicCommand(corrupt, { op: 'setMaster', gainDb: 0 }).ok)
})

test('setInserts on bus, aux and master: parameter edit and its undo restore the exact previous chain', () => {
  let s: MusicSection = emptyMusicSection()
  for (const [id, type] of [['b1', 'bus'], ['x1', 'aux']] as const) {
    const a = applyMusicCommand(s, { op: 'addTrack', id, name: id, type })
    assert.ok(a.ok, `${type} added`)
    if (a.ok) s = a.section
  }
  for (const target of ['b1', 'x1', '@master']) {
    const eq = newInsert('e1', 'eq')
    const first = applyMusicCommand(s, { op: 'setInserts', target, inserts: [eq] })
    assert.ok(first.ok, target)
    if (!first.ok) return
    const edited = changeInsert([eq], 'e1', { mix: 0.5, bypass: true })
    assert.ok(edited.ok)
    if (!edited.ok) return
    const second = applyMusicCommand(first.section, { op: 'setInserts', target, inserts: edited.chain, label: 'Change EQ' })
    assert.ok(second.ok, target)
    if (!second.ok) return
    const undo = applyMusicCommand(second.section, { op: 'setInserts', target, inserts: [eq] })
    assert.ok(undo.ok && JSON.stringify(undo.section) === JSON.stringify(first.section), `${target}: undo restores the chain`)
  }
})

test('setInsert protocol request: validated, needs protocol 5, latency-free types', () => {
  const ok = validateRequest({ ...insertRequest('t1', 0, newInsert('e1', 'eq')), id: 1 })
  assert.ok(ok.ok, JSON.stringify(ok))
  assert.ok(validateRequest({ ...insertRequest('@master', 5, null), id: 1 }).ok)
  assert.ok(!validateRequest({ ...insertRequest('t1', 6, null), id: 1 }).ok, 'position out of range')
  assert.ok(!validateRequest({ ...insertRequest('t1', 0, newInsert('e1', 'eq')), id: 1, kind: 99 }).ok)
  assert.ok(!validateRequest({ ...insertRequest('t1', 0, newInsert('e1', 'eq')), id: 1, mix: 1.5 }).ok)
  assert.ok(!validateRequest({ ...insertRequest('t1', 0, newInsert('e1', 'eq')), id: 1, params: [Number.NaN] }).ok)
  assert.ok(!validateRequest({ ...insertRequest('t1', 0, newInsert('e1', 'eq')), id: 1, extra: 1 }).ok)
  assert.ok(!validateRequest({ ...insertRequest('', 0, null), id: 1 }).ok)
  assert.equal(requiredVersion('setInsert'), 5)
})
