// DAW-C8: insert chain data, pure chain edits, project command (undoable), protocol request, and parity with the native header.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  FACTORY_PRESETS, INSERT_PARAMS, INSERT_TYPES, INSERT_TYPE_ID, MAX_INSERTS, MAX_INSERT_PARAMS, addInsert, applyPreset, chainFormatGrowsOnSave, chainProblem, changeInsert, copyChain,
  defaultParams, fullParams, insertGrowsFormat, insertProblem, insertRequest, minInsertParams, moveInsert, musicChainsGrowFormat, newInsert, presetFileVersion,
  removeInsert, NOTE_VALUE_LABELS, noteBeats, SATURATION_LATENCY_FRAMES, OVERSAMPLE_LATENCY_FRAMES, limiterLatencyFrames, oversampleFactor, canonicalParams, CONV_REVERB_LATENCY_FRAMES, CONV_BUILTIN_IRS, convDecayEnvelope, convIrSeconds, type InsertType, type MusicInsert
} from '../src/shared/audioInserts'
import { HEAVY_INSERT_KINDS, MAX_GRAPH_INSERT_PARAMS, MAX_INSERT_KIND } from '../src/shared/audioGraph'
import { CONV_REVERB_PROTOCOL, PROTOCOL_VERSION, SAT_UTILITY_PROTOCOL, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { applyMusicCommand, commandLabel, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

test('defaults are valid and every type fits the native parameter count', () => {
  const src = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  assert.equal(Number(/constexpr int kParams = (\d+);/.exec(src)![1]), MAX_INSERT_PARAMS, 'MAX_INSERT_PARAMS = native kParams')
  assert.equal(Number(/constexpr int kTypeCount = (\d+);/.exec(src)![1]) - 1, MAX_INSERT_KIND, 'MAX_INSERT_KIND = native kTypeCount - 1')
  assert.equal(MAX_GRAPH_INSERT_PARAMS, MAX_INSERT_PARAMS)
  assert.equal(Math.max(...Object.values(INSERT_TYPE_ID)), MAX_INSERT_KIND)
  for (const t of INSERT_TYPES) {
    assert.equal(insertProblem(newInsert('i1', t)), null, t)
    assert.ok(INSERT_PARAMS[t].length <= MAX_INSERT_PARAMS, t)
    assert.equal(new Set(INSERT_PARAMS[t].map((p) => p.key)).size, INSERT_PARAMS[t].length, `${t}: unique keys`)
    for (const p of INSERT_PARAMS[t]) {
      assert.ok(p.min <= p.def && p.def <= p.max, `${t}.${p.key}`)
      if (p.steps) assert.ok(p.steps.includes(p.def) && p.steps.every((s) => s >= p.min && s <= p.max) && p.stepLabels?.length === p.steps.length, `${t}.${p.key} steps`)
    }
  }
})

test('the 1.6.10 types keep their ids and parameter tables (append-only)', () => {
  const v1 = { eq: [1, 12], highpass: [2, 2], lowpass: [3, 2], compressor: [4, 6], limiter: [5, 3], gate: [6, 6], delay: [7, 4], reverb: [8, 3] } as const
  const v1Keys: Record<string, string> = {
    compressor: 'threshold,ratio,attack,release,knee,makeup', limiter: 'ceiling,release,input', gate: 'threshold,ratio,attack,release,hold,range'
  }
  for (const [t, [id, n]] of Object.entries(v1)) {
    const type = t as keyof typeof v1
    assert.equal(INSERT_TYPE_ID[type], id, `${t} id`)
    assert.equal(minInsertParams(type), n, `${t}: 1.6.10 parameter count`)
    assert.ok(INSERT_PARAMS[type].length >= n, `${t} params only appended`)
    if (v1Keys[t]) assert.equal(INSERT_PARAMS[type].slice(0, n).map((p) => p.key).join(), v1Keys[t], `${t}: 1.6.10 keys keep their order`)
    assert.equal(insertGrowsFormat(newInsert('x', type)), false, `${t} is the 1.6.10 format`)
    assert.equal(newInsert('x', type).params.length, n, `${t}: a new insert stores only the 1.6.10 parameters`)
  }
  assert.deepEqual(INSERT_TYPES.slice(0, 8), ['eq', 'highpass', 'lowpass', 'compressor', 'limiter', 'gate', 'delay', 'reverb'])
})

test('dynamics (3589d): appended params, short 1.6.10 arrays mean defaults, canonical storage', () => {
  const keys = (t: 'compressor' | 'limiter' | 'gate'): string => INSERT_PARAMS[t].map((p) => p.key).join()
  assert.equal(keys('compressor'), 'threshold,ratio,attack,release,knee,makeup,keySource,keyHighPass,detector,stereoMode,oversample')
  assert.equal(keys('limiter'), 'ceiling,release,input,mode,oversample')
  assert.equal(keys('gate'), 'threshold,ratio,attack,release,hold,range,keySource,keyHighPass,lookahead,hysteresis,stereoMode')
  // native defaults: the gate's hysteresis 2 dB is the 1.6.10 hard-coded value
  assert.deepEqual(fullParams('gate', [-50, 20, 1, 100, 50, -80]), [-50, 20, 1, 100, 50, -80, 0, 0, 0, 2, 0])
  // latency-changing and state-resetting choices are not automatable; continuous key filter and hysteresis are
  const auto = (t: 'compressor' | 'limiter' | 'gate', k: string): boolean => INSERT_PARAMS[t].find((p) => p.key === k)?.automatable === true
  assert.equal(auto('gate', 'lookahead'), false)
  assert.equal(auto('limiter', 'mode'), false)
  assert.equal(auto('compressor', 'keySource'), false)
  assert.equal(auto('gate', 'hysteresis'), true)
  assert.equal(auto('compressor', 'keyHighPass'), true)
  // a 1.6.10 compressor (6 values) is valid; 5 values are not
  const old: MusicInsert = { id: 'c', type: 'compressor', bypass: false, mix: 1, params: [-18, 3, 10, 120, 6, 0] }
  assert.equal(insertProblem(old), null)
  assert.match(insertProblem({ ...old, params: old.params.slice(0, 5) }) ?? '', /number of parameters/)
  // editing an old parameter keeps the short form (the file stays readable by 1.6.10)
  const e = changeInsert([old], 'c', { params: { 0: -24 } })
  assert.ok(e.ok && e.chain[0].params.length === 6 && !insertGrowsFormat(e.chain[0]))
  // setting an appended one stores up to it; setting it back to its default shrinks it again
  const rms = changeInsert([old], 'c', { params: { 8: 1 } })
  assert.ok(rms.ok)
  if (rms.ok) {
    assert.deepEqual(rms.chain[0].params, [-18, 3, 10, 120, 6, 0, 0, 0, 1])
    assert.equal(insertGrowsFormat(rms.chain[0]), true)
    const back = changeInsert(rms.chain, 'c', { params: { 8: 0 } })
    assert.ok(back.ok && back.chain[0].params.length === 6, 'back to defaults = the 1.6.10 form')
  }
  // choices and ranges of the appended params
  const g = newInsert('g', 'gate')
  for (const [k, v] of [[8, 0.5], [8, 10], [9, 0], [9, 12], [7, 500], [6, 1]] as const) assert.ok(changeInsert([g], 'g', { params: { [k]: v } }).ok, `gate p${k}=${v}`)
  for (const [k, v] of [[8, 3], [8, 11], [9, 13], [7, 501], [6, 0.5]] as const) assert.ok(!changeInsert([g], 'g', { params: { [k]: v } }).ok, `gate p${k}=${v} refused`)
  assert.ok(!changeInsert([newInsert('l', 'limiter')], 'l', { params: { 3: 2 } }).ok, 'limiter mode is a choice')
  // the request carries the short form; native fills the defaults (Main.cpp parseInsert -> defaultParams)
  assert.equal(insertRequest('t', 0, old).params.length, 6)
})

test('parametricEq: 29 automatable params (+ appended stereo mode), choices refused off their steps, out of range refused', () => {
  const spec = INSERT_PARAMS.parametricEq
  assert.equal(spec.length, 30)
  assert.equal(INSERT_TYPE_ID.parametricEq, 9)
  assert.ok(spec.slice(0, 29).every((p) => p.automatable), 'every 1.6.11 parameter is marked automatable for 3589g')
  assert.equal(spec[29].key, 'stereoMode')
  const ins = newInsert('p1', 'parametricEq')
  assert.equal(insertProblem(ins), null)
  assert.equal(insertGrowsFormat(ins), true)
  const key = (k: string): number => spec.findIndex((p) => p.key === k)
  for (const [k, v] of [['b1shape', 4], ['b3gain', -24], ['b6q', 18], ['hpslope', 48], ['lpslope', 6], ['hpfreq', 10], ['lpfreq', 22000], ['output', 24]] as const) {
    const r = changeInsert([ins], 'p1', { params: { [key(k)]: v } })
    assert.ok(r.ok, `${k}=${v} accepted`)
  }
  for (const [k, v] of [['b1shape', 2.5], ['b1shape', 5], ['hpslope', 30], ['hpslope', 3], ['b2gain', 24.5], ['b2freq', 19], ['b4q', 0.05], ['output', -25]] as const) {
    assert.ok(!changeInsert([ins], 'p1', { params: { [key(k)]: v } }).ok, `${k}=${v} refused`)
  }
  assert.match(insertProblem({ ...ins, params: ins.params.map((v, i) => (i === key('lpslope') ? 7 : v)) }) ?? '', /choices/)
  assert.ok(insertProblem({ ...ins, params: ins.params.slice(0, 28) }), 'too few params refused')
  // a chain with it validates, and its request needs protocol 23 (an older service would refuse kind 9)
  assert.equal(chainProblem([newInsert('e', 'eq'), ins]), null)
  const req = { ...insertRequest('t1', 0, ins), id: 1 }
  assert.ok(validateRequest(req).ok, JSON.stringify(validateRequest(req)))
  assert.equal(req.kind, 9)
  assert.equal(req.params.length, 29)
  assert.equal(requiredVersion('setInsert', req as unknown as Record<string, unknown>), 23)
  assert.equal(requiredVersion('setInsert', { ...insertRequest('t1', 0, newInsert('e', 'eq')), id: 1 } as unknown as Record<string, unknown>), 5, 'old kinds keep protocol 5')
  assert.ok(!validateRequest({ ...req, kind: 25 }).ok)
  assert.ok(!validateRequest({ ...req, params: new Array(33).fill(0) }).ok)
})

test('format growth: backup before the first save that writes a parametricEq', () => {
  const v1 = { version: 1, tracks: [{ id: 't1', inserts: [newInsert('e', 'eq')] }], master: { inserts: [newInsert('l', 'limiter')] } }
  const grown = { ...v1, master: { inserts: [newInsert('p', 'parametricEq')] } }
  assert.equal(musicChainsGrowFormat(v1), false)
  assert.equal(musicChainsGrowFormat(grown), true)
  assert.equal(musicChainsGrowFormat({ ...v1, tracks: [{ id: 't1', inserts: [{ ...newInsert('r', 'reverb'), params: [0.5, 0.5, 1, 20] }] }] }), true, 'appended params grow the format')
  assert.equal(chainFormatGrowsOnSave(v1, grown), true, 'first save that adds it: back up')
  assert.equal(chainFormatGrowsOnSave(grown, grown), false, 'already grown on disk: no extra backup')
  assert.equal(chainFormatGrowsOnSave(v1, v1), false, 'unchanged format: no backup')
  assert.equal(chainFormatGrowsOnSave(undefined, v1), false)
  assert.equal(presetFileVersion(FACTORY_PRESETS.find((p) => p.type === 'eq')!), 1)
  assert.equal(presetFileVersion(FACTORY_PRESETS.find((p) => p.type === 'parametricEq')!), 2)
})

test('every insert type and every factory preset is valid for the add menu (the editor covers all of them)', () => {
  for (const t of INSERT_TYPES) assert.equal(insertProblem(newInsert('x', t)), null, t)
  for (const p of FACTORY_PRESETS) assert.equal(insertProblem(applyPreset('x', p)), null, p.name)
})

test('delay/reverb appended params, chorus and flanger (12, 13), note values', () => {
  const keys = (t: InsertType): string => INSERT_PARAMS[t].map((p) => p.key).join()
  assert.equal(keys('delay'), 'time,feedback,damping,pingpong,sync,note,offset')
  assert.equal(keys('reverb'), 'size,damping,width,predelay,decay,lowcut,highcut,early')
  assert.equal(keys('chorus'), 'rate,depth,delay,voices,spread,sync,note')
  assert.equal(keys('flanger'), 'rate,depth,delay,feedback,spread,sync,note')
  assert.deepEqual([INSERT_TYPE_ID.chorus, INSERT_TYPE_ID.flanger], [12, 13])
  // 1/8 = 0.5 beats (250 ms at 120 BPM), 1/8 dotted, 1/4 triplet, 1/1, 1/32 triplet
  assert.deepEqual([9, 10, 8, 0, 17].map(noteBeats), [0.5, 0.75, 2 / 3, 4, 1 / 12])
  assert.equal(NOTE_VALUE_LABELS[9], '1/8')
  assert.equal(NOTE_VALUE_LABELS[10], '1/8 dotted')
  // the 1.6.10 delay/reverb stay the 1.6.10 form; setting an appended param grows it, back to default shrinks it
  const d = newInsert('d', 'delay')
  assert.deepEqual(d.params, [350, 0.35, 6000, 0])
  const synced = changeInsert([d], 'd', { params: { 4: 1 } })
  assert.ok(synced.ok && synced.chain[0].params.length === 5 && insertGrowsFormat(synced.chain[0]))
  assert.ok(!changeInsert([d], 'd', { params: { 5: 9.5 } }).ok, 'note value is a choice')
  assert.ok(!changeInsert([newInsert('r', 'reverb')], 'r', { params: { 3: 201 } }).ok, 'pre-delay above 200 ms refused')
  // new types: full table stored; their requests validate
  for (const t of ['chorus', 'flanger'] as const) {
    const ins = newInsert('m', t)
    assert.equal(ins.params.length, 7)
    assert.equal(insertGrowsFormat(ins), true)
    const req = { ...insertRequest('t1', 0, ins), id: 1 }
    assert.ok(validateRequest(req).ok, JSON.stringify(validateRequest(req)))
  }
  assert.ok(!changeInsert([newInsert('c', 'chorus')], 'c', { params: { 3: 5 } }).ok, 'chorus voices 1..4')
  assert.ok(!changeInsert([newInsert('f', 'flanger')], 'f', { params: { 3: 0.96 } }).ok, 'flanger feedback within +-0.95')
  // wire ids above the table are refused in requests
  assert.ok(!validateRequest({ ...insertRequest('t1', 0, newInsert('e', 'eq')), id: 1, kind: 25 }).ok)
  assert.equal(HEAVY_INSERT_KINDS.includes(12) && HEAVY_INSERT_KINDS.includes(13), true)
  // presets of this task: version 2, valid
  for (const id of ['factory.dlyslap16', 'factory.dlyquarter', 'factory.dlypingpong8d', 'factory.rvbroom', 'factory.rvbplate', 'factory.rvbhall', 'factory.vocalchorus', 'factory.jetflanger']) {
    const p = FACTORY_PRESETS.find((x) => x.id === id)
    assert.ok(p, id)
    assert.equal(presetFileVersion(p!), 2, id)
    assert.equal(insertProblem(applyPreset('x', p!)), null, id)
  }
})

test('compressor / limiter oversampling: appended choice, 1x default, latency mirror of native latencyFor', () => {
  const keys = (t: InsertType): string => INSERT_PARAMS[t].map((p) => p.key).join()
  assert.equal(keys('compressor'), 'threshold,ratio,attack,release,knee,makeup,keySource,keyHighPass,detector,stereoMode,oversample')
  assert.equal(keys('limiter'), 'ceiling,release,input,mode,oversample')
  for (const t of ['compressor', 'limiter', 'saturation'] as const) {
    const os = INSERT_PARAMS[t].find((p) => p.key === 'oversample')!
    assert.deepEqual(os.steps, [1, 2, 4, 8], t)
    assert.deepEqual(os.stepLabels, ['1x', '2x', '4x', '8x'], t)
    assert.equal(os.automatable, undefined, `${t}: a latency choice is not automatable`)
    assert.equal(os.def, t === 'saturation' ? 2 : 1, t)
  }
  // a new compressor / limiter is stored in the short 1.6.10 form: the 1x default never grows a saved file
  assert.equal(newInsert('c', 'compressor').params.length, 6)
  assert.equal(newInsert('l', 'limiter').params.length, 3)
  assert.equal(insertGrowsFormat(newInsert('l', 'limiter')), false)
  const l8 = { ...newInsert('l', 'limiter'), params: canonicalParams('limiter', [...defaultParams('limiter').slice(0, 4), 8]) }
  assert.deepEqual(l8.params, [-1, 80, 0, 0, 8])
  assert.equal(insertGrowsFormat(l8), true)
  assert.equal(insertProblem(l8), null)
  // native oversampleFactorFrom: saved 0 (no parameter) = 1x, values in between round down
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5, 8].map(oversampleFactor), [1, 1, 1, 2, 4, 4, 4, 8])
  assert.equal(SATURATION_LATENCY_FRAMES, OVERSAMPLE_LATENCY_FRAMES)
  // the frames mm-dsp-test measured at 48 kHz (oversample_test.h), and the 44.1 / 96 kHz cases it checks
  assert.deepEqual([1, 2, 4, 8].map((f) => limiterLatencyFrames(48000, false, f)), [72, 116, 123, 126])
  assert.deepEqual([1, 2, 4, 8].map((f) => limiterLatencyFrames(48000, true, f)), [96, 128, 123, 126])
  assert.equal(limiterLatencyFrames(44100, true, 2), 44 + 66 + 12)
  assert.equal(limiterLatencyFrames(96000, true, 2), 44 + 144)
  assert.equal(limiterLatencyFrames(48000, true, undefined), 96)
  // the native header documents the appended parameters
  const dsp = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  assert.match(dsp, /p10 oversampling 1 \/ 2 \/ 4 \/ 8/)
  assert.match(dsp, /p4 oversampling 1 \/ 2 \/ 4 \/ 8/)
})

