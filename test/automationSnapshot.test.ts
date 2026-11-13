// DAW-E7b cp2 (TS half): the automation snapshot sent to the audio service. Per-sample values of the reference evaluator
// match the curve exactly for linear ramps, follow eased curves, hold, and leave out off / overridden / missing-plugin lanes.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { automationAtSample, type AutomationCurve } from '../src/shared/music/automation'
import { SNAPSHOT_TESS_SAMPLES, buildAutomationSnapshot, snapshotProblem, snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { newSlot } from '../src/shared/plugins/pluginState'
import type { PluginDescription } from '../src/shared/plugins/scan'
import { TempoMap } from '../src/shared/music/timebase'

const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }

function section(curves: AutomationCurve[]): MusicSection {
  let s = emptyMusicSection()
  const r = applyMusicCommand(s, { op: 'addTrack', id: 't1', name: 'Bass' })
  assert.ok(r.ok)
  s = r.section
  const r2 = applyMusicCommand(s, { op: 'setPluginSlots', target: 't1', slots: [newSlot('s1', STUB)] })
  assert.ok(r2.ok)
  return { ...r2.section, automation: curves }
}
const lin = { k: 'linear' } as const

test('a linear ramp evaluates to the exact per-sample values (any block split)', () => {
  const c: AutomationCurve = { id: 'm', prop: 'pluginMix', target: 't1', anchor: 'absolute', param: { slot: 's1' }, points: [{ pos: 1000, v: 0, e: lin }, { pos: 1000 + 4096, v: 1, e: lin }] }
  const snap = buildAutomationSnapshot(section([c]), { gen: 1, installed: [STUB] })
  assert.equal(snapshotProblem(snap), null)
  assert.deepEqual(snap.lanes[0], { track: 't1', kind: 'pluginMix', slot: 's1', pts: [1000, 0, 0, 5096, 1, 0] })
  for (let n = 0; n < 6000; n++) {
    const expected = n <= 1000 ? 0 : n >= 5096 ? 1 : (n - 1000) / 4096
    assert.equal(snapshotValueAt(snap.lanes[0].pts, n), expected, `sample ${n}`)
    assert.equal(snapshotValueAt(snap.lanes[0].pts, n), automationAtSample(c, n, 0))
  }
})

test('eased curves are tessellated onto the curve; hold holds; musical points follow the tempo map', () => {
  const eased: AutomationCurve = { id: 'v', prop: 'volume', target: 't1', anchor: 'absolute', points: [{ pos: 0, v: -60, e: { k: 'inOut' } }, { pos: 48000, v: 0, e: { k: 'hold' } }, { pos: 96000, v: -6, e: lin }] }
  const snap = buildAutomationSnapshot(section([eased]), { gen: 2 })
  const pts = snap.lanes[0].pts
  for (let i = 0; i < pts.length; i += 3) if (pts[i] < 48000) assert.equal(pts[i + 1], automationAtSample(eased, pts[i], 0))
  for (let s = 0; s < 48000; s += 997) assert.ok(Math.abs(snapshotValueAt(pts, s) - automationAtSample(eased, s, 0)) < 0.05, `near the eased curve at ${s}`)
  assert.equal(pts.length / 3, 48000 / SNAPSHOT_TESS_SAMPLES + 2)
  assert.equal(snapshotValueAt(pts, 95999), 0, 'hold keeps the value up to the next point')
  assert.equal(snapshotValueAt(pts, 96000), -6)
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const musical: AutomationCurve = { id: 'p', prop: 'pan', target: 't1', anchor: 'musical', points: [{ pos: 0, v: -1, e: lin }, { pos: 960, v: 1, e: lin }] }
  assert.equal(buildAutomationSnapshot(section([musical]), { gen: 3 }).lanes.length, 0, 'musical lane needs the tempo map')
  const m = buildAutomationSnapshot(section([musical]), { gen: 3, tempo }).lanes[0]
  assert.deepEqual(m.pts, [0, -1, 0, Math.round(tempo.ticksToSamples(960)), 1, 0])
})

test('off mode, a live override, a missing plugin and video targets leave the lane out', () => {
  const vol: AutomationCurve = { id: 'v', prop: 'volume', target: 't1', anchor: 'absolute', points: [{ pos: 0, v: -6, e: lin }] }
  const par: AutomationCurve = { id: 'q', prop: 'pluginParam', target: 't1', anchor: 'absolute', param: { slot: 's1', id: 7 }, points: [{ pos: 0, v: 0.5, e: lin }] }
  const vid: AutomationCurve = { id: 'x', prop: 'opacity', target: 't1', anchor: 'absolute', points: [{ pos: 0, v: 0.5, e: lin }] }
  const s = section([vol, par, vid])
  assert.deepEqual(buildAutomationSnapshot(s, { gen: 1, installed: [STUB] }).lanes.map((l) => [l.kind, l.param]), [['volume', undefined], ['pluginParam', 7]])
  assert.equal(buildAutomationSnapshot(s, { gen: 1, installed: [STUB], modeOf: () => 'off' }).lanes.length, 0)
  assert.deepEqual(buildAutomationSnapshot(s, { gen: 1, installed: [STUB], overridden: new Set(['v']) }).lanes.map((l) => l.kind), ['pluginParam'])
  assert.deepEqual(buildAutomationSnapshot(s, { gen: 1, installed: [] }).lanes.map((l) => l.kind), ['volume'])
})

test('the protocol check refuses bad snapshots', () => {
  const ok = { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [0, -6, 0, 10, 0, 1] }] }
  assert.equal(snapshotProblem(ok), null)
  const bad = [
    { gen: -1, lanes: [] },
    { gen: 1, lanes: [{ track: 't1', kind: 'nope', pts: [0, 0, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [0, 99, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [10, 0, 0, 10, 0, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [0, NaN, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [0, 0, 2] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'pluginMix', pts: [0, 0, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'pluginParam', slot: 's1', pts: [0, 0, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', slot: 's1', pts: [0, 0, 0] }] },
    { gen: 1, lanes: [{ track: 't1', kind: 'volume', pts: [] }] }
  ]
  for (const b of bad) assert.notEqual(snapshotProblem(b), null, JSON.stringify(b))
})
