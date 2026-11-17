import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import {
  addModulatorCommand, applyModulation, assignModulatorCommand, lfoWave, MOD_LANE_POINTS, MOD_NOTICE, MOD_TOTAL_POINTS, modResponse,
  modTargetKey, modTargetLabel, modTargetOptions, modulationListProblem, modulationReport, modulatorsUnreadable, newModulator, readModulators, removeModulatorCommand,
  unassignModulatorCommand, updateModulatorCommand, type ModAssignment, type Modulator
} from '../src/shared/music/modulation'
import { buildAutomationSnapshot, compileCurve, snapshotProblem, snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { applyVcas } from '../src/shared/music/vca'
import { TempoMap } from '../src/shared/music/timebase'
import type { MusicInsert } from '../src/shared/audioInserts'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const refused = (s: MusicSection, c: MusicCommand): string => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, false)
  return (r as { reason: string }).reason
}

/** Two tracks (Synth pan -1, Drums), a 4-second loop so the song has a length; 120 bpm 4/4 at 48 kHz (1 beat = 24000 samples). */
function base(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'addTrack', id: 'dr', name: 'Drums' })
  s = must(s, { op: 'setTrack', id: 'sy', pan: -1 })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 4 * SR, enabled: true } })
  return s
}
const lfo = (id: string, extra: Partial<Modulator> = {}): Modulator => ({ id, name: id, kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 1, targets: [], ...extra })
const vol = (track: string, depth: number, extra: Partial<ModAssignment> = {}): ModAssignment => ({ track, prop: 'volume', depth, ...extra })
const laneOf = (s: MusicSection, target: string, prop: string) => (s.automation ?? []).find((c) => c.target === target && c.prop === prop)
const valueAt = (s: MusicSection, target: string, prop: string, x: number): number => snapshotValueAt(compileCurve(laneOf(s, target, prop)!)!, x)
const near = (a: number, b: number, eps = 1e-9, m = ''): void => assert.ok(Math.abs(a - b) <= eps, `${m} ${a} vs ${b}`)

test('setModulation validates kinds, ranges and targets; empty list removes the key; unreadable lists are kept', () => {
  const s = base()
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a'), lfo('a')] }), /used twice/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { rateHz: 41 })] }), /rate is out of range/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { rateBeats: 1 })] }), /in Hz or in beats/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { shape: 'wobble' as never })] }), /shape/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { targets: [vol('sy', 1.5)] })] }), /depth/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { targets: [vol('sy', 0.5), vol('sy', 0.2)] })] }), /targeted twice/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { targets: [vol('sy', 0.5, { min: 0.8, max: 0.2 })] })] }), /min is above max/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { targets: [{ track: 'sy', prop: 'insertParam', depth: 1, param: { slot: 'x' } }] })] }), /parameter key/)
  assert.match(refused(s, { op: 'setModulation', modulators: [lfo('a', { targets: [{ track: 'sy', prop: 'volume', depth: 1, param: { slot: 'x' } }] })] }), /only effect targets/)
  assert.match(refused(s, { op: 'setModulation', modulators: [{ id: 'e', name: 'E', kind: 'envelope', bipolar: false, targets: [] }] }), /one trigger/)
  assert.match(refused(s, { op: 'setModulation', modulators: [{ id: 'm', name: 'M', kind: 'midi', bipolar: false, source: { track: 'sy', signal: 'cc' }, targets: [] }] }), /needs its number/)
  assert.match(refused(s, { op: 'setModulation', modulators: [{ id: 'q', name: 'Q', kind: 'step', bipolar: false, steps: [], stepBeats: 1, targets: [] }] }), /steps must be/)
  // targets need not exist (kept, not played); unknown fields of an entry are kept
  const one = must(s, { op: 'setModulation', modulators: [lfo('a', { keepMe: 7, targets: [vol('gone', 0.5)] })] })
  assert.equal((readModulators(one)[0] as Record<string, unknown>).keepMe, 7)
  assert.equal('modulators' in must(one, { op: 'setModulation', modulators: [] }), false)
  assert.equal(modulationListProblem('x'), 'modulators must be a list')
  for (const k of ['lfo', 'envelope', 'step', 'midi', 'follower'] as const) {
    const m = newModulator(`n${k}`, k, k)
    if (m.source) m.source.track = 'sy'
    assert.equal(modulationListProblem([m]), null, k)
  }
  const odd = { ...s, modulators: [{ id: 'q' }] } as MusicSection
  assert.equal(modulatorsUnreadable(odd), true)
  assert.deepEqual(readModulators(odd), [])
  assert.equal('modulators' in applyModulation(odd), false, 'the engine never sees an unreadable list')
  assert.deepEqual((odd as Record<string, unknown>).modulators, [{ id: 'q' }], 'and the project keeps it')
})

