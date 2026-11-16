import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { applyModulation, followerCanTarget, MOD_NOTICE, modTargetKey, modTargetLabel, modTargetOptions, modulationReport, sectionFollowers, type ModAssignment, type Modulator } from '../src/shared/music/modulation'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { insertOnlyChanges } from '../src/shared/audioGraph'
import { newInsert } from '../src/shared/audioInserts'
import { stemKeyPlan } from '../src/shared/music/stemsKey'
import { FOLLOWER_PROTOCOL, FOLLOWER_TARGETS_PROTOCOL, requiredVersion } from '../src/shared/audioProtocol'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
/** Kick, Pad (in this mix order), a folder; a 4-second loop so the song has a length. */
function base(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'kick', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 'pad', name: 'Pad' })
  s = must(s, { op: 'addTrack', id: 'fold', name: 'Fold', type: 'folder' } as MusicCommand)
  return must(s, { op: 'setLoop', range: { start: 0, end: 4 * SR, enabled: true } })
}
const duck = (targets: ModAssignment[], extra: Partial<Modulator> = {}): Modulator =>
  ({ id: 'f', name: 'Duck', kind: 'follower', bipolar: false, attackSec: 0.005, releaseSec: 0.15, source: { track: 'kick' }, targets, ...extra })
const vol = (track: string, depth: number, extra: Partial<ModAssignment> = {}): ModAssignment => ({ track, prop: 'volume', depth, ...extra })
/** A plugin dry/wet target: not followed (plugin parameter timing is a separate design). */
const plugin: ModAssignment = { track: 'pad', prop: 'pluginMix', depth: -1, param: { slot: 'p1' } }
const graphOf = (s: MusicSection) => {
  const g = sectionToGraph(applyModulation(s), () => undefined)
  assert.ok(g.ok, g.ok ? '' : g.error)
  return g.value
}

test('follower: a valid assignment goes to the engine (no lane, no notice) and reaches the graph as protocol 33 `follow`', () => {
  const s = must(base(), { op: 'setModulation', modulators: [duck([vol('pad', -0.8, { curve: 'exp' }), { track: 'pad', prop: 'pan', depth: 0.3 }])] })
  const r = modulationReport(s)
  assert.deepEqual(r.modulators, {})
  assert.deepEqual(r.assignments, {})
  const folded = applyModulation(s)
  assert.equal((folded.automation ?? []).length, 0, 'a follower is never folded into a lane')
  assert.deepEqual(sectionFollowers(folded).map((f) => [f.source, f.target, f.prop, f.depth, f.curve]), [['kick', 'pad', 'volume', -0.8, 'exp'], ['kick', 'pad', 'pan', 0.3, 'linear']])
  const g = graphOf(s)
  const pad = g.tracks.find((t) => t.id === 'pad')!
  const kickAt = g.tracks.findIndex((t) => t.id === 'kick')
  assert.deepEqual(pad.follow, [
    { from: kickAt, prop: 0, attack: 0.005, release: 0.15, bipolar: false, depth: -0.8, curve: 1, lo: 0, hi: 1 },
    { from: kickAt, prop: 1, attack: 0.005, release: 0.15, bipolar: false, depth: 0.3, curve: 0, lo: 0, hi: 1 }
  ])
  assert.equal(g.tracks.find((t) => t.id === 'kick')!.follow, undefined)
  assert.equal(requiredVersion('setGraph', { graph: g as unknown as Record<string, unknown> }), FOLLOWER_PROTOCOL)
  // without modulators the graph has no follow field (protocol unchanged)
  assert.ok(requiredVersion('setGraph', { graph: graphOf(base()) as unknown as Record<string, unknown> }) < FOLLOWER_PROTOCOL)
})

