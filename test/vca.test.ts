import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, MAX_GAIN_DB, MIN_GAIN_DB, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import {
  addVcaCommand, applyVcas, assignVcaCommand, foldVcaCommand, readVcas, removeVcaCommand, setVcaCommand, sumVolumeLanes,
  vcaEffect, vcaListProblem, vcasUnreadable, vcaTrackIds, type VcaGroup
} from '../src/shared/music/vca'
import { buildAutomationSnapshot, compileCurve, snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { automationRange, type AutomationCurve } from '../src/shared/music/automation'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { TempoMap } from '../src/shared/music/timebase'
import { dbToGain } from '../src/shared/montage/audio'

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

/** Drums (-6 dB), Bass (0 dB), Vox (-3 dB, not in any VCA). */
function base(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'dr', name: 'Drums' })
  s = must(s, { op: 'addTrack', id: 'bs', name: 'Bass' })
  s = must(s, { op: 'addTrack', id: 'vx', name: 'Vox' })
  s = must(s, { op: 'setTrack', id: 'dr', gainDb: -6 })
  s = must(s, { op: 'setTrack', id: 'vx', gainDb: -3 })
  return s
}
const tr = (s: MusicSection, id: string) => s.tracks.find((t) => t.id === id)!

test('vca gain bounds match the model', () => {
  const s = must(base(), { op: 'setVcas', vcas: [{ id: 'v', name: 'V', gainDb: MAX_GAIN_DB, mute: false, solo: false, members: [] }] })
  assert.equal(readVcas(s)[0].gainDb, MAX_GAIN_DB)
  assert.match(refused(s, { op: 'setVcas', vcas: [{ id: 'v', name: 'V', gainDb: MAX_GAIN_DB + 0.1, mute: false, solo: false, members: [] }] }), /level/)
  assert.match(refused(s, { op: 'setVcas', vcas: [{ id: 'v', name: 'V', gainDb: MIN_GAIN_DB - 0.1, mute: false, solo: false, members: [] }] }), /level/)
})

test('setVcas validates: ids, collisions, loops, depth; empty list removes the key', () => {
  const s = base()
  const v = (id: string, extra: Partial<VcaGroup> = {}): VcaGroup => ({ id, name: id, gainDb: 0, mute: false, solo: false, members: [], ...extra })
  assert.match(refused(s, { op: 'setVcas', vcas: [v('dr')] }), /track already uses/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a'), v('a')] }), /used twice/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a', { parent: 'b' }), v('b', { parent: 'a' })] }), /control itself/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a', { parent: 'zz' })] }), /parent VCA is not there/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a'), v('b', { parent: 'a' }), v('c', { parent: 'b' }), v('d', { parent: 'c' }), v('e', { parent: 'd' })] }), /nest at most/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a', { members: ['dr', 'dr'] })] }), /listed twice/)
  assert.match(refused(s, { op: 'setVcas', vcas: [v('a', { attrs: { gain: 'yes' as never } })] }), /attribute gain/)
  const one = must(s, { op: 'setVcas', vcas: [v('a', { keepMe: 7 })] })
  assert.equal((readVcas(one)[0] as Record<string, unknown>).keepMe, 7, 'unknown keys of an entry are kept')
  const none = must(one, { op: 'setVcas', vcas: [] })
  assert.equal('vcas' in none, false)
  assert.equal(vcaListProblem('x'), 'VCAs must be a list')
  // A list this build cannot read is never applied and never rewritten.
  const odd = { ...s, vcas: [{ id: 'q' }] } as MusicSection
  assert.equal(vcasUnreadable(odd), true)
  assert.deepEqual(readVcas(odd), [])
  assert.equal('vcas' in applyVcas(odd), false)
  assert.deepEqual(odd.vcas, [{ id: 'q' }])
})

