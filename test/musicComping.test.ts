import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, readMusic, type MusicCommand, type MusicSection, type MusicSource } from '../src/shared/music/model'
import { autoCrossfades, compRegions, picksWithNewPick, takeLaneRows, takesFromPasses, toTake, type CompPick, type MusicTake, type NewTake } from '../src/shared/music/comping'
import { expectedTakes, type RecWindow } from '../src/shared/music/punch'

const src: MusicSource = { id: 's1', ref: 'C:\\a\\x.wav', name: 'x.wav', duration: 2, channels: 2, sampleRate: 44100 }

function ok(raw: unknown, cmd: MusicCommand): unknown {
  const r = applyMusicCommand(raw, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
const sectionOf = (raw: unknown): MusicSection => {
  const r = readMusic(raw)
  if (r.status !== 'ok') assert.fail(`music did not read as ok: ${r.status}`)
  return r.section
}
const plain = (raw: unknown): Record<string, unknown> => JSON.parse(JSON.stringify(raw)) as Record<string, unknown>

/** A track with one source (s1) and no takes yet. */
function base(): unknown {
  const raw = ok(undefined, { op: 'addTrack', id: 't1', name: 'Audio 1' })
  return ok(raw, { op: 'addClip', trackId: 't1', source: src, clip: { id: 'c0', media: { kind: 'music', id: 's1' }, length: 96000, start: 0 } })
}
/** Three takes of the same 1000-sample range, from the source s1. */
const threeTakes = (): NewTake[] => [
  { id: 'A', sourceId: 's1', start: 0, length: 1000 },
  { id: 'B', sourceId: 's1', start: 0, length: 1000 },
  { id: 'C', sourceId: 's1', start: 0, length: 1000 },
]
const threeTakeRaw = (): unknown => ok(base(), { op: 'addTakes', trackId: 't1', laneId: 'lane1', takes: threeTakes() })
const PICKS: CompPick[] = [
  { takeId: 'A', start: 0, end: 300 },
  { takeId: 'B', start: 300, end: 700 },
  { takeId: 'C', start: 700, end: 1000 },
]

test('a comp of three takes produces the expected region list, and a later pick paints over earlier ones', () => {
  const takes: MusicTake[] = threeTakes().map(toTake)
  assert.deepEqual(compRegions(takes, PICKS), [
    { takeId: 'A', start: 0, end: 300 },
    { takeId: 'B', start: 300, end: 700 },
    { takeId: 'C', start: 700, end: 1000 }
  ])
  assert.deepEqual(compRegions(takes, [...PICKS, { takeId: 'A', start: 650, end: 750 }]), [
    { takeId: 'A', start: 0, end: 300 },
    { takeId: 'B', start: 300, end: 650 },
    { takeId: 'A', start: 650, end: 750 },
    { takeId: 'C', start: 750, end: 1000 }
  ])
  // picks are clipped to the take's range, and adjacent regions of one take are merged
  assert.deepEqual(compRegions(takes, [{ takeId: 'A', start: -50, end: 400 }, { takeId: 'A', start: 400, end: 2000 }]), [{ takeId: 'A', start: 0, end: 1000 }])
  assert.throws(() => compRegions(takes, [{ takeId: 'Z', start: 0, end: 10 }]), /no take Z/)
})

test('auto-crossfades sit at exact sample positions centred on each comp edge', () => {
  const regions = compRegions(threeTakes().map(toTake), PICKS)
  assert.deepEqual(autoCrossfades(regions, 64, 'linear'), [
    { at: 300, start: 268, end: 332, fromTake: 'A', toTake: 'B', curve: 'linear' },
    { at: 700, start: 668, end: 732, fromTake: 'B', toTake: 'C', curve: 'linear' }
  ])
  // an odd length: the window starts at at - floor(len / 2)
  assert.deepEqual(autoCrossfades(regions, 65, 'equalPower')[0], { at: 300, start: 268, end: 333, fromTake: 'A', toTake: 'B', curve: 'equalPower' })
  // a gap between two regions of the same take is an edge too
  assert.deepEqual(autoCrossfades([{ takeId: 'A', start: 0, end: 300 }, { takeId: 'A', start: 400, end: 1000 }], 64, 'linear'), [
    { at: 400, start: 368, end: 432, fromTake: 'A', toTake: 'A', curve: 'linear' }
  ])
  // no crossfade for zero length, or inside one contiguous region
  assert.deepEqual(autoCrossfades(regions, 0, 'linear'), [])
  assert.deepEqual(autoCrossfades([{ takeId: 'A', start: 0, end: 1000 }], 64, 'linear'), [])
})

test('comp edits are undo steps: the previous comp is the earlier stored value', () => {
  const raw = ok(threeTakeRaw(), { op: 'setComp', trackId: 't1', id: 'comp1', picks: PICKS, fadeLength: 64, fadeCurve: 'linear' })
  const edited = ok(raw, { op: 'setComp', trackId: 't1', id: 'comp1', picks: [{ takeId: 'A', start: 0, end: 1000 }], fadeLength: 0, fadeCurve: 'linear' })
  assert.equal(sectionOf(raw).comps?.[0].regions.length, 3)
  assert.equal(sectionOf(edited).comps?.[0].regions.length, 1)
  // undo restores the previous value (the store keeps the snapshot; commands never change their input)
  assert.equal(sectionOf(raw).comps?.[0].regions.length, 3)
  assert.equal(commandLabel({ op: 'setComp', trackId: 't1', id: 'comp1', picks: [], fadeLength: 0, fadeCurve: 'linear' }), 'Set comp')
  assert.equal(commandLabel({ op: 'addTakes', trackId: 't1', laneId: 'l', takes: [] }), 'Add takes')
})

test('unknown fields on takes, lanes and comps survive later edits and a save', () => {
  const p = plain(threeTakeRaw()) as { takes: Record<string, unknown>[]; takeLanes: Record<string, unknown>[] }
  p.takes[0].futureField = { x: 1 }
  p.takeLanes[0].futureLane = 'kept'
  const edited = ok(p, { op: 'addTakes', trackId: 't1', laneId: 'lane1', takes: [{ id: 'D', sourceId: 's1', start: 0, length: 500 }] })
  const again = ok(edited, { op: 'setComp', trackId: 't1', id: 'comp1', picks: PICKS, fadeLength: 64, fadeCurve: 'linear' })
  const saved = sectionOf(plain(again))
  assert.deepEqual(saved.takes?.[0].futureField, { x: 1 })
  assert.equal(saved.takeLanes?.[0].futureLane, 'kept')
  assert.deepEqual(saved.takeLanes?.[0].takeIds, ['A', 'B', 'C', 'D'])
})

test('save and reopen keeps takes, lanes, comps and unknown fields (stringify/parse through readMusic)', () => {
  const p = plain(threeTakeRaw()) as { takes: Record<string, unknown>[]; takeLanes: Record<string, unknown>[] }
  p.takes[1].futureField = [1, 2]
  p.takeLanes[0].futureLane = 'kept'
  const withComp = ok(p, { op: 'setComp', trackId: 't1', id: 'comp1', picks: PICKS, fadeLength: 64, fadeCurve: 'linear' })
  const first = sectionOf(withComp)
  const reopened = sectionOf(JSON.parse(JSON.stringify(first)))
  assert.deepEqual(reopened.takes, first.takes)
  assert.deepEqual(reopened.takeLanes, first.takeLanes)
  assert.deepEqual(reopened.comps, first.comps)
  assert.equal(reopened.comps?.length, 1)
  assert.equal(reopened.comps?.[0].id, 'comp1')
  assert.equal(reopened.comps?.[0].fadeLength, 64)
  assert.deepEqual(reopened.takes?.[1].futureField, [1, 2])
  assert.equal(reopened.takeLanes?.[0].futureLane, 'kept')
})

test('stored comping data is checked: references, ranges and overlaps', () => {
  const good = plain(ok(threeTakeRaw(), { op: 'setComp', trackId: 't1', id: 'comp1', picks: PICKS, fadeLength: 64, fadeCurve: 'linear' })) as Record<string, unknown>
  const comps = (good.comps as Array<{ regions: Array<Record<string, number | string>> }>)
  assert.equal(readMusic(good).status, 'ok')

  const outside = plain(good)
  ;(outside.comps as typeof comps)[0].regions[0].end = 1001
  assert.equal(readMusic(outside).status, 'corrupt')

  const overlap = plain(good)
  ;(overlap.comps as typeof comps)[0].regions[1].start = 250
  assert.equal(readMusic(overlap).status, 'corrupt')

  const badSource = plain(good) as { takes: Array<Record<string, unknown>> }
  badSource.takes[0].sourceId = 'missing'
  assert.equal(readMusic(badSource).status, 'corrupt')

  const badCurve = plain(good)
  ;(badCurve.comps as Array<Record<string, unknown>>)[0].fadeCurve = 'square'
  assert.equal(readMusic(badCurve).status, 'corrupt')

  const unknownTake = plain(good)
  ;(unknownTake.comps as typeof comps)[0].regions[0].takeId = 'nope'
  assert.equal(readMusic(unknownTake).status, 'corrupt')
})

test('a loop recording gives one automatic take per pass, in a new lane', () => {
  const w: RecWindow = { origin: 0, punchIn: 0, punchOut: null, loopStart: 0, loopEnd: 1000 }
  const { takes, skipped } = takesFromPasses('rec1', expectedTakes(w, 3), () => 's1')
  assert.equal(skipped, 0)
  assert.deepEqual(takes, [
    { id: 'rec1-0', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 },
    { id: 'rec1-1', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 },
    { id: 'rec1-2', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 }
  ])
  const s = sectionOf(ok(base(), { op: 'addTakes', trackId: 't1', laneId: 'rec1', takes }))
  assert.deepEqual(s.takeLanes, [{ id: 'rec1', trackId: 't1', takeIds: ['rec1-0', 'rec1-1', 'rec1-2'] }])
  // a pass that would start before sample 0 cannot be stored
  assert.deepEqual(takesFromPasses('x', [{ cycle: 0, start: -10, end: 50 }], () => 's1'), { takes: [], skipped: 1 })
  // a take in a lane of another track is refused
  const other = ok(base(), { op: 'addTrack', id: 't2', name: 'Audio 2' })
  assert.equal(applyMusicCommand(other, { op: 'addTakes', trackId: 't2', laneId: 'rec1', takes }).ok, true)
  assert.equal(applyMusicCommand(ok(s, { op: 'addTrack', id: 't2', name: 'Audio 2' }), { op: 'addTakes', trackId: 't2', laneId: 'rec1', takes: [{ id: 'z', sourceId: 's1', start: 0, length: 5 }] }).ok, false)
})

test('REVIEW-1.6.6: removing a track removes its take lanes, takes and comps and stays valid', () => {
  let s = ok(threeTakeRaw(), { op: 'setComp', trackId: 't1', id: 'k1', picks: PICKS, fadeLength: 0, fadeCurve: 'linear' })
  s = ok(s, { op: 'removeTrack', id: 't1' })
  const m = sectionOf(s)
  assert.deepEqual([m.takes, m.takeLanes, m.comps], [[], [], []])
})

// DAW-CARRY-3c: take lane view, validated picks, crossfade windows
test('takeLaneRows lists lane takes and comp regions of the track', () => {
  const s = sectionOf(ok(threeTakeRaw(), { op: 'setComp', trackId: 't1', id: 'k1', picks: PICKS, fadeLength: 0, fadeCurve: 'linear' }))
  const rows = takeLaneRows(s, 't1')
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0].takes.map((t) => t.id), ['A', 'B', 'C'])
  assert.equal(rows[0].regions.length, s.comps![0].regions.length)
  assert.deepEqual(takeLaneRows(s, 'nope'), [])
})