test('follower: plain reasons for a later / same / removed / folder source, a master pan target, and off', () => {
  const key = (a: ModAssignment): string => `f\u0000${modTargetKey(a)}`
  const later = must(base(), { op: 'setModulation', modulators: [duck([vol('kick', -1)], { source: { track: 'pad' } })] })
  assert.equal(modulationReport(later).assignments[key(vol('kick', -1))], MOD_NOTICE.followerOrder)
  const self = must(base(), { op: 'setModulation', modulators: [duck([vol('kick', -1)])] })
  assert.equal(modulationReport(self).assignments[key(vol('kick', -1))], MOD_NOTICE.followerSelf)
  const gone = must(base(), { op: 'setModulation', modulators: [duck([vol('pad', -1)], { source: { track: 'nope' } })] })
  assert.equal(modulationReport(gone).modulators.f, MOD_NOTICE.followerSourceGone)
  const folder = must(base(), { op: 'setModulation', modulators: [duck([vol('pad', -1)], { source: { track: 'fold' } })] })
  assert.equal(modulationReport(folder).modulators.f, MOD_NOTICE.followerFolder)
  const mpan: ModAssignment = { track: 'master', prop: 'pan', depth: -1 }
  const master = must(base(), { op: 'setModulation', modulators: [duck([mpan])] }) // the master has no pan
  assert.equal(modulationReport(master).assignments[key(mpan)], MOD_NOTICE.followerTarget)
  const off = must(base(), { op: 'setModulation', modulators: [duck([vol('pad', -1)], { enabled: false })] })
  assert.equal(modulationReport(off).modulators.f, MOD_NOTICE.off)
  for (const s of [later, self, gone, folder, master, off]) {
    assert.equal(sectionFollowers(applyModulation(s)).length, 0)
    assert.ok(graphOf(s).tracks.every((t) => t.follow === undefined), 'nothing that does not play reaches the engine')
  }
})

test('follower picker: effect display names, never the type id; only targets that play after the source (or the master)', () => {
  let s = must(base(), { op: 'setInserts', target: 'pad', inserts: [newInsert('hp', 'highpass')] } as MusicCommand)
  s = must(s, { op: 'setInserts', target: 'kick', inserts: [newInsert('khp', 'highpass')] } as MusicCommand)
  s = must(s, { op: 'setInserts', target: '@master', inserts: [newInsert('mhp', 'highpass')] } as MusicCommand)
  const names = (t: string): string | undefined => (t === 'highpass' ? 'High pass' : undefined)
  const all = modTargetOptions(s, undefined, names)
  assert.ok(all.some((o) => o.label === 'Pad · High pass · Frequency') && all.some((o) => o.label === 'Master · High pass · Dry/wet'))
  assert.ok(all.every((o) => !o.label.includes('highpass')), 'no internal type id with a name lookup')
  assert.equal(modTargetLabel(s, { track: 'pad', prop: 'insertMix', param: { slot: 'hp' }, depth: 0.5 }, undefined, names), 'Pad · High pass · Dry/wet')
  // without a lookup the label falls back to the type id (shared callers that know no names)
  assert.ok(modTargetOptions(s).some((o) => o.label === 'Pad · highpass · Dry/wet'))
  // a Kick follower: no Kick target (its own source), Pad and the master are offered
  const kick = all.filter((o) => followerCanTarget(s, o.target, 'kick')).map((o) => o.label)
  assert.ok(kick.every((l) => !l.startsWith('Kick · ')), kick.join(', '))
  assert.ok(kick.includes('Pad · Volume') && kick.includes('Pad · High pass · Frequency') && kick.includes('Master · Volume') && kick.includes('Master · High pass · Dry/wet'))
  // a Pad follower: Kick plays before Pad, so only the master is left
  const pad = all.filter((o) => followerCanTarget(s, o.target, 'pad')).map((o) => o.label)
  assert.ok(pad.length > 0 && pad.every((l) => l.startsWith('Master · ')), pad.join(', '))
  // a removed source: the order cannot be judged, the kind filter alone applies (the card shows the removed-source notice)
  assert.ok(all.filter((o) => followerCanTarget(s, o.target, 'gone')).some((o) => o.label === 'Kick · Volume'))
})

