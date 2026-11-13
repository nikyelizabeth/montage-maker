import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTempoMapFromMarkers } from '../src/shared/music/beatMap'
import { emptyMusicSection, readMusic } from '../src/shared/music/model'
import { applyReplaceTempoMap } from '../src/renderer/src/store/musicEdits'

const SR = 48000
const SIG = { num: 4, den: 4 } as const

function samplesForBars(bars: number, bpm: number): number {
  const quarters = bars * 4
  return Math.round((quarters * 60 * SR) / bpm)
}

test('applyReplaceTempoMap clears orphan tempo ticks in one step', () => {
  const base = emptyMusicSection(SR)
  const withOrphans = {
    ...base,
    tempoMap: [
      { tick: 0, bpm: 120 },
      { tick: 960, bpm: 90 },
      { tick: 1920, bpm: 100 }
    ]
  }
  const s4 = samplesForBars(4, 110)
  const built = buildTempoMapFromMarkers(
    [
      { id: 'a', sample: 0, bar: 1 },
      { id: 'b', sample: s4, bar: 5 }
    ],
    SR,
    SIG
  )
  assert.equal(built.ok, true)
  if (!built.ok) return
  const r = applyReplaceTempoMap(withOrphans, built.tempo)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.section.tempoMap.length, built.tempo.length)
  assert.deepEqual(
    r.section.tempoMap.map((e) => ({ tick: e.tick, bpm: e.bpm })),
    built.tempo.map((e) => ({ tick: e.tick, bpm: e.bpm }))
  )
  assert.equal(r.section.tempoMap.some((e) => e.tick === 960), false)
})

test('applyReplaceTempoMap refuses maps without tick 0', () => {
  const s = emptyMusicSection(SR)
  const r = applyReplaceTempoMap(s, [{ tick: 480, bpm: 100 }])
  assert.equal(r.ok, false)
  if (r.ok) return
  assert.match(r.reason, /tick 0/)
})

test('replaced tempo map survives JSON reopen (readMusic)', () => {
  const s4 = samplesForBars(4, 90)
  const built = buildTempoMapFromMarkers(
    [
      { id: 'a', sample: 0, bar: 1 },
      { id: 'b', sample: s4, bar: 5 }
    ],
    SR,
    SIG
  )
  assert.equal(built.ok, true)
  if (!built.ok) return
  const applied = applyReplaceTempoMap(emptyMusicSection(SR), built.tempo)
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  const round = JSON.parse(JSON.stringify(applied.section)) as unknown
  const read = readMusic(round)
  assert.equal(read.status, 'ok')
  if (read.status !== 'ok') return
  assert.equal(read.section.tempoMap.length, built.tempo.length)
  assert.ok(Math.abs(read.section.tempoMap[0]!.bpm - built.tempo[0]!.bpm) < 1e-9)
})
