// EP-2 cp2: modulation on plugin and built-in parameters through the whole main-process path the engine is fed by:
// saved project JSON -> readMusic -> applyVcas -> applyModulation -> sectionAutomationWire (engine addresses) ->
// automationParts (64 KiB frames) -> protocol part check -> AutomationStager (the service's reassembly) -> lanes.
// The engine plays lanes exactly as snapshotValueAt (native rt_test automation fixtures), so the values checked here
// are what playback and export play.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INSERT_PARAMS, insertParamIndex, newInsert, normToParam, type MusicInsert } from '../src/shared/audioInserts'
import { snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { AutomationStager, automationPartProblem, automationParts, sectionAutomationWire, type WireLane } from '../src/shared/music/automationWire'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { applyModulation, assignModulatorCommand, lfoWave, modTargetLabel, modTargetOptions, newModulator, readModulators, type Modulator } from '../src/shared/music/modulation'
import { applyVcas } from '../src/shared/music/vca'
import { newSlot } from '../src/shared/plugins/pluginState'
import type { PluginDescription } from '../src/shared/plugins/scan'

const SR = 48000
const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const near = (a: number, b: number, eps: number, m = ''): void => assert.ok(Math.abs(a - b) <= eps, `${m} ${a} vs ${b}`)

const eq: MusicInsert = { ...newInsert('eq1', 'eq'), mix: 0.8 }
const G1 = insertParamIndex('eq', 'g1')
const F2 = insertParamIndex('eq', 'f2')

function project(mods: Modulator[]): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 't1', name: 'Bass' })
  s = must(s, { op: 'setPluginSlots', target: 't1', slots: [newSlot('s1', STUB)] })
  s = must(s, { op: 'setInserts', target: 't1', inserts: [eq] })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 8 * SR, enabled: true } })
  return must(s, { op: 'setModulation', modulators: mods })
}

/** The main-process path to the engine (see the file comment). */
function engineLanes(saved: MusicSection): WireLane[] {
  const r = readMusic(JSON.parse(JSON.stringify(saved)))
  assert.equal(r.status, 'ok')
  const played = applyModulation(applyVcas((r as { section: MusicSection }).section))
  const w = sectionAutomationWire(played, (chain, slot) => (chain === 't1' && slot === 's1' ? 0 : null))
  assert.ok('lanes' in w, JSON.stringify(w))
  assert.equal(w.dropped, 0)
  const parts = automationParts(7, w.lanes)
  assert.ok(parts && parts.length >= 1)
  const st = new AutomationStager()
  let out: WireLane[] | null = null
  for (const p of parts!) {
    assert.equal(automationPartProblem(p as unknown as Record<string, unknown>), null)
    const a = st.add(p)
    assert.ok(a === 'more' || 'lanes' in a, JSON.stringify(a))
    if (a !== 'more' && 'lanes' in a) out = a.lanes
  }
  assert.ok(out, 'the service reassembles the snapshot')
  return out!
}

const sine = (hz: number, x: number): number => 2 * lfoWave('sine', ((x / SR) * hz) % 1) - 1

test('plugin parameter and plugin dry/wet: modulated around the assignment base, reach the engine as hosted-slot lanes', () => {
  const lanes = engineLanes(project([
    { id: 'a', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 2, targets: [{ track: 't1', prop: 'pluginParam', param: { slot: 's1', id: 4096 }, depth: 0.25, base: 0.5 }] },
    { id: 'b', name: 'Swell', kind: 'lfo', bipolar: false, shape: 'triangle', rateBeats: 4, targets: [{ track: 't1', prop: 'pluginMix', param: { slot: 's1' }, depth: -0.5, base: 1 }] }
  ]))
  const p = lanes.find((l) => l.kind === 'pluginParam')!
  assert.deepEqual({ track: p.track, pos: p.pos, param: p.param }, { track: 't1', pos: 0, param: 4096 })
  for (let x = 0; x < 8 * SR; x += 1009) near(snapshotValueAt(p.pts, x), 0.5 + 0.25 * sine(2, x), 0.25 * 0.01, `param x=${x}`)
  const m = lanes.find((l) => l.kind === 'pluginMix')!
  // triangle over 4 beats = 2 s at 120 bpm: 0 -> 1 at 1 s -> 0; depth -0.5 from 1
  near(snapshotValueAt(m.pts, 0), 1, 1e-9)
  near(snapshotValueAt(m.pts, SR), 0.5, 1e-6)
  near(snapshotValueAt(m.pts, SR / 2), 0.75, 1e-6)
})

