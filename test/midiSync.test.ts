import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MidiClockLeader, MidiClockFollower, MtcDecoder, MtcFollower, encodeQuarterFrames, encodeFullFrame, decodeFullFrame,
  framesToTimecode, timecodeToFrames, secondsToTimecode, timecodeSeconds, trimmedMean,
  MIDI_CLOCK, MIDI_START, MIDI_STOP, MIDI_CONTINUE, MIDI_SPP, type Timecode, type MtcRate
} from '../src/shared/music/midiSync'

// Deterministic jitter source (LCG), uniform in [-1, 1).
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 31 - 1 }
}

test('leader: 24 ppqn at 120 bpm, start/stop, phase-continuous tempo change', () => {
  const l = new MidiClockLeader()
  l.setTempo(120)
  assert.deepEqual(l.start(0)[0].bytes, [MIDI_START])
  const a = l.advance(1 - 1e-6)
  assert.equal(a.length, 48) // ticks at 0, 1/48, ... 47/48
  assert.ok(Math.abs(a[1].t - 1 / 48) < 1e-12)
  l.setTempo(60)
  const b = l.advance(2)
  assert.ok(Math.abs(b[0].t - a[a.length - 1].t - 1 / 48) < 1e-12) // first tick keeps old period, then new one
  assert.deepEqual(l.stop(2)[0].bytes, [MIDI_STOP])
  assert.equal(l.advance(10).length, 0)
  const r = l.resume(3)
  assert.equal(r[1].bytes[0], MIDI_CONTINUE)
  assert.equal(r[0].bytes[0], MIDI_SPP)
})

test('follower: jittery clock (+-3 ms) converges to tempo within 0.2 bpm and ignores single outliers', () => {
  const f = new MidiClockFollower()
  f.setEnabled(true)
  const r = rng(7)
  f.onMessage([MIDI_START], 0)
  const period = 60 / (24 * 133)
  let t = 0
  for (let i = 0; i < 200; i++) {
    t += period
    f.onMessage([MIDI_CLOCK], t + r() * 0.003)
  }
  assert.ok(Math.abs(f.tempo() - 133) < 0.2, `tempo ${f.tempo()}`)
  // two ticks lost: an untrimmed mean would jump ~11 bpm (8%); the trimmed mean must stay under 4
  const before = f.tempo()
  t += period * 3
  f.onMessage([MIDI_CLOCK], t)
  assert.ok(Math.abs(f.tempo() - before) < 4, `tempo ${f.tempo()} vs ${before}`)
  assert.equal(f.positionTicks, 201)
})

test('follower: tempo step is tracked within one window', () => {
  const f = new MidiClockFollower(); f.setEnabled(true); f.onMessage([MIDI_START], 0)
  let t = 0
  for (let i = 0; i < 48; i++) { t += 60 / (24 * 100); f.onMessage([MIDI_CLOCK], t) }
  for (let i = 0; i < 30; i++) { t += 60 / (24 * 140); f.onMessage([MIDI_CLOCK], t) }
  assert.ok(Math.abs(f.tempo() - 140) < 0.5, `tempo ${f.tempo()}`)
})

test('follower: start/stop/continue/SPP chase; stopped ticks do not move position', () => {
  const f = new MidiClockFollower(); f.setEnabled(true)
  f.onMessage([MIDI_START], 0)
  for (let i = 1; i <= 24; i++) f.onMessage([MIDI_CLOCK], i * 0.02)
  assert.equal(f.positionTicks, 24)
  assert.equal(f.beatAt(0.48), 1)
  f.onMessage([MIDI_STOP], 0.5)
  f.onMessage([MIDI_CLOCK], 0.52)
  assert.equal(f.positionTicks, 24)
  assert.equal(f.isRunning, false)
  f.onMessage([MIDI_SPP, 16, 0], 1) // 16 sixteenths = 4 beats
  assert.equal(f.positionTicks, 96)
  f.onMessage([MIDI_CONTINUE], 1.1)
  f.onMessage([MIDI_CLOCK], 1.12)
  assert.equal(f.positionTicks, 97)
  f.onMessage([MIDI_SPP, 0x00, 0x01], 1.2) // 14-bit: 128 sixteenths while running = chase
  assert.equal(f.positionTicks, 128 * 6)
  assert.equal(f.chaseCount, 1)
  f.setEnabled(false)
  f.onMessage([MIDI_CLOCK], 2)
  assert.equal(f.peerCount(), 0)
})

test('follower: beat extrapolation is capped when the cable stalls; disabled follower ignores input', () => {
  const f = new MidiClockFollower()
  f.onMessage([MIDI_START], 0)
  assert.equal(f.isRunning, false) // off by default
  f.setEnabled(true); f.onMessage([MIDI_START], 0)
  for (let i = 1; i <= 24; i++) f.onMessage([MIDI_CLOCK], i * 0.02)
  assert.ok(f.beatAt(100) - 1 < 0.2)
})