test('relative level: a VCA moves its members by the same dB and leaves their own faders alone (no summing)', () => {
  let s = must(base(), addVcaCommand(base(), { id: 'rhythm', name: 'Rhythm', members: ['dr', 'bs'] }))
  s = must(s, setVcaCommand(s, 'rhythm', { gainDb: 3 }, 'Move VCA'))
  // stored faders unchanged
  assert.equal(tr(s, 'dr').gainDb, -6)
  assert.equal(tr(s, 'bs').gainDb, 0)
  const played = applyVcas(s)
  assert.equal(tr(played, 'dr').gainDb, -3)
  assert.equal(tr(played, 'bs').gainDb, 3)
  assert.equal(tr(played, 'vx').gainDb, -3, 'non-member untouched')
  assert.equal('vcas' in played, false)
  assert.equal(played.tracks.length, 3, 'no bus is added: the VCA sums nothing')
  // the engine graph: same tracks, gains = fader + VCA
  const g = sectionToGraph(played, () => undefined)
  assert.equal(g.ok, true)
  const gt = (g as { value: { tracks: Array<{ id: string; gain: number; mute: boolean }> } }).value.tracks
  assert.deepEqual(gt.map((t) => t.id).sort(), ['bs', 'dr', 'vx'])
  assert.ok(Math.abs(gt.find((t) => t.id === 'dr')!.gain - dbToGain(-3)) < 1e-6, JSON.stringify(gt))
  assert.ok(Math.abs(gt.find((t) => t.id === 'bs')!.gain - dbToGain(3)) < 1e-6)
  // idempotent: applying the played section again changes nothing
  assert.equal(applyVcas(played), played)
  // a member's own fader still moves on its own under the VCA
  const s2 = must(s, { op: 'setTrack', id: 'dr', gainDb: -10 })
  assert.equal(tr(applyVcas(s2), 'dr').gainDb, -7)
})

test('undo: each VCA edit is one step and stepping back restores the previous mix exactly', () => {
  const s0 = must(base(), addVcaCommand(base(), { id: 'rhythm', name: 'Rhythm', members: ['dr', 'bs'] }))
  const cmd = setVcaCommand(s0, 'rhythm', { gainDb: -4.5, mute: true }, 'Move VCA')
  assert.equal(cmd.op, 'setVcas', 'one command = one undo step')
  const s1 = must(s0, cmd)
  assert.deepEqual(applyVcas(s0).tracks, base().tracks, 'before: the mix is the plain faders')
  assert.equal(tr(applyVcas(s1), 'dr').mute, true)
  // the music undo restores the previous section object; nothing else was touched
  assert.deepEqual(s1.tracks, s0.tracks)
  // removing the VCA puts every member back on its own fader
  const s2 = must(s1, removeVcaCommand(s1, 'rhythm'))
  assert.deepEqual(applyVcas(s2).tracks, base().tracks)
})

test('mute, solo and group attributes', () => {
  let s = must(base(), addVcaCommand(base(), { id: 'r', name: 'R', members: ['dr', 'bs'] }))
  s = must(s, setVcaCommand(s, 'r', { gainDb: -2, mute: true, solo: true }))
  let p = applyVcas(s)
  assert.equal(tr(p, 'dr').mute, true)
  assert.equal(tr(p, 'dr').solo, true)
  // attributes off: the VCA passes nothing of that kind
  s = must(s, setVcaCommand(s, 'r', { attrs: { gain: false, mute: false } }))
  p = applyVcas(s)
  assert.equal(tr(p, 'dr').gainDb, -6)
  assert.equal(tr(p, 'dr').mute, false)
  assert.equal(tr(p, 'dr').solo, true)
  // a muted VCA silences its members in the engine graph; the other track still plays
  s = must(s, setVcaCommand(s, 'r', { attrs: {}, solo: false }))
  const g = sectionToGraph(applyVcas(s), () => undefined) as { ok: true; value: { tracks: Array<{ id: string; mute: boolean }> } }
  assert.equal(g.value.tracks.find((t) => t.id === 'dr')!.mute, true)
  assert.equal(g.value.tracks.find((t) => t.id === 'vx')!.mute, false)
})