test('waves, bipolar output and response curves', () => {
  near(lfoWave('sine', 0), 0); near(lfoWave('sine', 0.5), 1); near(lfoWave('sine', 0.25), 0.5)
  near(lfoWave('triangle', 0.25), 0.5); near(lfoWave('triangle', 0.75), 0.5)
  assert.equal(lfoWave('square', 0.49), 1); assert.equal(lfoWave('square', 0.5), 0)
  near(lfoWave('sawUp', 0.3), 0.3); near(lfoWave('sawDown', 0.3), 0.7)
  near(modResponse('linear', -0.5), -0.5); near(modResponse('exp', -0.5), -0.25); near(modResponse('log', 0.25), 0.5); near(modResponse(undefined, 0.4), 0.4)
})

test('combine rule: centre + depth * output, in the normalised range; volume centre 0 dB without a lane', () => {
  // depth 0.1 of the -60..24 dB lane range = 8.4 dB; bipolar sine 1 Hz starts at -1
  const s = must(base(), { op: 'setModulation', modulators: [lfo('a', { targets: [vol('sy', 0.1)] })] })
  const e = applyModulation(s)
  assert.equal('modulators' in e, false)
  // sample 0 is a breakpoint (exact); quarter and half cycle fall between breakpoints (linear in between: within 0.05 dB)
  near(valueAt(e, 'sy', 'volume', 0), -8.4, 1e-9, 'start')
  near(valueAt(e, 'sy', 'volume', SR / 4), 0, 0.05, 'quarter')
  near(valueAt(e, 'sy', 'volume', SR / 2), 8.4, 0.05, 'half')
  assert.deepEqual(applyModulation(e), e, 'applied again: unchanged')
  // the engine snapshot carries the lane and is valid
  const snap = buildAutomationSnapshot(e, { gen: 1 })
  assert.equal(snapshotProblem(snap), null)
  assert.equal(snap.lanes.filter((l) => l.track === 'sy' && l.kind === 'volume').length, 1)
})

test('combine rule with automation: the lane is the centre; modulation off gives the automation back exactly', () => {
  let s = must(base(), { op: 'automationAddPoint', curveId: 'v1', pos: 0, v: -12, e: { k: 'linear' }, create: { target: 'sy', prop: 'volume', anchor: 'absolute' } })
  s = must(s, { op: 'automationAddPoint', curveId: 'v1', pos: 2 * SR, v: 0, e: { k: 'linear' } })
  const plain = buildAutomationSnapshot(s, { gen: 1 })
  s = must(s, { op: 'setModulation', modulators: [lfo('a', { targets: [vol('sy', 0.1)] })] })
  const e = applyModulation(s)
  assert.equal((e.automation ?? []).filter((c) => c.target === 'sy' && c.prop === 'volume').length, 1, 'one lane per parameter')
  assert.equal(laneOf(e, 'sy', 'volume')!.id, 'v1', 'the lane keeps its id')
  near(valueAt(e, 'sy', 'volume', 0), -12 - 8.4, 1e-9)
  near(valueAt(e, 'sy', 'volume', SR / 2), -9 + 8.4, 0.05, 'lane -9 dB a quarter of the way up, sine at its top')
  near(valueAt(e, 'sy', 'volume', 3 * SR + SR / 4), 0, 0.05, 'after the last point the lane holds, modulation continues')
  // switched off: exactly the automation
  const off = must(s, updateModulatorCommand(s, 'a', { enabled: false }))
  assert.deepEqual(buildAutomationSnapshot(applyModulation(off), { gen: 1 }), plain)
  assert.deepEqual(modulationReport(off).modulators, { a: MOD_NOTICE.off })
})