test('trimmedMean drops extremes', () => {
  assert.equal(trimmedMean([]), 0)
  assert.equal(trimmedMean([1, 1, 1, 1, 1, 1, 1, 100]), 1)
})

test('timecode <-> frames: non-drop and drop-frame (29.97 DF skips 2 frame numbers each minute except every 10th)', () => {
  for (const rate of [24, 25, 30] as MtcRate[]) {
    const tc: Timecode = { hours: 1, minutes: 2, seconds: 3, frames: 4, rate }
    assert.deepEqual(framesToTimecode(timecodeToFrames(tc), rate), tc)
  }
  // 00:00:59:29 + 1 frame = 00:01:00:02 in DF
  const a = framesToTimecode(1800, 29.97)
  assert.deepEqual(a, { hours: 0, minutes: 1, seconds: 0, frames: 2, rate: 29.97 })
  // every 10th minute keeps frame 0
  assert.deepEqual(framesToTimecode(17982, 29.97), { hours: 0, minutes: 10, seconds: 0, frames: 0, rate: 29.97 })
  for (let f = 0; f < 40000; f += 37) assert.equal(timecodeToFrames(framesToTimecode(f, 29.97)), f)
  assert.ok(Math.abs(timecodeSeconds(secondsToTimecode(3600, 29.97)) - 3600) < 0.04)
})

test('MTC quarter frames round-trip for every rate and report +2 frames at completion', () => {
  for (const rate of [24, 25, 29.97, 30] as MtcRate[]) {
    const tc: Timecode = { hours: 23, minutes: 59, seconds: 58, frames: 10, rate }
    const qf = encodeQuarterFrames(tc)
    assert.equal(qf.length, 8)
    const d = new MtcDecoder()
    let out = null
    qf.forEach((m, i) => { out = d.onQuarterFrame(m[1]); if (i < 7) assert.equal(out, null) })
    const expected = framesToTimecode(timecodeToFrames(tc) + 2, rate)
    assert.deepEqual({ ...out!, dir: undefined }, { ...expected, dir: undefined })
  }
})

test('MTC decoder: gap discards the partial set, reverse direction decodes, bad values rejected', () => {
  const tc: Timecode = { hours: 1, minutes: 2, seconds: 3, frames: 4, rate: 25 }
  const qf = encodeQuarterFrames(tc).map((m) => m[1])
  const d = new MtcDecoder()
  d.onQuarterFrame(qf[0]); d.onQuarterFrame(qf[1]); d.onQuarterFrame(qf[3]) // gap
  assert.equal(d.dropped, 1)
  assert.equal(d.completed, 0)
  for (let i = 0; i < 7; i++) assert.equal(d.onQuarterFrame(qf[i]), null)
  assert.ok(d.onQuarterFrame(qf[7]))
  const rev = new MtcDecoder()
  let out = null
  for (let i = 7; i >= 0; i--) out = rev.onQuarterFrame(qf[i])
  assert.equal(out!.dir, -1)
  assert.equal(out!.seconds, 3)
  const bad = new MtcDecoder()
  const badQf = encodeQuarterFrames({ ...tc, minutes: 63 })
  for (const m of badQf) assert.equal(bad.onQuarterFrame(m[1]), null)
  assert.equal(bad.dropped, 1)
})

test('MTC full frame encode/decode and follower lock/locate', () => {
  const tc: Timecode = { hours: 5, minutes: 6, seconds: 7, frames: 8, rate: 29.97 }
  const ff = encodeFullFrame(tc)
  assert.deepEqual(decodeFullFrame(ff), tc)
  assert.equal(decodeFullFrame(ff.slice(1)), null)
  const f = new MtcFollower()
  f.onMessage(ff, 0)
  assert.equal(f.locked(0), false) // disabled: ignored
  f.setEnabled(true)
  f.onMessage(ff, 0)
  assert.ok(Math.abs(f.positionAt(10) - timecodeSeconds(tc)) < 1e-9) // locate only, no run
  // run 30 fps from 10 s via quarter frames, one QF every 1/120 s
  const start: Timecode = { hours: 0, minutes: 0, seconds: 10, frames: 0, rate: 30 }
  let t = 0
  let fr = timecodeToFrames(start)
  for (let cycle = 0; cycle < 4; cycle++) {
    for (const m of encodeQuarterFrames(framesToTimecode(fr, 30))) { f.onMessage(m, t); t += 1 / 120 }
    fr += 2
  }
  assert.equal(f.locked(t), true)
  assert.ok(Math.abs(f.positionAt(t) - (10 + t)) < 0.1, `pos ${f.positionAt(t)}`)
  assert.equal(f.locked(t + 1), false) // lost after timeout
  const frozen = f.positionAt(t + 1)
  assert.equal(f.positionAt(t + 5), frozen)
})
