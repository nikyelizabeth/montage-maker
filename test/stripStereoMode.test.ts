// Channel strip core: the appended "stereo mode" parameter of the compressor, gate and parametric EQ (native stereoMode in
// native/audio-service/src/Dsp.h). Checks the native index parity, that old files keep loading and saving unchanged, and that
// a mid/side choice is stored, validated and refused when out of range.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { INSERT_PARAMS, STEREO_MODE_LABELS, canonicalParams, changeInsert, defaultParams, insertProblem, insertRequest, insertUnavailable, minInsertParams, newInsert, type InsertType } from '../src/shared/audioInserts'
import { PROTOCOL_VERSION, STRIP_STEREO_MODE_PROTOCOL, requiredVersion } from '../src/shared/audioProtocol'

const TYPES: InsertType[] = ['compressor', 'gate', 'parametricEq']

test('stereo mode sits at the native index of every strip processor', () => {
  const src = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  const m = /inline int stereoModeIndex \(FxType t\) \{ return t == FxType::Compressor \? (\d+) : \(t == FxType::Gate \? (\d+) : \(t == FxType::ParametricEq \? (\d+) : -1\)\); \}/.exec(src)
  assert.ok(m, 'native stereoModeIndex found')
  const native = { compressor: Number(m![1]), gate: Number(m![2]), parametricEq: Number(m![3]) }
  for (const t of TYPES) {
    const i = INSERT_PARAMS[t].findIndex((p) => p.key === 'stereoMode')
    assert.equal(i, native[t as keyof typeof native], `${t} index`)
    // appended after the older parameters; only the later Oversampling choice (ME-4) may follow it
    assert.deepEqual(INSERT_PARAMS[t].slice(i + 1).map((p) => p.key), t === 'compressor' ? ['oversample'] : [], `${t}: appended last`)
    const s = INSERT_PARAMS[t][i]
    assert.deepEqual([s.def, s.steps, s.stepLabels], [0, [0, 1, 2], STEREO_MODE_LABELS])
    assert.ok(!s.automatable, 'a mode change restarts the processor: not automatable')
  }
})

test('default stereo mode is not stored: new inserts and older files keep their size', () => {
  for (const t of TYPES) {
    const ins = newInsert('x', t)
    assert.ok(ins.params.length < INSERT_PARAMS[t].length, `${t}: stereo mode left out at its default`)
  }
  // a parametric EQ saved by 1.6.11 (29 values) is still valid and is not seen as "made with a newer version"
  assert.equal(minInsertParams('parametricEq'), 29)
  const old = { id: 'p', type: 'parametricEq', bypass: false, mix: 1, params: defaultParams('parametricEq').slice(0, 29) }
  assert.equal(insertProblem(old), null)
  assert.equal(insertUnavailable(old), false)
  assert.deepEqual(canonicalParams('parametricEq', defaultParams('parametricEq')), old.params)
})

test('protocol: only an insert with mid/side set needs protocol 30 (an older service would play it as stereo)', () => {
  assert.ok(PROTOCOL_VERSION >= STRIP_STEREO_MODE_PROTOCOL)
  const comp = newInsert('c', 'compressor')
  assert.ok(requiredVersion('setInsert', insertRequest('t', 0, comp)) < STRIP_STEREO_MODE_PROTOCOL)
  for (const t of TYPES) {
    const idx = INSERT_PARAMS[t].findIndex((p) => p.key === 'stereoMode')
    const r = changeInsert([newInsert('a', t)], 'a', { params: { [idx]: 1 } })
    assert.ok(r.ok)
    if (!r.ok) continue
    assert.equal(requiredVersion('setInsert', insertRequest('t', 0, r.chain[0])), STRIP_STEREO_MODE_PROTOCOL, t)
  }
})

test('choosing mid or side stores the mode; back to stereo trims it again; out of range refused', () => {
  for (const t of TYPES) {
    const idx = INSERT_PARAMS[t].findIndex((p) => p.key === 'stereoMode')
    const ins = newInsert('a', t)
    const side = changeInsert([ins], 'a', { params: { [idx]: 2 } })
    assert.ok(side.ok, t)
    if (!side.ok) continue
    assert.equal(side.chain[0].params[idx], 2, `${t}: side only stored`)
    assert.equal(insertProblem(side.chain[0]), null)
    const back = changeInsert(side.chain, 'a', { params: { [idx]: 0 } })
    assert.ok(back.ok)
    if (back.ok) assert.deepEqual(canonicalParams(t, back.chain[0].params), ins.params, `${t}: stereo again = the short form`)
    assert.ok(!changeInsert([ins], 'a', { params: { [idx]: 3 } }).ok, `${t}: mode 3 refused`)
    assert.ok(!changeInsert([ins], 'a', { params: { [idx]: 0.5 } }).ok, `${t}: not one of the choices`)
  }
})