test('several modulators add; min/max hold the result; clamp to the lane range', () => {
  const s = must(base(), {
    op: 'setModulation',
    modulators: [
      lfo('a', { bipolar: false, shape: 'square', targets: [vol('sy', 0.2, { max: 0.8 })] }),
      lfo('b', { bipolar: false, shape: 'square', rateHz: 2, targets: [vol('sy', 0.2)] })
    ]
  })
  const e = applyModulation(s)
  const centre = 60 / 84
  // both high at sample 1: centre + 0.4 -> held at a's max 0.8
  near(valueAt(e, 'sy', 'volume', 1), -60 + 84 * 0.8, 1e-9)
  // a high, b low (b's first half cycle ends at 0.25 s): centre + 0.2 = 0.914 is still above 0.8
  near(valueAt(e, 'sy', 'volume', SR * 0.3), -60 + 84 * 0.8, 1e-9)
  // a low, b high (b's second cycle): centre + 0.2
  near(valueAt(e, 'sy', 'volume', SR * 0.6), -60 + 84 * Math.min(0.8, centre + 0.2), 1e-9)
  // both low
  near(valueAt(e, 'sy', 'volume', SR * 0.8), 0, 1e-9)
  // without a max: the sum, clamped to the lane's top (+24 dB)
  const free = applyModulation(must(base(), { op: 'setModulation', modulators: [lfo('a', { bipolar: false, shape: 'square', targets: [vol('sy', 0.2)] }), lfo('b', { bipolar: false, shape: 'square', targets: [vol('sy', 0.2)] })] }))
  near(valueAt(free, 'sy', 'volume', 1), 24, 1e-9)
})

test('the folded lane is exact at every breakpoint and close in between (engine-equivalent evaluation)', () => {
  const s = must(base(), { op: 'setModulation', modulators: [lfo('a', { rateHz: 3, phase: 0.1, targets: [vol('sy', 0.25)] })] })
  const e = applyModulation(s)
  const lane = laneOf(e, 'sy', 'volume')!
  const pts = compileCurve(lane)!
  const amp = 84 * 0.25
  for (let x = 0; x < 4 * SR; x += 97) {
    const want = amp * (2 * lfoWave('sine', ((x / SR) * 3 + 0.1) % 1) - 1)
    near(snapshotValueAt(pts, x), want, amp * 0.006, `x=${x}`)
  }
  for (const p of lane.points) near(p.v, amp * (2 * lfoWave('sine', ((p.pos / SR) * 3 + 0.1) % 1) - 1), 1e-9)
})

test('jumps are exact on both sides: square LFO and step sequence', () => {
  const s = must(base(), {
    op: 'setModulation',
    modulators: [
      lfo('sq', { bipolar: false, shape: 'square', rateHz: 1.7, targets: [vol('sy', 0.2)] }),
      { id: 'st', name: 'Steps', kind: 'step', bipolar: false, steps: [0, 1, 0.5], stepBeats: 0.5, targets: [vol('dr', 0.25)] }
    ]
  })
  const e = applyModulation(s)
  const sq = compileCurve(laneOf(e, 'sy', 'volume')!)!
  const edge = Math.floor(SR / 1.7 / 2) // first fall at 0.5 cycle
  near(snapshotValueAt(sq, edge), -60 + 84 * (60 / 84 + 0.2), 1e-9, 'high just before')
  near(snapshotValueAt(sq, edge + 1), 0, 1e-9, 'low just after')
  const st = compileCurve(laneOf(e, 'dr', 'volume')!)!
  const half = 12000 // 1/8 note at 120 bpm
  near(snapshotValueAt(st, half - 1), 0, 1e-9)
  near(snapshotValueAt(st, half), 21, 1e-9)
  near(snapshotValueAt(st, 2 * half - 1), 21, 1e-9)
  near(snapshotValueAt(st, 2 * half), 10.5, 1e-9)
  near(snapshotValueAt(st, 3 * half), 0, 1e-9, 'wraps to step 1')
})

test('tempo-synced LFO follows the tempo map', () => {
  let s = must(base(), { op: 'setTempo', tick: 1920, bpm: 60 }) // bar 2 at half speed
  s = must(s, { op: 'setModulation', modulators: [lfo('a', { rateHz: undefined, rateBeats: 2, bipolar: false, shape: 'sawUp', targets: [vol('sy', 0.5)] })] })
  const e = applyModulation(s)
  const tempo = new TempoMap({ tempo: e.tempoMap, sig: e.timeSigMap }, SR)
  const at = (beat: number): number => tempo.ticksToSamples(beat * 480)
  const centre = 60 / 84
  // half way through a 2-beat cycle: before the change (beat 1) and after it (beat 5)
  near(valueAt(e, 'sy', 'volume', at(1)), -60 + 84 * (centre + 0.25), 1e-6)
  near(valueAt(e, 'sy', 'volume', at(5)), -60 + 84 * (centre + 0.25), 1e-6)
})

