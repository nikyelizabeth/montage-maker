import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import { CREATIVE_FX_PROTOCOL, PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { MAX_INSERT_KIND, TEMPO_SYNC_PARAM, insertUsesTempo } from '../src/shared/audioGraph'
import {
  INSERT_PARAMS, INSERT_TYPE_ID, defaultParams, insertGrowsFormat, insertProblem, insertRequest, insertParamIndex, newInsert, paramAutomatable,
  type InsertType
} from '../src/shared/audioInserts'

const NEW_TYPES: readonly InsertType[] = ['phaser', 'autoFilter', 'transient', 'imager', 'crusher']

test('effects pack: ids 20..24, valid defaults, grow the saved format, protocol 44 only for them', () => {
  NEW_TYPES.forEach((t, i) => assert.equal(INSERT_TYPE_ID[t], 20 + i, t))
  assert.equal(MAX_INSERT_KIND, 24)
  assert.equal(PROTOCOL_VERSION, CREATIVE_FX_PROTOCOL)
  for (const t of NEW_TYPES) {
    const ins = newInsert('x', t)
    assert.equal(insertProblem(ins), null, t)
    assert.equal(insertGrowsFormat(ins), true, `${t}: a project saving it needs a build that knows it`)
    assert.equal(requiredVersion('setInsert', { kind: INSERT_TYPE_ID[t], params: ins.params }), CREATIVE_FX_PROTOCOL, t)
    assert.ok(INSERT_PARAMS[t].some(paramAutomatable), `${t}: automatable parameters`)
    const req = { ...insertRequest('t1', 0, ins), id: 1 }
    assert.equal(validateRequest(req).ok, true, t)
  }
  assert.ok(requiredVersion('setInsert', { kind: 13, params: defaultParams('flanger') }) < CREATIVE_FX_PROTOCOL, 'older kinds keep older versions')
})

test('effects pack: phaser and auto-filter follow the project tempo through sync (param 6); the others do not', () => {
  for (const t of ['phaser', 'autoFilter'] as const) {
    assert.equal(insertParamIndex(t, 'sync'), 6, t)
    assert.equal(insertParamIndex(t, 'note'), 7, t)
    assert.equal(TEMPO_SYNC_PARAM[INSERT_TYPE_ID[t]], 6)
    const params = defaultParams(t)
    assert.equal(insertUsesTempo({ kind: INSERT_TYPE_ID[t], bypass: false, mix: 1, params }), false)
    params[6] = 1
    assert.equal(insertUsesTempo({ kind: INSERT_TYPE_ID[t], bypass: false, mix: 1, params }), true)
  }
  for (const t of ['transient', 'imager', 'crusher'] as const) assert.equal(TEMPO_SYNC_PARAM[INSERT_TYPE_ID[t]], undefined)
})

test('effects pack: delay, chorus and flanger tempo sync, ping-pong and right-channel offset are real native parameters', () => {
  const dsp = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  assert.match(dsp, /7 Delay\s+p0 time ms[^\n]*p3 ping-pong 0\/1/)
  assert.match(dsp, /p4 tempo sync 0\/1/)
  assert.match(dsp, /p6 right-channel time offset %/)
  assert.match(dsp, /case FxType::Delay: delay \(p, L, R, n, rate, heavy, tv\)/)
  assert.match(dsp, /case FxType::Chorus: case FxType::Flanger: modulation \([^)]*tv\)/)
  assert.match(dsp, /const bool sync = p\[5\] >= 0\.5f && tv != nullptr;/, 'chorus / flanger read the tempo map')
  // the TS tables name the same parameters at the same indices
  assert.equal(insertParamIndex('delay', 'sync'), 4)
  assert.equal(insertParamIndex('delay', 'pingpong'), 3)
  assert.equal(insertParamIndex('chorus', 'sync'), 5)
  assert.equal(insertParamIndex('flanger', 'sync'), 5)
  assert.equal(insertParamIndex('chorus', 'note'), 6)
  assert.equal(insertParamIndex('flanger', 'note'), 6)
})

test('effects pack: native source has no allocation, lock or I/O in the audio path and no heavy buffer', () => {
  const src = fs.readFileSync('native/audio-service/src/CreativeFx.h', 'utf8').replace(/\/\/[^\n]*/g, '')
  assert.doesNotMatch(src, /\b(new|malloc|std::vector|std::mutex|std::lock_guard|fopen|std::thread|std::function)\b/)
  const dsp = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  assert.match(dsp, /Phaser = 20, AutoFilter = 21, Transient = 22,\s*Imager = 23, Crusher = 24/)
  assert.match(dsp, /constexpr int kTypeCount = 25;/)
})