test('picksWithNewPick: pick, refusals, old comp untouched', () => {
  const s = sectionOf(threeTakeRaw())
  const takes = s.takes!
  const picks = picksWithNewPick(takes, undefined, { takeId: 'B', start: 100, end: 400 }, 32)
  assert.deepEqual(picks, [{ takeId: 'B', start: 100, end: 400 }])
  const s2 = sectionOf(ok(threeTakeRaw(), { op: 'setComp', trackId: 't1', id: 'k1', picks, fadeLength: 32, fadeCurve: 'linear' }))
  const old = s2.comps![0]
  const next = picksWithNewPick(takes, old, { takeId: 'C', start: 200, end: 300 }, 32)
  assert.equal(next.length, 2)
  assert.equal(old.regions.length, 1)
  assert.throws(() => picksWithNewPick(takes, old, { takeId: 'X', start: 0, end: 10 }, 0), /no take X/)
  assert.throws(() => picksWithNewPick(takes, old, { takeId: 'A', start: 50, end: 50 }, 0), /positive/)
  assert.throws(() => picksWithNewPick(takes, old, { takeId: 'A', start: 60, end: 20 }, 0), /positive/)
  assert.throws(() => picksWithNewPick(takes, old, { takeId: 'A', start: 2000, end: 2100 }, 0), /outside the take/)
  assert.throws(() => picksWithNewPick(takes, old, { takeId: 'A', start: 0, end: 10 }, -1), /fade length/)
})

test('auto crossfade window is centred on the region boundary at sample precision', () => {
  const [x] = autoCrossfades([{ takeId: 'A', start: 0, end: 500 }, { takeId: 'B', start: 500, end: 1000 }], 65, 'equalPower')
  assert.equal(x.at, 500)
  assert.equal(x.start, 468)
  assert.equal(x.end - x.start, 65)
  assert.equal(x.curve, 'equalPower')
})
