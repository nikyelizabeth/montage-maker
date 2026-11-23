// MX-tempo-ramps: editor op (setTempo ramp), save/reopen, follow tolerance through the single TempoMap integrator.
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { graphTempoMap, RAMP_STEP_TICKS } from '../src/shared/music/graphTempo'
import { canRamp, rampFollowStepTicks, rampSpans } from '../src/shared/music/tempoRamps'
import { TICKS_PER_QUARTER, TempoMap } from '../src/shared/music/timebase'

const SR = 48000
const apply = (s: MusicSection, cmd: Parameters<typeof applyMusicCommand>[1]): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
const twoEvents = (): MusicSection => apply(emptyMusicSection(SR), { op: 'setTempo', tick: 4 * TICKS_PER_QUARTER, bpm: 140 })

test('tempo ramps: setTempo ramp creates, preserves on bpm edit, and clears', () => {
  let s = twoEvents()
  s = apply(s, { op: 'setTempo', tick: 0, bpm: 100, ramp: true })
  assert.deepEqual(s.tempoMap, [{ tick: 0, bpm: 100, ramp: true }, { tick: 1920, bpm: 140 }])
  s = apply(s, { op: 'setTempo', tick: 0, bpm: 110 }) // ramp omitted = keep the flag
  assert.equal(s.tempoMap[0].ramp, true)
  s = apply(s, { op: 'setTempo', tick: 0, bpm: 110, ramp: false })
  assert.deepEqual(s.tempoMap[0], { tick: 0, bpm: 110 })
})

test('tempo ramps: the last event cannot ramp and a non-boolean ramp is refused', () => {
  const s = twoEvents()
  assert.equal(applyMusicCommand(s, { op: 'setTempo', tick: 1920, bpm: 140, ramp: true }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setTempo', tick: 0, bpm: 100, ramp: 'yes' as unknown as boolean }).ok, false)
  assert.equal(canRamp(s.tempoMap, 0), true)
  assert.equal(canRamp(s.tempoMap, 1), false)
})

test('tempo ramps: save and reopen keep the ramp (MUSIC_VERSION unchanged)', () => {
  const s = apply(twoEvents(), { op: 'setTempo', tick: 0, bpm: 100, ramp: true })
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  if (back.status === 'ok') assert.deepEqual(back.section.tempoMap, s.tempoMap)
})

test('tempo ramps: follow stays within 1 sample of TempoMap at every step edge and the span end', () => {
  const s = apply(twoEvents(), { op: 'setTempo', tick: 0, bpm: 100, ramp: true })
  const map = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, SR)
  const segs = graphTempoMap(s)!
  assert.equal(rampFollowStepTicks(s.tempoMap), RAMP_STEP_TICKS)
  assert.deepEqual(rampSpans(s.tempoMap), [{ fromTick: 0, toTick: 1920, fromBpm: 100, toBpm: 140 }])
  let worst = 0
  segs.forEach(([sample], i) => { worst = Math.max(worst, Math.abs(sample - map.ticksToSamples(i * RAMP_STEP_TICKS))) })
  assert.ok(worst <= 1, `worst step-edge error ${worst} samples`)
  console.log(`tempo-ramps tolerance: ${segs.length} segments, worst step-edge error ${worst} sample(s)`)
})

test('tempo ramps: a ramp equal in bpm is inert; a long ramp coarsens the step but still lands on the end', () => {
  const flat = apply(apply(emptyMusicSection(SR), { op: 'setTempo', tick: 1920, bpm: 120 }), { op: 'setTempo', tick: 0, bpm: 120, ramp: true })
  assert.deepEqual(rampSpans(flat.tempoMap), [])
  const long = apply(apply(emptyMusicSection(SR), { op: 'setTempo', tick: 480 * 4 * 400, bpm: 180 }), { op: 'setTempo', tick: 0, bpm: 60, ramp: true })
  const step = rampFollowStepTicks(long.tempoMap)
  assert.ok(step > RAMP_STEP_TICKS)
  const map = new TempoMap({ tempo: long.tempoMap, sig: long.timeSigMap }, SR)
  const segs = graphTempoMap(long)!
  assert.ok(Math.abs(segs[segs.length - 1][0] - map.ticksToSamples(480 * 4 * 400)) <= 1)
})
