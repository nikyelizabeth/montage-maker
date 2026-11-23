import test from 'node:test'
import assert from 'node:assert/strict'
import { planGainStaging, detectMasking, planMixTools, mixPlanToCommand, type MixTrackMeasure } from '../src/shared/music/mixTools'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'

const m = (trackId: string, over: Partial<MixTrackMeasure> = {}): MixTrackMeasure => ({
  trackId,
  name: trackId.toUpperCase(),
  gainDb: 0,
  peakDb: -2,
  rmsDb: -14,
  ...over
})
let n = 0
const newId = (): string => `ins${++n}`

test('gain staging moves hot and quiet tracks to the headroom target, leaves close ones, skips muted/unanalysed', () => {
  const steps = planGainStaging(
    [m('hot', { peakDb: -1 }), m('quiet', { peakDb: -20 }), m('ok', { peakDb: -6 }), m('mut', { peakDb: -1, muted: true }), m('none', { peakDb: null })],
    { target: 'neutral' }
  )
  assert.deepEqual(steps.map((s) => [s.trackId, s.toDb]), [['hot', -5], ['quiet', 12]])
  assert.equal(steps[0].command.op, 'setTrack')
})

test('masking flags two loud tracks sharing a band; the quieter one yields; separate bands do not collide', () => {
  const low = [-30, -30, -10, -30, -30, -30, -30, -30]
  const hi = [-30, -30, -30, -30, -30, -30, -10, -30]
  const f = detectMasking([m('a', { bandsDb: low }), m('b', { bandsDb: low.map((x) => x - 1) }), m('c', { bandsDb: hi })])
  assert.equal(f.length, 1)
  assert.equal(f[0].band, 2)
  assert.equal(f[0].hz, 250)
  assert.equal(f[0].yielder, 'b')
})

test('plan is a single undoable batch that applies through the real music model', () => {
  const s0 = emptyMusicSection()
  let raw: unknown = s0
  for (const id of ['a', 'b']) {
    const r = applyMusicCommand(raw, { op: 'addTrack', id, name: id })
    assert.ok(r.ok)
    raw = (r as { section: unknown }).section
  }
  const band = [-30, -30, -10, -30, -30, -30, -30, -30]
  const plan = planMixTools(
    [m('a', { peakDb: -1, bandsDb: band }), m('b', { peakDb: -1, bandsDb: band.map((x) => x - 1) })],
    { target: 'neutral' },
    newId
  )
  assert.ok(plan.steps.some((s) => s.kind === 'masking-eq'))
  const cmd = mixPlanToCommand(plan)
  assert.equal(cmd?.op, 'batch')
  const res = applyMusicCommand(raw, cmd!)
  assert.ok(res.ok, res.ok ? '' : res.reason)
  const sec = (res as { section: { tracks: Array<{ id: string; gainDb: number; inserts?: unknown[] }> } }).section
  assert.equal(sec.tracks.find((t) => t.id === 'a')?.gainDb, -5)
  assert.equal(sec.tracks.find((t) => t.id === 'b')?.inserts?.length, 1)
})

test('nothing selected means no command (never applied silently)', () => {
  const plan = planMixTools([m('a', { peakDb: -1 })], { target: 'neutral' }, newId)
  assert.equal(mixPlanToCommand(plan, new Set()), null)
})
