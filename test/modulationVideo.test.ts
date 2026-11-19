import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { MOD_NOTICE, type Modulator } from '../src/shared/music/modulation'
import { defaultSync } from '../src/shared/music/timebase'
import {
  groupValue, prepareVisualModulation, putVisualBinding, readVisualModulation, removeVisualBinding, setVisualModulation, visualBindingKey, visualFromNorm, visualModulationProblem, visualToNorm,
  VISUAL_MOD_CAPS, VISUAL_MOD_NOTICE, VISUAL_PROPS, VISUAL_PROP_IDS, type VisualModBinding
} from '../src/shared/music/visualModulation'

const SR = 48000
const FPS25 = { num: 25, den: 1 }
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const near = (a: number | undefined, b: number, eps = 1e-9, m = ''): void => assert.ok(a !== undefined && Math.abs(a - b) <= eps, `${m} ${a} vs ${b}`)

/** One track, a 4 s loop (song end 4 s + 2 s tail = 288000 samples); 120 bpm 4/4 at 48 kHz (1 beat = 24000 samples = 12.5 frames at 25 fps). */
function song(mods: Modulator[], visual: unknown): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 4 * SR, enabled: true } })
  s = must(s, { op: 'setModulation', modulators: mods })
  return { ...s, visualModulation: visual } as MusicSection
}
const step: Modulator = { id: 'st', name: 'Steps', kind: 'step', bipolar: false, steps: [0, 1], stepBeats: 1, targets: [] }
const lfo: Modulator = { id: 'lf', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 1, targets: [] }
const bind = (modulator: string, prop: VisualModBinding['prop'], depth: number, extra: Partial<VisualModBinding> = {}): VisualModBinding => ({ modulator, layer: 'v1', prop, depth, ...extra })

test('validation: props, depth, range, duplicates, caps; unreadable lists read as none', () => {
  assert.equal(visualModulationProblem([bind('st', 'opacity', -1), bind('st', 'scale', 0.5)]), null)
  assert.match(visualModulationProblem({})!, /must be a list/)
  assert.match(visualModulationProblem([bind('st', 'volume' as never, 1)])!, /not modulatable/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1.5)])!, /depth/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1, { min: 0.8, max: 0.2 })])!, /min is above max/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1, { base: 2 })])!, /0\.\.1/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1, { layer: '../x' })])!, /layer id/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1, { curve: 'wild' as never })])!, /curve/)
  assert.match(visualModulationProblem([bind('st', 'opacity', 1), bind('st', 'opacity', -1)])!, /already drives/)
  assert.match(visualModulationProblem(Array.from({ length: VISUAL_MOD_CAPS.bindings + 1 }, (_, i) => bind('st', 'opacity', 0, { layer: `l${i}` })))!, /at most/)
  const bad = song([step], [bind('st', 'opacity', 7)])
  assert.deepEqual(readVisualModulation(bad), [])
  assert.equal(prepareVisualModulation(bad, FPS25, defaultSync()).active, false)
  // the unreadable data stays in the section untouched
  assert.deepEqual((bad as Record<string, unknown>).visualModulation, [bind('st', 'opacity', 7)])
})

test('norm <-> units round-trip for every property; neutral values sit inside their ranges', () => {
  for (const p of VISUAL_PROP_IDS) {
    const r = VISUAL_PROPS[p]
    near(visualFromNorm(p, 0), r.min); near(visualFromNorm(p, 1), r.max)
    near(visualFromNorm(p, visualToNorm(p, r.neutral)), r.neutral, 1e-12, p)
    assert.ok(r.neutral >= r.min && r.neutral <= r.max, p)
  }
})