test('saturation (10) and utility (11): tables, protocol 25, latency, presets', () => {
  const keys = (t: InsertType): string => INSERT_PARAMS[t].map((p) => p.key).join()
  assert.equal(keys('saturation'), 'mode,drive,tone,output,autoGain,oversample')
  assert.equal(keys('utility'), 'gain,balance,width,invertL,invertR,mono,swap,dcFilter')
  assert.deepEqual([INSERT_TYPE_ID.saturation, INSERT_TYPE_ID.utility], [10, 11])
  assert.deepEqual(SATURATION_LATENCY_FRAMES, { 1: 0, 2: 43, 4: 50, 8: 53 })
  // every oversampling choice has a latency (the native mm-dsp-test measures each one)
  const os = INSERT_PARAMS.saturation.find((p) => p.key === 'oversample')!
  assert.deepEqual(os.steps, [1, 2, 4, 8])
  for (const f of os.steps!) assert.ok(f in SATURATION_LATENCY_FRAMES)
  for (const t of ['saturation', 'utility'] as const) {
    const ins = newInsert('s', t)
    assert.equal(ins.params.length, INSERT_PARAMS[t].length)
    assert.equal(insertGrowsFormat(ins), true)
    const req = { ...insertRequest('t1', 0, ins), id: 1 }
    assert.ok(validateRequest(req).ok, JSON.stringify(validateRequest(req)))
    // field-level: only a request using kinds 10 / 11 needs protocol 25
    assert.equal(requiredVersion('setInsert', req), SAT_UTILITY_PROTOCOL)
  }
  assert.equal(SAT_UTILITY_PROTOCOL, 25)
  assert.ok(requiredVersion('setInsert', { ...insertRequest('t1', 0, newInsert('c', 'chorus')), id: 1 }) < SAT_UTILITY_PROTOCOL)
  // choices are steps: 3x oversampling, mode 4 and a half-on switch are refused; ranges are checked, never clamped
  const sat = newInsert('s', 'saturation')
  assert.ok(!changeInsert([sat], 's', { params: { 5: 3 } }).ok, 'oversampling 1 / 2 / 4 only')
  assert.ok(!changeInsert([sat], 's', { params: { 0: 4 } }).ok, 'four modes')
  assert.ok(!changeInsert([sat], 's', { params: { 1: 37 } }).ok, 'drive up to 36 dB')
  const ut = newInsert('u', 'utility')
  assert.deepEqual(ut.params, [0, 0, 100, 0, 0, 0, 0, 0])
  assert.ok(changeInsert([ut], 'u', { params: { 0: -100 } }).ok, '-100 dB (silence) allowed')
  assert.ok(!changeInsert([ut], 'u', { params: { 2: 201 } }).ok, 'width up to 200 %')
  assert.ok(!changeInsert([ut], 'u', { params: { 5: 0.5 } }).ok, 'mono is a switch')
  for (const id of ['factory.satwarmth', 'factory.sattapeglue', 'factory.satguitar', 'factory.utilmonocheck', 'factory.utilwide150']) {
    const p = FACTORY_PRESETS.find((x) => x.id === id)
    assert.ok(p, id)
    assert.equal(presetFileVersion(p!), 2, id)
    assert.equal(insertProblem(applyPreset('x', p!)), null, id)
  }
})

