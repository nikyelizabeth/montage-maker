// Punch/loop/pre-roll/count-in planning through the DAW-B4 timebase (DAW-C3). The sample-exact gate itself is tested natively
// (test/recEngine.test.ts runs native/audio-service/test/rec_test.cpp).
import assert from 'node:assert/strict'
import test from 'node:test'
import { expectedTakes, planRecording, RecPlanError, toNativeWindow } from '../src/shared/music/punch'
import { TempoMap } from '../src/shared/music/timebase'

const sig = [{ bar: 1, num: 4, den: 4 }]
const flat = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, 48000) // bar = 96000 samples, beat = 24000
const bar = (n: number) => ({ bbt: { bar: n, beat: 1, tick: 0, subTick: 0 } })

test('punch range from bars/beats/ticks and from samples agree with the timebase', () => {
  const p = planRecording(flat, { start: bar(2), punchIn: bar(2), punchOut: { bbt: { bar: 3, beat: 3, tick: 240, subTick: 0 } } })
  assert.equal(p.window.punchIn, 96000)
  assert.equal(p.window.punchOut, flat.bbtToSamples({ bar: 3, beat: 3, tick: 240, subTick: 0 }))
  assert.equal(p.window.punchOut, 96000 * 2 + 48000 + 12000)
  const q = planRecording(flat, { start: { samples: 1234 }, punchIn: { samples: 1234 }, punchOut: { samples: 5678 } })
  assert.deepEqual([q.window.punchIn, q.window.punchOut], [1234, 5678])
  assert.deepEqual(toNativeWindow(planRecording(flat, { start: { samples: 10 } }).window).punchOut, 2 ** 60)
})

test('without a punch-in the record start is the punch-in: pre-roll and count-in are not recorded', () => {
  const p = planRecording(flat, { start: bar(3), preRollBars: 1, countInBeats: 4 })
  assert.equal(p.window.punchIn, 2 * 96000)
  assert.equal(p.playFrom, 96000)                       // one bar earlier
  assert.deepEqual(p.countInClicks, [0, 24000, 48000, 72000]) // four beats before playFrom
  assert.equal(p.window.origin, 0)
})

test('count-in before timeline zero gives a negative origin; pre-roll never goes before bar 1', () => {
  const p = planRecording(flat, { start: bar(1), preRollBars: 2, countInBeats: 2 })
  assert.equal(p.playFrom, 0)
  assert.deepEqual(p.countInClicks, [-48000, -24000])
  assert.equal(p.window.origin, -48000)
  assert.equal(p.window.punchIn, 0)
})

test('count-in beat length follows the tempo map at that point', () => {
  const m = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 3840, bpm: 60 }], sig }, 48000) // slow from bar 3
  const p = planRecording(m, { start: bar(3), countInBeats: 2 })
  assert.equal(p.playFrom, 2 * 96000)
  assert.deepEqual(p.countInClicks, [p.playFrom - 2 * 48000, p.playFrom - 48000])
})

test('loop recording: N cycles are N takes with the loop boundaries', () => {
  const p = planRecording(flat, { start: bar(2), loop: { start: bar(2), end: bar(4) } })
  assert.deepEqual([p.window.loopStart, p.window.loopEnd], [96000, 3 * 96000])
  const takes = expectedTakes(p.window, 4)
  assert.equal(takes.length, 4)
  for (const t of takes) assert.deepEqual([t.start, t.end], [96000, 3 * 96000])
  const cut = expectedTakes(p.window, 3, 96000 + 5000)
  assert.deepEqual([cut[2].start, cut[2].end], [96000, 96000 + 5000])
})

test('tempo change inside the loop: boundaries follow the musical position', () => {
  const fast = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, 48000)
  const changed = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 3840, bpm: 60 }], sig }, 48000) // bar 3 onward at 60
  const input = { start: bar(2), loop: { start: bar(2), end: bar(4) } }
  const a = planRecording(fast, input), b = planRecording(changed, input)
  assert.equal(a.window.loopStart, b.window.loopStart)              // before the change: identical
  assert.equal(b.window.loopEnd, changed.bbtToSamples({ bar: 4, beat: 1, tick: 0, subTick: 0 }))
  assert.equal(b.window.loopEnd, 96000 * 2 + 192000)                // bar 3 at 120 bpm ends, then bar 3 lasts 2x longer
  assert.notEqual(a.window.loopEnd, b.window.loopEnd)
  assert.equal(changed.samplesToBbt(b.window.loopEnd).bar, 4)       // the end is still bar 4 beat 1
  const takes = expectedTakes(b.window, 3)
  assert.ok(takes.every(t => t.start === b.window.loopStart && t.end === b.window.loopEnd))
})

test('punch inside a loop keeps the punch range in every cycle', () => {
  const p = planRecording(flat, { start: bar(1), punchIn: { samples: 200 }, punchOut: { samples: 700 }, loop: { start: { samples: 0 }, end: { samples: 1000 } } })
  const takes = expectedTakes(p.window, 3)
  assert.deepEqual(takes.map(t => [t.start, t.end]), [[200, 700], [200, 700], [200, 700]])
})

test('overdub never touches existing audio: the take is added beside the clip', () => {
  const p = planRecording(flat, { start: { samples: 1000 }, punchIn: { samples: 1000 }, punchOut: { samples: 5000 } },
    [{ id: 'c1', start: 0, end: 3000 }, { id: 'c2', start: 4000, end: 9000 }, { id: 'c3', start: 6000, end: 7000 }])
  assert.equal(p.destroysExisting, false)
  assert.deepEqual(p.overdubs, [{ clipId: 'c1', from: 1000, to: 3000 }, { clipId: 'c2', from: 4000, to: 5000 }])
})

test('bad input is refused', () => {
  assert.throws(() => planRecording(flat, { start: bar(1), punchIn: { samples: 100 }, punchOut: { samples: 100 } }), RecPlanError)
  assert.throws(() => planRecording(flat, { start: bar(1), loop: { start: { samples: 0 }, end: { samples: 10 } } }), RecPlanError)
  assert.throws(() => planRecording(flat, { start: bar(1), preRollBars: 99 }), RecPlanError)
  assert.throws(() => planRecording(flat, { start: bar(1), countInBeats: 1.5 }), RecPlanError)
  assert.throws(() => planRecording(flat, { start: { samples: -1 } }), RecPlanError)
  assert.throws(() => planRecording(flat, { start: { samples: 5000 }, loop: { start: { samples: 0 }, end: { samples: 4000 } } }), RecPlanError)
})