test('nested groups: a parent VCA moves everything its children control; each VCA counts once per track', () => {
  let s = base()
  s = must(s, addVcaCommand(s, { id: 'all', name: 'All', members: ['vx'] }))
  s = must(s, addVcaCommand(s, { id: 'r', name: 'R', members: ['dr', 'bs'], parent: 'all' }))
  s = must(s, addVcaCommand(s, { id: 'kick', name: 'Kick', members: ['dr'], parent: 'r' }))
  s = must(s, setVcaCommand(s, 'all', { gainDb: -1 }))
  s = must(s, setVcaCommand(s, 'r', { gainDb: 2 }))
  s = must(s, setVcaCommand(s, 'kick', { gainDb: 0.5 }))
  const vcas = readVcas(s)
  // dr: in r and kick (kick -> r -> all): all + r + kick, r counted once
  assert.equal(vcaEffect(vcas, 'dr').offsetDb, -1 + 2 + 0.5)
  assert.equal(vcaEffect(vcas, 'bs').offsetDb, -1 + 2)
  assert.equal(vcaEffect(vcas, 'vx').offsetDb, -1)
  assert.deepEqual(vcaTrackIds(vcas, 'all').sort(), ['bs', 'dr', 'vx'])
  assert.deepEqual(vcaTrackIds(vcas, 'kick'), ['dr'])
  // parent mute reaches the grandchildren
  s = must(s, setVcaCommand(s, 'all', { mute: true }))
  assert.equal(tr(applyVcas(s), 'dr').mute, true)
  // removing the middle VCA hands its children to its parent
  const s2 = must(s, removeVcaCommand(s, 'r'))
  assert.equal(readVcas(s2).find((v) => v.id === 'kick')!.parent, 'all')
  // assign / unassign
  const s3 = must(s2, assignVcaCommand(s2, 'kick', ['bs'], true))
  assert.deepEqual(readVcas(s3).find((v) => v.id === 'kick')!.members, ['dr', 'bs'])
  const s4 = must(s3, assignVcaCommand(s3, 'kick', ['dr'], false))
  assert.deepEqual(readVcas(s4).find((v) => v.id === 'kick')!.members, ['bs'])
})

test('fold to faders keeps the mix and resets the VCA in one step; refused for a locked member', () => {
  let s = must(base(), addVcaCommand(base(), { id: 'r', name: 'R', members: ['dr', 'bs'] }))
  s = must(s, setVcaCommand(s, 'r', { gainDb: 4 }))
  const before = applyVcas(s).tracks.map((t) => t.gainDb)
  const fold = foldVcaCommand(s, 'r')!
  assert.equal(fold.op, 'batch')
  const f = must(s, fold)
  assert.equal(readVcas(f)[0].gainDb, 0)
  assert.equal(tr(f, 'dr').gainDb, -2)
  assert.deepEqual(applyVcas(f).tracks.map((t) => t.gainDb), before)
  const locked = must(s, { op: 'setTrack', id: 'bs', locked: true })
  assert.equal(foldVcaCommand(locked, 'r'), null)
  assert.equal(foldVcaCommand(f, 'r'), null, 'nothing to fold at 0 dB')
})

// ---- automation -------------------------------------------------------------------------------------------------

/** Deterministic pseudo-random lane: linear and hold points. */
function lane(seed: number, n: number, span: number): number[] {
  let x = seed
  const rnd = (): number => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
  const out: number[] = []
  let at = Math.floor(rnd() * 50)
  for (let i = 0; i < n; i++) {
    out.push(at, Math.round((rnd() * 24 - 18) * 100) / 100, rnd() < 0.35 ? 1 : 0)
    at += 1 + Math.floor(rnd() * span)
  }
  return out
}

test('sumVolumeLanes is exact at every sample against the engine evaluation of each lane', () => {
  const { min, max } = automationRange('volume')
  for (let seed = 1; seed <= 25; seed++) {
    const lanes = [lane(seed, 12, 40), lane(seed * 7 + 3, 9, 60), ...(seed % 3 === 0 ? [lane(seed * 13 + 1, 5, 90)] : [])]
    const sum = sumVolumeLanes(lanes)!
    const last = Math.max(...lanes.map((l) => l[l.length - 3])) + 10
    for (let x = 0; x <= last; x++) {
      const want = Math.min(max, Math.max(min, lanes.reduce((a, l) => a + snapshotValueAt(l, x), 0)))
      const got = snapshotValueAt(sum, x)
      assert.ok(Math.abs(got - want) < 1e-9, `seed ${seed} sample ${x}: ${got} vs ${want}`)
    }
  }
  assert.equal(sumVolumeLanes([]), null)
})