test('step modulator drives opacity on the beat grid, read through the transport clock', () => {
  const s = song([step], [bind('st', 'opacity', -1)])
  const v = prepareVisualModulation(s, FPS25, defaultSync())
  assert.equal(v.active, true)
  assert.deepEqual(v.report.bindings, {})
  near(v.at(0).get('v1')!.opacity, 1, 1e-12, 'beat 0 step 0')
  near(v.at(12).get('v1')!.opacity, 1, 1e-12, 'frame 12 = 23040 samples, still beat 0')
  near(v.at(13).get('v1')!.opacity, 0, 1e-12, 'frame 13 = 24960 samples, beat 1 step 1')
  // a video offset of one beat moves the picture onto step 1 at frame 0
  const off = prepareVisualModulation(s, FPS25, { ...defaultSync(), videoOffsetSamples: 24000 })
  near(off.at(0).get('v1')!.opacity, 0, 1e-12, 'offset frame 0')
})

test('frame 25 sits on beat 2 exactly -> step 0 (opacity 1)', () => {
  const v = prepareVisualModulation(song([step], [bind('st', 'opacity', -1)]), FPS25, defaultSync())
  near(v.at(25).get('v1')!.opacity, 1, 1e-12)
})

test('LFO in Hz moves scale around its neutral; bindings on one setting add and clamp to the tightest min/max', () => {
  const fps4 = { num: 4, den: 1 }
  const v = prepareVisualModulation(song([lfo], [bind('lf', 'scale', 0.2)]), fps4, defaultSync())
  const n1 = visualToNorm('scale', 1)
  // frame 0: unipolar 0 -> bipolar -1 -> neutral - 0.2 of the range
  near(v.at(0).get('v1')!.scale, visualFromNorm('scale', n1 - 0.2), 1e-12)
  near(v.at(2).get('v1')!.scale, visualFromNorm('scale', n1 + 0.2), 1e-12, 'half a cycle: +1')
  // a deeper swing below the range clamps at the minimum (0.1x)
  near(prepareVisualModulation(song([lfo], [bind('lf', 'scale', 0.5)]), fps4, defaultSync()).at(0).get('v1')!.scale, 0.1, 1e-12)
  const two = prepareVisualModulation(song([lfo, step], [bind('lf', 'brightness', 0.5, { max: 0.8 }), bind('st', 'brightness', 0.5)]), fps4, defaultSync())
  // frame 2 (0.5 s = beat 1): lfo +1, step 1 -> 0.5 + 0.5 + 0.5 = 1.5 -> clamped to 0.8
  near(two.at(2).get('v1')!.brightness, visualFromNorm('brightness', 0.8), 1e-12)
})

test('L9: a NaN driver value never reaches a property (finite, inside the range)', () => {
  // Validation keeps NaN out of stored data; the combine step guards itself anyway (a source can still put out NaN).
  const nan = { out: () => Number.NaN, edges: [], period: Infinity }
  const one = { out: () => 1, edges: [], period: Infinity }
  for (const prop of ['scale', 'opacity'] as const) {
    const alone = groupValue({ layer: 'v1', prop, drivers: [{ b: bind('x', prop, 0.5), src: nan }] }, 0)
    near(alone, VISUAL_PROPS[prop].neutral, 1e-12, `${prop}: NaN alone -> neutral`)
    const mixed = groupValue({ layer: 'v1', prop, drivers: [{ b: bind('x', prop, 0.5), src: nan }, { b: bind('y', prop, 0.2), src: one }] }, 0)
    assert.ok(Number.isFinite(mixed) && mixed >= VISUAL_PROPS[prop].min && mixed <= VISUAL_PROPS[prop].max, `${prop} ${mixed}`)
  }
})

test('past the song end the last value holds (same baked range as the audio lanes)', () => {
  const v = prepareVisualModulation(song([step], [bind('st', 'opacity', -1)]), FPS25, defaultSync())
  // end = 288000 samples = beat 12 (step 0): frame 150 and any later frame read the same
  near(v.at(150).get('v1')!.opacity, 1)
  near(v.at(100000).get('v1')!.opacity, 1)
})