test('envelope every beat: attack, decay to sustain, release; pan centre from the track', () => {
  const env: Modulator = { id: 'e', name: 'Env', kind: 'envelope', bipolar: false, attackSec: 0.01, decaySec: 0.1, sustain: 0.6, releaseSec: 0.3, trigger: { everyBeats: 1 }, targets: [{ track: 'sy', prop: 'pan', depth: 1 }] }
  const e = applyModulation(must(base(), { op: 'setModulation', modulators: [env] }))
  const pan = (x: number): number => valueAt(e, 'sy', 'pan', x)
  near(pan(0), -1, 1e-9, 'track pan -1 is the centre')
  near(pan(480), 1, 1e-9, 'top of the attack')
  near(pan(480 + 2400), -1 + 2 * 0.8, 1e-9, 'half way down the decay')
  near(pan(10000), -1 + 2 * 0.6, 1e-9, 'sustain')
  near(pan(12000 + 4320), -1 + 2 * 0.3, 1e-9, 'release (gate closes at half a beat)')
  near(pan(23000), -1, 1e-9, 'released')
  near(pan(24000 + 480), 1, 1e-9, 'next beat retriggers')
})

test('envelope and MIDI sources read the MIDI clips of their source track', () => {
  const mods: Modulator[] = [
    { id: 'v', name: 'Vel', kind: 'midi', bipolar: false, source: { track: 'dr', signal: 'velocity' }, targets: [{ track: 'sy', prop: 'pan', depth: 1 }] },
    { id: 'w', name: 'Mod wheel', kind: 'midi', bipolar: false, source: { track: 'dr', signal: 'cc', number: 1 }, targets: [vol('sy', 0.1)] },
    { id: 't', name: 'Trig', kind: 'envelope', bipolar: false, attackSec: 0, decaySec: 0, sustain: 1, releaseSec: 0, trigger: { track: 'dr' }, targets: [vol('dr', 0.1)] }
  ]
  // the clips are set straight on the section (only the modulators' reading of them is under test here)
  const s0 = must(base(), { op: 'setModulation', modulators: mods })
  const s: MusicSection = {
    ...s0,
    midi: {
      formatVersion: 1,
      clips: [{
        id: 'c1', trackId: 'dr', startTick: 0, lengthTicks: 3840,
        notes: [{ id: 'n1', tick: 0, duration: 240, channel: 0, pitch: 36, velocity: 127 }, { id: 'n2', tick: 960, duration: 240, channel: 0, pitch: 36, velocity: 64 }],
        events: [{ id: 'k1', tick: 480, channel: 0, type: 'cc', number: 1, value: 127 }, { id: 'k2', tick: 1440, channel: 0, type: 'cc', number: 7, value: 10 }]
      }]
    }
  }
  const e = applyModulation(s)
  near(valueAt(e, 'sy', 'pan', 100), 1, 1e-9, 'velocity 127')
  near(valueAt(e, 'sy', 'pan', 24000 * 2 - 1), 1, 1e-9, 'held until the next note')
  near(valueAt(e, 'sy', 'pan', 24000 * 2), -1 + 2 * (64 / 127), 1e-9, 'velocity 64')
  near(valueAt(e, 'sy', 'volume', 24000 - 1), 0, 1e-9, 'cc 1 still 0')
  near(valueAt(e, 'sy', 'volume', 24000), 8.4, 1e-9, 'cc 1 = 127; cc 7 ignored')
  near(valueAt(e, 'sy', 'volume', 24000 * 3 + 5), 8.4, 1e-9)
  // gate: note 1 is 0..12000 samples, note 2 48000..60000
  near(valueAt(e, 'dr', 'volume', 5), 8.4, 1e-9)
  near(valueAt(e, 'dr', 'volume', 12001), 0, 1e-9)
  near(valueAt(e, 'dr', 'volume', 50000), 8.4, 1e-9)
})