const pts = (...p: Array<[number, number, 'linear' | 'hold']>) => p.map(([pos, v, k]) => ({ pos, v, e: { k } }))

test('VCA automation: the VCA lane is summed into each member lane, sample-exact; the VCA curve never reaches the engine', () => {
  let s = must(base(), addVcaCommand(base(), { id: 'r', name: 'R', members: ['dr', 'bs'] }))
  // a volume lane on the VCA (allowed: VCA ids take volume lanes) and one on Drums
  s = must(s, { op: 'automationAddPoint', curveId: 'rv', pos: 0, v: 0, create: { target: 'r', prop: 'volume', anchor: 'absolute' } })
  s = must(s, { op: 'automationAddPoint', curveId: 'rv', pos: 4800, v: -12 })
  s = must(s, { op: 'automationSetPoint', curveId: 'rv', pos: 4800, e: { k: 'hold' } })
  s = must(s, { op: 'automationAddPoint', curveId: 'rv', pos: 9600, v: 3 })
  s = must(s, { op: 'automationAddPoint', curveId: 'dv', pos: 1000, v: -3, create: { target: 'dr', prop: 'volume', anchor: 'absolute' } })
  s = must(s, { op: 'automationAddPoint', curveId: 'dv', pos: 7000, v: 2 })
  assert.match(refused(s, { op: 'automationAddPoint', curveId: 'rp', pos: 0, v: 0, create: { target: 'r', prop: 'pan', anchor: 'absolute' } }), /track is not there/)
  const played = applyVcas(s)
  const snap = buildAutomationSnapshot(played, { gen: 1 })
  assert.equal(snap.lanes.some((l) => l.track === 'r'), false)
  const dr = snap.lanes.find((l) => l.track === 'dr')!
  const bs = snap.lanes.find((l) => l.track === 'bs')!
  assert.equal(played.automation!.filter((c) => c.target === 'dr').length, 1, 'one lane per member')
  assert.equal(played.automation!.find((c) => c.target === 'dr')!.id, 'dv', 'the member keeps its lane id')
  const rv = compileCurve(s.automation!.find((c) => c.id === 'rv')!)!
  const dv = compileCurve(s.automation!.find((c) => c.id === 'dv')!)!
  for (let x = 0; x <= 12000; x++) {
    assert.ok(Math.abs(snapshotValueAt(dr.pts, x) - (snapshotValueAt(rv, x) + snapshotValueAt(dv, x))) < 1e-9, `dr @${x}`)
    assert.ok(Math.abs(snapshotValueAt(bs.pts, x) - snapshotValueAt(rv, x)) < 1e-9, `bs @${x}`)
  }
  assert.equal(snap.lanes.some((l) => l.track === 'vx'), false)
  // VCA gain attribute off: its lane is not passed on either
  const off = applyVcas(must(s, setVcaCommand(s, 'r', { attrs: { gain: false } })))
  assert.equal(off.automation!.find((c) => c.target === 'bs'), undefined)
  // removing the VCA removes its lane in the same step
  const gone = must(s, removeVcaCommand(s, 'r'))
  assert.equal(gone.automation!.some((c) => c.target === 'r'), false)
})

test('musical VCA lanes follow the tempo map', () => {
  let s = must(base(), addVcaCommand(base(), { id: 'r', name: 'R', members: ['bs'] }))
  s = must(s, { op: 'setTempo', tick: 0, bpm: 90 })
  const curve: AutomationCurve = { id: 'rv', prop: 'volume', target: 'r', anchor: 'musical', points: pts([0, -6, 'linear'], [960, 0, 'linear'], [1920, -20, 'hold']) }
  s = { ...s, automation: [curve] }
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const want = compileCurve(curve, tempo)!
  const lanes = buildAutomationSnapshot(applyVcas(s), { gen: 1 }).lanes
  const bs = lanes.find((l) => l.track === 'bs')!
  for (let x = 0; x < tempo.ticksToSamples(2400); x += 7) assert.ok(Math.abs(snapshotValueAt(bs.pts, x) - snapshotValueAt(want, x)) < 1e-9)
})

test('empty section and sections without VCAs pass through unchanged', () => {
  const e = emptyMusicSection()
  assert.equal(applyVcas(e), e)
  const s = base()
  assert.equal(applyVcas(s), s)
})