test('convolution reverb: kind 14 needs protocol 27, latency mirrors native kLat, IR-building params are not automatable', () => {
  assert.equal(INSERT_TYPE_ID.convReverb, 14)
  const conv = fs.readFileSync('native/audio-service/src/Convolver.h', 'utf8')
  assert.equal(Number(/constexpr int kLat = (\d+);/.exec(conv)![1]), CONV_REVERB_LATENCY_FRAMES)
  const main = fs.readFileSync('native/audio-service/src/Main.cpp', 'utf8')
  assert.ok(Number(/constexpr int kProtocolVersion = (\d+);/.exec(main)![1]) >= CONV_REVERB_PROTOCOL, 'native protocol has kind 14')
  assert.equal(Number(/constexpr int kProtocolVersion = (\d+);/.exec(main)![1]), PROTOCOL_VERSION, 'native and shared protocol versions agree')
  const ins = newInsert('c', 'convReverb')
  assert.equal(requiredVersion('setInsert', insertRequest('t', 0, ins) as unknown as Record<string, unknown>), CONV_REVERB_PROTOCOL)
  const r = validateRequest({ ...insertRequest('t', 0, ins), id: 1 })
  assert.ok(r.ok, JSON.stringify(r))
  const auto = new Map(INSERT_PARAMS.convReverb.map((p) => [p.key, !!p.automatable]))
  for (const k of ['ir', 'trim', 'source']) assert.equal(auto.get(k), false, `${k} builds the IR: not automatable`)
  for (const k of ['predelay', 'width', 'lowcut', 'highcut', 'output']) assert.equal(auto.get(k), true, `${k} automatable`)
  assert.ok(insertGrowsFormat(ins), 'a convolution reverb grows the 1.6.10 format (backup before the first save)')
  assert.ok(!changeInsert([ins], 'c', { params: { 0: 6 } }).ok, 'six built-in IRs')
  assert.ok(!changeInsert([ins], 'c', { params: { 2: 5 } }).ok, 'decay trim keeps at least 10 %')
  // the editor's decay drawing mirrors the native built-in IR recipes
  const irSrc = fs.readFileSync('native/audio-service/src/ConvIr.h', 'utf8')
  const names = ['SmallRoom', 'StudioRoom', 'ConcertHall', 'Cathedral', 'Plate', 'Spring']
  assert.equal(CONV_BUILTIN_IRS.length, names.length)
  assert.equal(Number(/kBuiltinIrCount = (\d+);/.exec(irSrc)![1]), names.length)
  names.forEach((n, i) => {
    const m = new RegExp(`case BuiltinIr::${n}:\\s*return \\{ ([\\d.]+), [\\d.]+, \\d+, ([\\d.]+),`).exec(irSrc)
    assert.ok(m, n)
    assert.equal(Number(m![1]), CONV_BUILTIN_IRS[i]!.rt60, `${n} rt60`)
    assert.equal(Number(m![2]), CONV_BUILTIN_IRS[i]!.earlyEnd, `${n} early reflections`)
  })
  assert.ok(/std::min \(12\.0, r\.rt60 \* 1\.15 \+ r\.earlyEnd \+ 0\.05\)/.test(irSrc), 'IR length formula unchanged')
  const env = convDecayEnvelope(20, 2, 50)
  assert.ok(Math.abs(env.seconds - convIrSeconds(2) / 2) < 1e-9 && env.rt60 === 2.6)
  assert.deepEqual(env.points.slice(0, 3), [{ t: 0, db: -60 }, { t: 0.02, db: -60 }, { t: 0.02, db: 0 }])
  assert.equal(env.points[env.points.length - 1]!.db, -60)
  const convPresets = FACTORY_PRESETS.filter((p) => p.type === 'convReverb')
  assert.ok(convPresets.length >= 6, 'factory presets for every built-in IR')
  assert.deepEqual([...new Set(convPresets.map((p) => p.params[0]))].sort(), [0, 1, 2, 3, 4, 5])
  for (const p of convPresets) {
    assert.equal(presetFileVersion(p), 2, p.name)
    assert.equal(insertProblem(applyPreset('x', p)), null, p.name)
  }
})