test('follower targets (protocol 34): built-in cutoff / dry-wet on a track, master volume and master effect reach the graph', () => {
  let s = must(base(), { op: 'setInserts', target: 'pad', inserts: [newInsert('lp', 'lowpass')] } as MusicCommand)
  s = must(s, { op: 'setInserts', target: '@master', inserts: [newInsert('ml', 'limiter'), newInsert('mlp', 'lowpass')] } as MusicCommand)
  const cutoff: ModAssignment = { track: 'pad', prop: 'insertParam', depth: 0.6, param: { slot: 'lp', key: 'freq' } }
  const wet: ModAssignment = { track: 'pad', prop: 'insertMix', depth: -0.5, param: { slot: 'lp' } }
  const mwet: ModAssignment = { track: 'master', prop: 'insertMix', depth: -0.4, param: { slot: 'mlp' } }
  s = must(s, { op: 'setModulation', modulators: [duck([cutoff, wet, vol('master', -0.7), mwet])] })
  const r = modulationReport(s)
  assert.deepEqual(r.assignments, {})
  assert.equal((applyModulation(s).automation ?? []).length, 0, 'followers are never folded into lanes')
  for (const a of [cutoff, wet, vol('master', -1), mwet]) assert.equal(followerCanTarget(s, a), true)
  assert.equal(followerCanTarget(s, { track: 'master', prop: 'pan' }), false)
  assert.equal(followerCanTarget(s, plugin), false)
  const g = graphOf(s)
  const kickAt = g.tracks.findIndex((t) => t.id === 'kick')
  const t = { from: kickAt, attack: 0.005, release: 0.15, bipolar: false, curve: 0, lo: 0, hi: 1 }
  assert.deepEqual(g.tracks.find((x) => x.id === 'pad')!.follow, [
    { ...t, prop: 3, depth: 0.6, pos: 0, param: 0, min: 10, max: 22000, log: true },
    { ...t, prop: 2, depth: -0.5, pos: 0 }
  ])
  assert.deepEqual(g.masterFollow, [{ ...t, prop: 0, depth: -0.7 }, { ...t, prop: 2, depth: -0.4, pos: 1 }])
  assert.equal(requiredVersion('setGraph', { graph: g as unknown as Record<string, unknown> }), FOLLOWER_TARGETS_PROTOCOL)
  // the effect goes away: a plain notice, nothing reaches the engine for it
  const gone = must(s, { op: 'setInserts', target: 'pad', inserts: [] } as MusicCommand)
  assert.ok(modulationReport(gone).assignments[`f\u0000${modTargetKey(cutoff)}`] !== undefined)
  assert.equal(graphOf(gone).tracks.find((x) => x.id === 'pad')!.follow, undefined)
})

test('follower stems: a follower source outside the stem plays key-only (no output); a master follower keeps its source too', () => {
  const s = must(base(), { op: 'setModulation', modulators: [duck([vol('pad', -1)])] })
  const plan = stemKeyPlan(s, ['pad'])
  assert.deepEqual([...(plan.keyOnly?.play ?? [])], ['kick'])
  const g = sectionToGraph(applyModulation(plan.section), () => undefined, undefined, plan.keyOnly)
  assert.ok(g.ok)
  if (!g.ok) return
  const kick = g.value.tracks.find((t) => t.id === 'kick')!
  assert.equal(kick.noOutput, true, 'the source adds nothing to the stem file')
  assert.equal(kick.mute, false, 'but it plays, so the follower hears it as in the full mix')
  assert.equal(g.value.tracks.find((t) => t.id === 'pad')!.follow?.length, 1)
  const m = must(base(), { op: 'setModulation', modulators: [duck([vol('master', -1)])] })
  assert.deepEqual([...(stemKeyPlan(m, ['pad']).keyOnly?.play ?? [])], ['kick'])
  // without followers (or keys) the stem is the plain solo, as before
  assert.equal(stemKeyPlan(base(), ['pad']).keyOnly, null)
})

test('follower: an LFO on the same target still folds; the follower carries the tightest min / max; edits change the whole graph', () => {
  const lfo: Modulator = { id: 'l', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 1, targets: [vol('pad', 0.2, { min: 0.3 })] }
  const s = must(base(), { op: 'setModulation', modulators: [lfo, duck([vol('pad', -1, { max: 0.9 })])] })
  const folded = applyModulation(s)
  assert.equal((folded.automation ?? []).filter((c) => c.target === 'pad' && c.prop === 'volume').length, 1, 'the LFO lane is written')
  const [f] = sectionFollowers(folded)
  assert.deepEqual([f.lo, f.hi], [0.3, 0.9])
  // a depth change is a graph change (not a chain-only update), so the engine gets the new follower
  const s2 = must(s, { op: 'setModulation', modulators: [lfo, duck([vol('pad', -0.5, { max: 0.9 })])] })
  assert.equal(insertOnlyChanges(graphOf(s), graphOf(s2)), null)
  // applied again: unchanged (the modulators key is gone, the followers stay)
  assert.deepEqual(applyModulation(folded), folded)
})