test('built-in effect targets: centre from the stored value, log-scaled parameters hold, the snapshot maps to engine units', () => {
  const lp: MusicInsert = { id: 'lp1', type: 'lowpass', bypass: false, mix: 0.5, params: [1000, 12] }
  let s = must(base(), { op: 'setInserts', target: 'sy', inserts: [lp] })
  s = must(s, {
    op: 'setModulation',
    modulators: [
      lfo('a', { bipolar: false, shape: 'square', targets: [{ track: 'sy', prop: 'insertParam', param: { slot: 'lp1', key: 'freq' }, depth: 0.2 }, { track: 'sy', prop: 'insertMix', param: { slot: 'lp1' }, depth: 0.5 }] }),
      lfo('b', { targets: [{ track: 'sy', prop: 'insertParam', param: { slot: 'gone', key: 'freq' }, depth: 0.2 }] })
    ]
  })
  const e = applyModulation(s)
  const freq = (e.automation ?? []).find((c) => c.prop === 'insertParam')!
  assert.ok(freq.points.every((p) => p.e.k === 'hold'), 'log-scaled: hold points (no re-tessellation in the snapshot)')
  const mix = (e.automation ?? []).find((c) => c.prop === 'insertMix')!
  assert.ok(mix.points.every((p) => p.e.k === 'linear'))
  const snap = buildAutomationSnapshot(e, { gen: 1 })
  assert.equal(snapshotProblem(snap), null)
  const f = snap.lanes.find((l) => l.kind === 'insertParam')!
  assert.equal(f.pts.length / 3, freq.points.length, 'one engine point per lane point')
  // stored 1000 Hz on 10..22000 log; +0.2 of the range = 1000 * (2200)^0.2
  near(snapshotValueAt(f.pts, 10), 1000 * Math.pow(2200, 0.2), 1e-6)
  near(snapshotValueAt(snap.lanes.find((l) => l.kind === 'insertMix')!.pts, 10), 1, 1e-9, '0.5 + 0.5')
  const r = modulationReport(s)
  assert.equal(r.assignments[`b\u0000${modTargetKey({ track: 'sy', prop: 'insertParam', param: { slot: 'gone', key: 'freq' }, depth: 0 })}`], MOD_NOTICE.targetGone)
  assert.equal(e.tracks.find((t) => t.id === 'sy')!.inserts![0].params[0], 1000, 'the stored value is never changed')
})

test('plugin targets: centre from the assignment base; a missing slot is kept but not played', () => {
  const s = must(base(), { op: 'setModulation', modulators: [lfo('a', { targets: [{ track: 'sy', prop: 'pluginParam', param: { slot: 'p1', id: 5 }, depth: 0.2, base: 0.3 }] })] })
  const r = modulationReport(s)
  assert.equal(Object.keys(r.assignments).length, 1)
  assert.equal((applyModulation(s).automation ?? []).length, 0)
})

test('audio follower is never folded into a lane; a later source gets a plain reason (engine path: modulationFollower.test.ts)', () => {
  const f: Modulator = { id: 'f', name: 'Follow', kind: 'follower', bipolar: false, source: { track: 'dr' }, targets: [vol('sy', -0.2)] }
  const s = must(base(), { op: 'setModulation', modulators: [f] })
  assert.deepEqual(modulationReport(s).modulators, {})
  assert.equal(modulationReport(s).assignments[`f\u0000${modTargetKey(vol('sy', -0.2))}`], MOD_NOTICE.followerOrder)
  assert.equal((applyModulation(s).automation ?? []).length, 0)
})

test('modulation adds on top of VCA lanes (applyVcas first)', () => {
  let s = must(base(), { op: 'setVcas', vcas: [{ id: 'vc', name: 'VCA', gainDb: 0, mute: false, solo: false, members: ['sy'] }] })
  s = must(s, { op: 'automationAddPoint', curveId: 'vca1', pos: 0, v: -6, e: { k: 'hold' }, create: { target: 'vc', prop: 'volume', anchor: 'absolute' } })
  s = must(s, { op: 'setModulation', modulators: [lfo('a', { bipolar: false, shape: 'square', targets: [vol('sy', 0.1)] })] })
  const e = applyModulation(applyVcas(s))
  near(valueAt(e, 'sy', 'volume', 10), -6 + 8.4, 1e-9)
})