test('notices: missing modulator, follower, switched off, empty song; other bindings still play', () => {
  const follower: Modulator = { id: 'fo', name: 'Follow', kind: 'follower', bipolar: false, source: { track: 'sy' }, targets: [] }
  const off: Modulator = { ...lfo, id: 'of', enabled: false }
  const list = [bind('gone', 'opacity', 1), bind('fo', 'opacity', 1), bind('of', 'opacity', 1), bind('st', 'rotation', 1, { layer: 'output' })]
  const v = prepareVisualModulation(song([step, follower, off], list), FPS25, defaultSync())
  assert.equal(v.report.bindings[visualBindingKey(list[0])], VISUAL_MOD_NOTICE.modulatorGone)
  assert.equal(v.report.bindings[visualBindingKey(list[1])], VISUAL_MOD_NOTICE.followerVisual)
  assert.equal(v.report.bindings[visualBindingKey(list[2])], MOD_NOTICE.off)
  assert.equal(v.at(13).has('v1'), false)
  near(v.at(13).get('output')!.rotation, 180, 1e-12, 'step 1, depth 1 from neutral 0 deg (norm 0.5) clamps to 180')
  // an empty song has nothing to follow
  let empty = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  empty = must(empty, { op: 'setModulation', modulators: [step] })
  const e = prepareVisualModulation({ ...empty, visualModulation: [bind('st', 'opacity', 1)] } as MusicSection, FPS25, defaultSync())
  assert.equal(e.active, false)
  assert.equal(e.report.bindings[visualBindingKey(bind('st', 'opacity', 1))], VISUAL_MOD_NOTICE.noSong)
})

test('the stored list survives later music commands (additive field, kept as written)', () => {
  const list = [bind('st', 'opacity', -1)]
  const s = must(song([step], list), { op: 'addTrack', id: 'dr', name: 'Drums' })
  assert.deepEqual((s as Record<string, unknown>).visualModulation, list)
  assert.deepEqual(readVisualModulation(s), list)
})

test('setVisualModulation: one validated command, named undo step, empty list removes the key, unknown data kept', () => {
  const s0 = song([step], undefined)
  assert.deepEqual(readVisualModulation(s0), [])
  const b1 = { ...bind('st', 'opacity', -1), future: { x: 1 } }
  const add = putVisualBinding(s0, b1)
  assert.equal(add.op, 'setVisualModulation')
  assert.equal(commandLabel(add), 'Modulate picture')
  const s1 = must(s0, add)
  assert.deepEqual(readVisualModulation(s1), [b1], 'unknown field kept')
  // same modulator + layer + setting replaces, not duplicates
  const change = putVisualBinding(s1, bind('st', 'opacity', 0.5))
  assert.equal(commandLabel(change), 'Change picture modulation')
  const s2 = must(s1, change)
  assert.equal(readVisualModulation(s2).length, 1)
  assert.equal(readVisualModulation(s2)[0].depth, 0.5)
  // invalid list refused, section unchanged
  const bad = applyMusicCommand(s2, setVisualModulation([bind('st', 'opacity', 3)], 'x'))
  assert.equal(bad.ok, false)
  assert.match((bad as { reason: string }).reason, /depth/)
  // removing the last binding removes the key
  const s3 = must(s2, removeVisualBinding(s2, visualBindingKey(bind('st', 'opacity', 0))))
  assert.equal(Object.prototype.hasOwnProperty.call(s3, 'visualModulation'), false)
  assert.equal(commandLabel({ op: 'setVisualModulation', bindings: [] }), 'Change picture modulation')
  // the command stores a copy (later mutation of the input does not leak into the section)
  const input = [bind('st', 'scale', 0.1)]
  const s4 = must(s3, setVisualModulation(input, 'x'))
  input[0].depth = 0.9
  assert.equal(readVisualModulation(s4)[0].depth, 0.1)
})

test('preview and export agree: two independent preparations read identical values on every frame', () => {
  const list = [bind('lf', 'positionX', 0.3, { curve: 'exp' }), bind('st', 'saturation', 0.4), bind('lf', 'blur', 0.2, { layer: 'v2', curve: 'log' })]
  const s = song([lfo, step], list)
  const a = prepareVisualModulation(s, FPS25, defaultSync())
  const b = prepareVisualModulation(structuredClone(s), FPS25, defaultSync())
  for (let f = 0; f < 200; f++) assert.deepEqual([...a.at(f)], [...b.at(f)], `frame ${f}`)
})