test('type ids and default parameters match native/audio-service/src/Dsp.h', () => {
  const src = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  const enumLine = /enum class FxType[^{]*\{([^}]*)\}/.exec(src)![1]
  for (const t of INSERT_TYPES) {
    const name = { eq: 'Eq', highpass: 'HighPass', lowpass: 'LowPass', compressor: 'Compressor', limiter: 'Limiter', gate: 'Gate', delay: 'Delay', reverb: 'Reverb', parametricEq: 'ParametricEq', chorus: 'Chorus', flanger: 'Flanger', saturation: 'Saturation', utility: 'Utility', convReverb: 'ConvReverb', deEsser: 'DeEsser', multiband: 'Multiband', hardware: 'Hardware', amp: 'Amp', cabinet: 'Cabinet', phaser: 'Phaser', autoFilter: 'AutoFilter', transient: 'Transient', imager: 'Imager', crusher: 'Crusher' }[t]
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
  assert.equal(FACTORY_PRESETS.length, 62)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'amp' || p.type === 'cabinet').length, 7)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'multiband').length, 3)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'parametricEq').length, 6)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'convReverb').length, 6)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'chorus' || p.type === 'flanger').length, 2)
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'saturation' || p.type === 'utility').length, 5)
  const names = new Set(FACTORY_PRESETS.map((p) => p.name))
  const ids = new Set(FACTORY_PRESETS.map((p) => p.id))
  assert.equal(FACTORY_PRESETS.filter((p) => p.type === 'deEsser').length, 3)
  assert.equal(names.size, 62)
  assert.equal(ids.size, 62)
  for (const id of ['factory.vocalleveler', 'factory.drumbusglue', 'factory.basseven', 'factory.drumgate', 'factory.mastertp', 'factory.streamtp']) {
    const p = FACTORY_PRESETS.find((x) => x.id === id)
    assert.ok(p && presetFileVersion(p) === 2, `${id}: version 2 preset (appended parameters)`)
  }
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
