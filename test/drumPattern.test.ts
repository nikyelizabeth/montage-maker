import test from 'node:test'
import assert from 'node:assert/strict'
import { addDrumRow, createDrumPattern, drumPatternEvents, validateDrumPattern, DEFAULT_DRUM_STEP_TICKS, type DrumPattern } from '../src/shared/music/drumPattern'

function kick(length = 8): DrumPattern {
  let p = createDrumPattern('pat-1', length)
  p = addDrumRow(p, { id: 'kick', name: 'Kick', pitch: 36 })
  p = addDrumRow(p, { id: 'snare', name: 'Snare', pitch: 38 })
  return p
}
const setStep = (p: DrumPattern, row: string, i: number, patch: Record<string, unknown>): DrumPattern => ({
  ...p,
  rows: p.rows.map((r) => (r.id !== row ? r : { ...r, steps: r.steps.map((s, j) => (j === i ? { ...s, on: true, ...patch } : s)) })),
})

test('empty pattern yields no events; created rows start off', () => {
  const p = kick()
  assert.equal(p.rows.every((r) => r.steps.every((s) => !s.on)), true)
  assert.deepEqual(drumPatternEvents(p, { seed: 'a' }), [])
})

test('on steps land on the step grid with the row pitch and velocity', () => {
  let p = setStep(kick(), 'kick', 0, { velocity: 110 })
  p = setStep(p, 'snare', 4, { velocity: 90 })
  const ev = drumPatternEvents(p, { seed: 'a' })
  assert.deepEqual(ev.map((e) => [e.tick, e.pitch, e.velocity]), [[0, 36, 110], [4 * DEFAULT_DRUM_STEP_TICKS, 38, 90]])
  assert.equal(ev[0]!.duration, DEFAULT_DRUM_STEP_TICKS / 2)
})

test('ratchets split the step into equal hits inside the step', () => {
  const p = setStep(kick(), 'kick', 2, { ratchet: 4 })
  const sub = DEFAULT_DRUM_STEP_TICKS / 4
  const ticks = drumPatternEvents(p, { seed: 'a' }).map((e) => e.tick)
  assert.deepEqual(ticks, [2 * DEFAULT_DRUM_STEP_TICKS, 2 * DEFAULT_DRUM_STEP_TICKS + sub, 2 * DEFAULT_DRUM_STEP_TICKS + 2 * sub, 2 * DEFAULT_DRUM_STEP_TICKS + 3 * sub])
  for (const e of drumPatternEvents(p, { seed: 'a' })) assert.ok(e.duration >= 1 && e.duration <= sub / 2)
})

test('ratchet bounds are enforced', () => {
  const p = setStep(kick(), 'kick', 0, { ratchet: 5 })
  assert.throws(() => validateDrumPattern(p), /ratchet invalid/)
  assert.throws(() => validateDrumPattern(setStep(kick(), 'kick', 0, { ratchet: 0 })), /ratchet invalid/)
})

test('probability is reproducible for one seed and cycle, and 0/100 are exact', () => {
  const p = setStep(setStep(kick(64), 'kick', 0, { probability: 50 }), 'snare', 0, { probability: 0 })
  const a = drumPatternEvents(p, { seed: 'seed-1' })
  assert.deepEqual(a, drumPatternEvents(p, { seed: 'seed-1' }))
  assert.equal(a.some((e) => e.pitch === 38), false)
  const hits: number[] = []
  for (let c = 0; c < 200; c++) if (drumPatternEvents(p, { seed: 'seed-1', cycle: c }).some((e) => e.pitch === 36)) hits.push(c)
  assert.ok(hits.length > 60 && hits.length < 140, `expected about half of 200 cycles, got ${hits.length}`)
  const always = setStep(kick(), 'kick', 0, { probability: 100 })
  for (let c = 0; c < 20; c++) assert.equal(drumPatternEvents(always, { seed: 'x', cycle: c }).length, 1)
})

test('cycle offsets events by one whole pattern length', () => {
  const p = setStep(kick(8), 'kick', 1, {})
  const len = 8 * DEFAULT_DRUM_STEP_TICKS
  assert.equal(drumPatternEvents(p, { seed: 'a', cycle: 3 })[0]!.tick, 3 * len + DEFAULT_DRUM_STEP_TICKS)
})

test('validation refuses bad values and keeps unknown fields', () => {
  const p = setStep(kick(), 'kick', 0, { velocity: 0 })
  assert.throws(() => validateDrumPattern(p), /velocity invalid/)
  assert.throws(() => validateDrumPattern(setStep(kick(), 'kick', 0, { probability: 101 })), /probability invalid/)
  const withExtra = { ...kick(), futureField: { keep: true } }
  assert.deepEqual((validateDrumPattern(withExtra) as unknown as { futureField: unknown }).futureField, { keep: true })
  assert.throws(() => validateDrumPattern({ ...kick(), formatVersion: 2 }), /unsupported/)
  assert.throws(() => addDrumRow(kick(), { id: 'kick', name: 'Again', pitch: 40 }), /Duplicate/)
})
