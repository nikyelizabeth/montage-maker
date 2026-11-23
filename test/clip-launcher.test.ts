// MX-clip-launcher: pure launcher model, quantized launch on the project tempo map, follow actions, setLauncher command.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TempoMap } from '../src/shared/music/timebase'
import {
  emptyLauncher, launcherProblem, launchPlacements, planSession, quantizeLaunchTick, readLauncher, scheduleLaunch, sectionClipLengthTicks, withSessionActions,
  type LauncherData, type PlanOptions
} from '../src/shared/music/clipLauncher'
import { buildGraphDescription, withLauncherClips } from '../src/shared/audioGraph'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { musicOpFamily } from '../src/shared/music/musicModelComplexityHelpers'

const SR = 48000
const BAR = 1920 // 4/4, 480 ticks per quarter
const map = (tempo: Array<{ tick: number; bpm: number; ramp?: boolean }> = [{ tick: 0, bpm: 120 }]) => new TempoMap({ tempo, sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const L = (over: Partial<LauncherData> = {}): LauncherData => ({
  scenes: [{ id: 's1', name: 'A' }, { id: 's2', name: 'B' }, { id: 's3', name: 'C' }],
  slots: [
    { trackId: 't1', sceneId: 's1', clipRef: 'c1', follow: { kind: 'nextScene' } },
    { trackId: 't1', sceneId: 's2', clipRef: 'c2', follow: { kind: 'stop' } },
    { trackId: 't2', sceneId: 's1', clipRef: 'c3', follow: { kind: 'repeat' } }
  ],
  ...over
})
const opts = (lens: Record<string, number>, horizonTick: number, quant?: PlanOptions['quant']): PlanOptions => ({
  horizonTick, quant, clipLengthTicks: (_t, clip) => lens[clip]
})

test('quantize: bar, beat grid and none land on the next edge (a tick on the edge launches now)', () => {
  const m = map()
  assert.equal(quantizeLaunchTick(m, 1, 'bar'), BAR)
  assert.equal(quantizeLaunchTick(m, BAR, 'bar'), BAR)
  assert.equal(quantizeLaunchTick(m, BAR + 1, 'bar'), 2 * BAR)
  assert.equal(quantizeLaunchTick(m, 481, 480), 960)
  assert.equal(quantizeLaunchTick(m, 480, 480), 480)
  assert.equal(quantizeLaunchTick(m, 123, 'none'), 123)
})

test('quantize follows the tempo map including a ramp (bar line is in ticks, samples come from the map)', () => {
  const m = map([{ tick: 0, bpm: 100, ramp: true }, { tick: 3840, bpm: 140 }])
  const t = quantizeLaunchTick(m, 2000, 'bar')
  assert.equal(t, 3840)
  const ev = scheduleLaunch(m, 2000, 'bar', L(), 't1', 's1', () => BAR)!
  assert.equal(ev.startTick, 3840)
  const p = launchPlacements(m, [ev])[0]!
  assert.equal(p.startSample, m.ticksToSamples(3840))
  assert.equal(p.lengthSamples, m.ticksToSamples(3840 + BAR) - m.ticksToSamples(3840))
})

test('launching a scene runs every slot of the scene at the quantized bar; follow nextScene continues, then stops', () => {
  const ev = planSession(map(), L(), [{ atTick: 100, kind: 'launchScene', sceneId: 's1' }], opts({ c1: BAR, c2: BAR, c3: BAR }, 8 * BAR, 'bar'))
  const t1 = ev.filter((e) => e.trackId === 't1')
  assert.deepEqual(t1.map((e) => [e.sceneId, e.startTick, e.endTick, e.cause]), [['s1', BAR, 2 * BAR, 'launch'], ['s2', 2 * BAR, 3 * BAR, 'follow']])
  const t2 = ev.filter((e) => e.trackId === 't2')
  assert.equal(t2[0]!.startTick, BAR)
  assert.equal(t2.length, 7, 'repeat follows until the horizon')
  assert.ok(t2.every((e, i) => e.startTick === BAR * (i + 1)))
})

test('a later launch cuts the run in progress and drops its follow-on', () => {
  const ev = planSession(
    map(), L(),
    [{ atTick: 0, kind: 'launchSlot', trackId: 't1', sceneId: 's1' }, { atTick: BAR + 10, kind: 'stopTrack', trackId: 't1' }],
    opts({ c1: 4 * BAR, c2: BAR, c3: BAR }, 20 * BAR, 'bar')
  )
  const t1 = ev.filter((e) => e.trackId === 't1' && e.clipId)
  assert.equal(t1.length, 1)
  assert.deepEqual([t1[0]!.startTick, t1[0]!.endTick, t1[0]!.cut], [0, 2 * BAR, true])
  assert.ok(ev.some((e) => e.sceneId === null && e.startTick === 2 * BAR), 'the stop is listed')
})

test('empty slot, dangling clip, unknown follow kind and last scene all end quietly', () => {
  const l = L({ slots: [{ trackId: 't1', sceneId: 's3', clipRef: 'c1', follow: { kind: 'nextScene' } }, { trackId: 't2', sceneId: 's1', clipRef: 'gone', follow: { kind: 'wibble' } }] })
  const ev = planSession(map(), l, [{ atTick: 0, kind: 'launchScene', sceneId: 's3' }, { atTick: 0, kind: 'launchSlot', trackId: 't2', sceneId: 's1' }, { atTick: 0, kind: 'launchSlot', trackId: 't9', sceneId: 's1' }], opts({ c1: BAR }, 9 * BAR, 'bar'))
  assert.deepEqual(ev.map((e) => [e.trackId, e.sceneId]), [['t1', 's3']], 'last scene has no next; dangling clip is silence; no slot = nothing')
})

test('same input = same plan (deterministic) and stopAll stops every track', () => {
  const acts = [{ atTick: 5, kind: 'launchScene', sceneId: 's1' }, { atTick: 3 * BAR, kind: 'stopAll' }] as const
  const a = planSession(map(), L(), acts, opts({ c1: BAR, c2: BAR, c3: BAR }, 9 * BAR))
  const b = planSession(map(), L(), acts, opts({ c1: BAR, c2: BAR, c3: BAR }, 9 * BAR))
  assert.deepEqual(a, b)
  assert.ok(a.every((e) => e.clipId === null || e.endTick <= 3 * BAR))
})

test('event count is capped', () => {
  const l = L({ slots: [{ trackId: 't2', sceneId: 's1', clipRef: 'c3', follow: { kind: 'repeat' } }] })
  const ev = planSession(map(), l, [{ atTick: 0, kind: 'launchScene', sceneId: 's1' }], opts({ c3: 1 }, 1e9, 'none'))
  assert.equal(ev.length, 4096)
})

test('validation: caps, duplicates, missing scene, bad quantize; read returns null when unreadable', () => {
  assert.equal(launcherProblem(emptyLauncher()), null)
  assert.match(launcherProblem({ scenes: [], slots: [{ trackId: 't', sceneId: 'x', clipRef: 'c' }] })!, /scene that does not exist/)
  assert.match(launcherProblem({ ...L(), slots: [...L().slots, L().slots[0]] })!, /one slot per scene/)
  assert.match(launcherProblem({ ...L(), quant: 0 })!, /quantize/)
  assert.match(launcherProblem({ scenes: Array.from({ length: 65 }, (_, i) => ({ id: `s${i}`, name: '' })), slots: [] })!, /at most 64/)
  assert.equal(readLauncher({ nope: 1 }), null)
  assert.ok(readLauncher(L()))
})

function sectionWithClips(): MusicSection {
  const s = emptyMusicSection()
  const clip = (id: string, length: number) => ({ id, media: { kind: 'music', id: 'src' }, sourceStart: 0, length, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0 })
  const track = (id: string, clips: unknown[]) => ({ id, type: 'audio', name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips })
  return { ...s, tracks: [track('t1', [clip('c1', SR * 2), clip('c2', SR)]), track('t2', [clip('c3', SR)])] } as unknown as MusicSection
}

test('setLauncher: one command, clip must be on the slot track, null removes, undo label, unknown siblings kept', () => {
  assert.equal(musicOpFamily('setLauncher'), 'launcher')
  const s = sectionWithClips()
  const ok = applyMusicCommand(s, { op: 'setLauncher', launcher: L() })
  assert.ok(ok.ok, ok.ok ? '' : ok.reason)
  if (!ok.ok) return
  assert.deepEqual((ok.section.launcher as LauncherData).scenes.length, 3)
  const bad = applyMusicCommand(s, { op: 'setLauncher', launcher: L({ slots: [{ trackId: 't2', sceneId: 's1', clipRef: 'c1' }] }) })
  assert.ok(!bad.ok && /not on its track/.test(bad.reason))
  const noTrack = applyMusicCommand(s, { op: 'setLauncher', launcher: L({ slots: [{ trackId: 'zz', sceneId: 's1', clipRef: 'c1' }] }) })
  assert.ok(!noTrack.ok)
  const gone = applyMusicCommand(ok.section, { op: 'setLauncher', launcher: null })
  assert.ok(gone.ok && gone.section.launcher === undefined)
  const keepsUnknown = applyMusicCommand(s, { op: 'setLauncher', launcher: { ...L(), future: { x: 1 } } })
  assert.ok(keepsUnknown.ok && (keepsUnknown.section.launcher as Record<string, unknown>).future !== undefined)
})

test('sectionClipLengthTicks gives the clip length on the map; export placements use the same plan', () => {
  const s = sectionWithClips()
  const m = map()
  const len = sectionClipLengthTicks(m, s.tracks)
  assert.equal(Math.round(len('t1', 'c1', 0)!), 1920) // 2 s at 120 bpm = 4 beats = 1920 ticks
  assert.equal(len('t1', 'nope', 0), undefined)
  const ev = planSession(m, L(), [{ atTick: 0, kind: 'launchSlot', trackId: 't1', sceneId: 's1' }], { horizonTick: 4 * BAR, quant: 'bar', clipLengthTicks: len })
  const p = launchPlacements(m, ev)
  assert.equal(p[0]!.startSample, 0)
  assert.equal(p[0]!.lengthSamples, SR * 2)
  assert.equal(p[1]!.clipId, 'c2')
  assert.equal(p[1]!.startSample, SR * 2, 'follow starts exactly where the first clip ends')
})

test('export: launched scene through the offline graph equals the same clips placed by hand (tempo ramp too)', () => {
  for (const m of [map(), map([{ tick: 0, bpm: 100, ramp: true }, { tick: 3840, bpm: 140 }])]) {
    const plan = planSession(m, L(), [{ atTick: 10, kind: 'launchScene', sceneId: 's1' }], opts({ c1: BAR, c2: BAR, c3: BAR }, 6 * BAR))
    const placed = launchPlacements(m, plan)
    assert.ok(placed.length >= 3)
    const src = (_t: string, clip: string) => ({ kind: 'audio' as const, handle: clip === 'c1' ? 1 : clip === 'c2' ? 2 : 3, offset: 7 })
    const base = { sampleRate: SR, tracks: [{ id: 't1', clips: [] }, { id: 't2', clips: [] }] }
    const viaLauncher = buildGraphDescription(withLauncherClips(base, placed, src))
    const byHand = buildGraphDescription({
      ...base,
      tracks: base.tracks.map((t) => ({ ...t, clips: placed.filter((p) => p.trackId === t.id).map((p) => ({ id: `launch:${p.trackId}:${p.clipId}:${p.startSample}`, startSample: p.startSample, lengthSamples: p.lengthSamples, source: src(p.trackId, p.clipId) })) }))
    })
    assert.deepEqual(viaLauncher, byHand)
    assert.equal(base.tracks[0]!.clips.length, 0, 'the section passed in is not changed')
  }
  const same = { sampleRate: SR, tracks: [{ id: 't1', clips: [] }] }
  assert.equal(withSessionActions(same, map(), L(), [], { horizonTick: BAR }), same, 'no actions = input unchanged')
  assert.equal(withLauncherClips(same, [{ trackId: 't1', clipId: 'x', startSample: 0, lengthSamples: 10 }], () => undefined), same, 'dangling clip adds nothing')
})

test('export entry withSessionActions: scene + tick list equals hand-placed clips (tempo ramp too)', () => {
  for (const m of [map(), map([{ tick: 0, bpm: 100, ramp: true }, { tick: 3840, bpm: 140 }])]) {
    const clip = (id: string, handle: number) => ({ id, startSample: SR * 100, lengthSamples: SR * 2, source: { kind: 'audio' as const, handle, offset: 3 } })
    // Source clips live far past the horizon (the arrangement); the launcher only reuses their length and source.
    const base = { sampleRate: SR, tracks: [{ id: 't1', clips: [clip('c1', 1), clip('c2', 2)] }, { id: 't2', clips: [clip('c3', 3)] }] }
    const out = withSessionActions(base, m, L(), [{ atTick: 10, kind: 'launchScene', sceneId: 's1' }], { horizonTick: 6 * BAR, quant: 'bar' })
    const len = (t: string, c: string, st: number) => m.samplesToTicks(m.ticksToSamplesExact(st) + base.tracks.find((x) => x.id === t)!.clips.find((x) => x.id === c)!.lengthSamples) - st
    const plan = planSession(m, L(), [{ atTick: 10, kind: 'launchScene', sceneId: 's1' }], { horizonTick: 6 * BAR, quant: 'bar', clipLengthTicks: len })
    const placed = launchPlacements(m, plan)
    assert.ok(placed.length >= 3)
    const byHand = buildGraphDescription({
      ...base,
      tracks: base.tracks.map((t) => ({ ...t, clips: [...t.clips, ...placed.filter((p) => p.trackId === t.id).map((p) => ({ id: `launch:${p.trackId}:${p.clipId}:${Math.round(p.startSample)}`, startSample: p.startSample, lengthSamples: p.lengthSamples, source: t.clips.find((c) => c.id === p.clipId)!.source }))] }))
    })
    assert.deepEqual(buildGraphDescription(out), byHand)
    assert.equal(base.tracks[0]!.clips.length, 2, 'the section passed in is not changed')
  }
})
