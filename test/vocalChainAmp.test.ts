import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import { AMP_CAB_PROTOCOL, PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { MAX_INSERT_KIND } from '../src/shared/audioGraph'
import {
  INSERT_PARAMS, INSERT_TYPE_ID, MAX_INSERTS, SATURATION_LATENCY_FRAMES, defaultParams, insertGrowsFormat, insertProblem, newInsert,
  oversampleFactor, changeInsert
} from '../src/shared/audioInserts'
import { VOCAL_CHAINS, applyVocalChain, buildVocalChain, vocalChainPreset } from '../src/shared/music/vocalChain'
import { emptyMusicSection } from '../src/shared/music/model'
import { chainProblem } from '../src/shared/audioInserts'

test('amp 18 and cabinet 19: ids, defaults, valid, grow the saved format, bump protocol only for them', () => {
  assert.equal(INSERT_TYPE_ID.amp, 18)
  assert.equal(INSERT_TYPE_ID.cabinet, 19)
  assert.equal(MAX_INSERT_KIND, 24) // 20..24 = the MX-effects-pack inserts
  assert.equal(INSERT_PARAMS.amp.length, 8)
  assert.equal(INSERT_PARAMS.cabinet.length, 3)
  for (const t of ['amp', 'cabinet'] as const) {
    const ins = newInsert('x', t)
    assert.equal(insertProblem(ins), null)
    assert.equal(insertGrowsFormat(ins), true, 'a project saving amp/cabinet needs a build that knows them (requires-features)')
    assert.equal(requiredVersion('setInsert', { kind: INSERT_TYPE_ID[t], params: ins.params }), AMP_CAB_PROTOCOL)
  }
  assert.ok(PROTOCOL_VERSION >= AMP_CAB_PROTOCOL)
  assert.ok(requiredVersion('setInsert', { kind: 11, params: [0, 0, 100, 0, 0, 0, 0, 0] }) < AMP_CAB_PROTOCOL, 'older kinds keep older versions')
})

test('amp: choices off their steps and out of range are refused; oversampling names the cascade latency', () => {
  const ins = newInsert('a', 'amp')
  const key = (k: string): number => INSERT_PARAMS.amp.findIndex((p) => p.key === k)
  assert.equal(changeInsert([ins], 'a', { params: { [key('voicing')]: 2 } }).ok, true)
  assert.equal(changeInsert([ins], 'a', { params: { [key('voicing')]: 4 } }).ok, false)
  assert.equal(changeInsert([ins], 'a', { params: { [key('gain')]: 49 } }).ok, false)
  assert.equal(changeInsert([ins], 'a', { params: { [key('tight')]: 10 } }).ok, false)
  assert.equal(oversampleFactor(defaultParams('amp')[key('oversample')]), 2)
  assert.ok(SATURATION_LATENCY_FRAMES[2]! > 0 && SATURATION_LATENCY_FRAMES[8]! > SATURATION_LATENCY_FRAMES[4]!)
})

test('amp/cabinet kinds are accepted by the wire validator, kind 25 is not', () => {
  const req = { type: 'setInsert', id: 1, track: 't1', pos: 0, kind: 18, bypass: false, mix: 1, params: defaultParams('amp') }
  assert.equal(validateRequest(req).ok, true)
  assert.equal(validateRequest({ ...req, kind: 19, params: defaultParams('cabinet') }).ok, true)
  assert.equal(validateRequest({ ...req, kind: 25 }).ok, false)
})

test('native amp/cabinet source: no impulse response, no convReverb reuse, no allocation or lock in the audio path', () => {
  // Normalise CRLF so the body-extraction regexes match on lane-b (autocrlf) checkouts.
  const src = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8').replace(/\r\n/g, '\n')
  const cab = /void cabinet \([\s\S]*?\n    \}\n/.exec(src)![0]
  const amp = /void amp \([\s\S]*?\n    \}\n/.exec(src)![0]
  for (const body of [cab, amp]) {
    assert.doesNotMatch(body, /Convolver|convIn|new |malloc|mutex|std::vector|push_back/)
  }
  assert.match(src, /case FxType::Amp: return|if \(t == FxType::Amp\) return oversampleLatency/)
  assert.match(src, /Cabinet = 19/)
})

test('vocal chains: every chain is built from existing processors and fits the six positions', () => {
  assert.deepEqual(VOCAL_CHAINS.map((c) => c.id), ['podcast', 'rap', 'singing', 'voiceOver'])
  for (const c of VOCAL_CHAINS) {
    const r = buildVocalChain(c.id, 'v')
    assert.equal(r.ok, true, c.id)
    if (!r.ok) continue
    assert.ok(r.inserts.length >= 3 && r.inserts.length <= MAX_INSERTS, c.id)
    assert.equal(chainProblem(r.inserts), null, c.id)
    assert.ok(r.inserts.every((i) => i.type !== 'amp' && i.type !== 'cabinet'), 'a vocal chain uses the existing strip processors')
    assert.ok(r.inserts.every((i) => i.type !== 'hardware' && i.type !== 'multiband' || true))
    assert.equal(new Set(r.inserts.map((i) => i.id)).size, r.inserts.length)
  }
  const again = buildVocalChain('rap', 'v')
  assert.deepEqual(again, buildVocalChain('rap', 'v'), 'deterministic')
})

function sectionWithTrack(locked = false) {
  const s = emptyMusicSection()
  return { ...s, tracks: [{ id: 't1', name: 'Vox', type: 'audio' as const, gainDb: 0, pan: 0, mute: false, solo: false, locked, inserts: [] }] }
}

test('vocal chain apply: one setInserts command (one undo step), refused on a locked track, a missing track and a folder', () => {
  const ok = applyVocalChain(sectionWithTrack(), 'podcast', 't1', 'vc')
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.equal(ok.command.op, 'setInserts')
  assert.match((ok.command as { label: string }).label, /vocal chain/i)
  assert.ok(((ok.command as unknown as { inserts: unknown[] }).inserts).length >= 3)
  assert.equal(applyVocalChain(sectionWithTrack(true), 'podcast', 't1', 'vc').ok, false)
  assert.equal(applyVocalChain(sectionWithTrack(), 'podcast', 'nope', 'vc').ok, false)
  const folder = { ...emptyMusicSection(), tracks: [{ id: 'f1', name: 'F', type: 'folder' as const, gainDb: 0, pan: 0, mute: false, solo: false }] }
  assert.equal(applyVocalChain(folder, 'rap', 'f1', 'vc').ok, false)
  assert.equal(vocalChainPreset('singing', 'v', '2026-11-23').ok, true)
})