test('built-in parameters: centre from the stored value, engine units, exact jumps; dry/wet from the insert', () => {
  const lanes = engineLanes(project([
    { id: 's', name: 'Gate steps', kind: 'step', bipolar: true, steps: [1, 0], stepBeats: 1, targets: [{ track: 't1', prop: 'insertParam', param: { slot: 'eq1', key: 'g1' }, depth: 0.25 }] },
    { id: 'f', name: 'Sweep', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 0.5, targets: [{ track: 't1', prop: 'insertParam', param: { slot: 'eq1', key: 'f2' }, depth: 0.2 }] },
    { id: 'e', name: 'Pump', kind: 'envelope', bipolar: false, attackSec: 0, decaySec: 0.25, sustain: 0, releaseSec: 0, trigger: { everyBeats: 1 }, targets: [{ track: 't1', prop: 'insertMix', param: { slot: 'eq1' }, depth: -0.8 }] }
  ]))
  const g = lanes.find((l) => l.kind === 'insertParam' && l.param === G1)!
  assert.equal(g.pos, 0)
  // g1 -24..24 dB, stored 0 dB = 0.5; steps bipolar 1 -> +0.25 (= +12 dB), 0 -> -0.25 (= -12 dB); a step = 1 beat = 24000
  near(snapshotValueAt(g.pts, 23999), 12, 1e-9)
  near(snapshotValueAt(g.pts, 24000), -12, 1e-9)
  near(snapshotValueAt(g.pts, 47999), -12, 1e-9)
  near(snapshotValueAt(g.pts, 48000), 12, 1e-9)
  const spec = INSERT_PARAMS.eq[F2]
  const f = lanes.find((l) => l.kind === 'insertParam' && l.param === F2)!
  const centre = Math.log(400 / 20) / Math.log(20000 / 20)
  // log-scaled: a staircase (128 steps per cycle here); each step start is exact, in between the error is at most one
  // step's travel: 0.2 depth * 2pi/128 of the sine * ln(1000) of the log range = 0.068 in ln(Hz)
  let exact = 0
  for (let i = 0; i < f.pts.length; i += 3) {
    near(f.pts[i + 1], normToParam(spec, centre + 0.2 * sine(0.5, f.pts[i])), 1e-6, `step ${f.pts[i]}`)
    exact++
  }
  assert.ok(exact > 400)
  for (let x = 0; x < 8 * SR; x += 4999) {
    const v = snapshotValueAt(f.pts, x)
    assert.ok(v >= spec.min && v <= spec.max)
    near(Math.log(v / 400), Math.log(normToParam(spec, centre + 0.2 * sine(0.5, x)) / 400), 0.07, `f2 x=${x}`)
  }
  const mix = lanes.find((l) => l.kind === 'insertMix')!
  near(snapshotValueAt(mix.pts, 0), 0, 1e-9, '0.8 - 0.8 at the hit')
  near(snapshotValueAt(mix.pts, 6000), 0.4, 1e-9, 'half way through the decay')
  near(snapshotValueAt(mix.pts, 13000), 0.8, 1e-9, 'decayed: the insert dry/wet')
})

test('a plugin parameter picked by name from the option list reaches the engine on the slot position with its id', () => {
  const params = [{ id: 7, name: 'Cutoff' }, { id: 0x80000001, name: '  Resonance ' }, { id: 7, name: 'duplicate' }, { id: -1, name: 'bad' }]
  const lookup = (track: string, slot: string): typeof params | undefined => (track === 't1' && slot === 's1' ? params : undefined)
  let s = project([newModulator('w', 'lfo', 'Wobble')])
  const opts = modTargetOptions(s, lookup).filter((o) => o.target.prop === 'pluginParam')
  assert.deepEqual(opts.map((o) => o.label), ['Bass · Mirage Stub Gain · Cutoff', 'Bass · Mirage Stub Gain · Resonance'])
  const res = opts.find((o) => o.label.endsWith('Resonance'))!
  s = must(s, assignModulatorCommand(s, 'w', { ...res.target, depth: 0.25, base: 0.3 }))
  assert.equal(modTargetLabel(s, readModulators(s)[0].targets[0], lookup), 'Bass · Mirage Stub Gain · Resonance')
  // without the parameter list the assigned parameter keeps its row (by id), so the dialog never loses it
  assert.ok(modTargetOptions(s).some((o) => o.label === `Bass · Mirage Stub Gain · Parameter ${0x80000001}`))
  const lane = engineLanes(s).find((l) => l.kind === 'pluginParam')!
  assert.deepEqual({ track: lane.track, pos: lane.pos, param: lane.param }, { track: 't1', pos: 0, param: 0x80000001 })
  // LFO default: 1 bar sine (2 s at 120 bpm), bipolar, around the base 0.3
  for (let x = 0; x < 8 * SR; x += 2003) near(snapshotValueAt(lane.pts, x), 0.3 + 0.25 * sine(0.5, x), 0.25 * 0.01, `x=${x}`)
})

test('switching every modulator off sends exactly the plain automation (here: none)', () => {
  const mods: Modulator[] = [{ id: 'a', name: 'A', kind: 'lfo', bipolar: true, enabled: false, shape: 'sine', rateHz: 2, targets: [{ track: 't1', prop: 'insertMix', param: { slot: 'eq1' }, depth: 0.5 }] }]
  assert.deepEqual(engineLanes(project(mods)), [])
})