test('long songs stay inside the engine caps', () => {
  let s = must(base(), { op: 'setLoop', range: { start: 0, end: 10 * 60 * SR, enabled: true } })
  const mods = Array.from({ length: 12 }, (_, i) => lfo(`m${i}`, { rateHz: 20, targets: [{ track: i % 2 ? 'sy' : 'dr', prop: 'insertMix', param: { slot: `x${i}` }, depth: 0.1 }] }))
  mods.push(lfo('v', { rateHz: 20, targets: [vol('sy', 0.1)] }), lfo('w', { rateHz: 20, targets: [vol('dr', 0.1)] }))
  s = must(s, { op: 'setModulation', modulators: mods })
  const e = applyModulation(s)
  for (const c of e.automation ?? []) assert.ok(c.points.length <= MOD_LANE_POINTS)
  assert.ok((e.automation ?? []).reduce((n, c) => n + c.points.length, 0) <= MOD_TOTAL_POINTS)
  assert.equal(snapshotProblem(buildAutomationSnapshot(e, { gen: 1 })), null)
  assert.equal((e.automation ?? []).length, 2)
})

test('target picker: volume/pan per track, master volume, built-in parameters + dry/wet; choices left out; labels for removed targets', () => {
  const lp: MusicInsert = { id: 'lp1', type: 'lowpass', bypass: false, mix: 1, params: [1000, 12] }
  const s = must(base(), { op: 'setInserts', target: 'sy', inserts: [lp] })
  const labels = modTargetOptions(s).map((o) => o.label)
  assert.deepEqual(labels.slice(0, 5), ['Synth · Volume', 'Synth · Pan', 'Synth · lowpass · Frequency', 'Synth · lowpass · Slope', 'Synth · lowpass · Dry/wet'])
  assert.ok(labels.includes('Drums · Volume') && labels.includes('Master · Volume'))
  assert.equal(new Set(modTargetOptions(s).map((o) => o.key)).size, labels.length, 'keys are unique')
  for (const o of modTargetOptions(s)) assert.equal(modulationListProblem([lfo('x', { targets: [{ ...o.target, depth: 0.1 }] })]), null, o.label)
  assert.equal(modTargetLabel(s, vol('sy', 0)), 'Synth · Volume')
  assert.equal(modTargetLabel(s, vol('gone', 0)), 'Removed track volume')
  // a missing effect slot: plain words, never the internal prop id
  const gone = { track: 'sy', prop: 'insertParam' as const, param: { slot: 'nope', key: 'freq' }, depth: 0.2 }
  assert.equal(modTargetLabel(s, gone), 'Removed effect parameter')
  assert.equal(modTargetLabel(s, { track: 'sy', prop: 'insertMix', param: { slot: 'nope' }, depth: 0.2 }), 'Removed effect dry/wet')
  assert.equal(modTargetLabel(s, { track: 'sy', prop: 'pluginParam', param: { slot: 'nope', id: 3 }, depth: 0.2 }), 'Removed plugin parameter')
  assert.equal(modTargetLabel(s, { track: 'sy', prop: 'pluginMix', param: { slot: 'nope' }, depth: 0.2 }), 'Removed plugin dry/wet')
})

test('commands: one undo step each, named; save/load keeps the modulators', () => {
  let s = base()
  const add = addModulatorCommand(s, newModulator('m1', 'lfo', 'Wobble'))
  assert.equal(commandLabel(add), 'Add modulator')
  s = must(s, add)
  const as = assignModulatorCommand(s, 'm1', vol('sy', 0.3, { curve: 'exp' }))
  assert.equal(commandLabel(as), 'Assign modulation')
  s = must(s, as)
  s = must(s, assignModulatorCommand(s, 'm1', vol('sy', 0.5)))
  assert.equal(readModulators(s)[0].targets.length, 1, 're-assigning the same parameter replaces it')
  assert.equal(readModulators(s)[0].targets[0].depth, 0.5)
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  assert.deepEqual(readModulators((back as { section: MusicSection }).section), readModulators(s))
  s = must(s, unassignModulatorCommand(s, 'm1', modTargetKey(vol('sy', 0))))
  assert.equal(readModulators(s)[0].targets.length, 0)
  const rm = removeModulatorCommand(s, 'm1')
  assert.equal(commandLabel(rm), 'Remove modulator')
  assert.equal('modulators' in must(s, rm), false)
})
