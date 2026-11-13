import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TimecodeChase, frameCountSeconds, frameCountToTc, tcToFrameCount, formatTc, type ChaseSettings, type ChaseStep } from '../src/shared/music/timecodeChase'
import type { LtcRateId } from '../src/shared/ltcProtocol'

/** Transport stand-in: plays at `ratio`, applies locate / stop at once. */
class Transport {
  playing = false; pos = 0; ratio = 1; private last = 0
  advance(t: number) { if (this.playing) this.pos += (t - this.last) * this.ratio; this.last = t }
  apply(s: ChaseStep, varispeed: boolean) {
    if (s.command.kind === 'locate') { this.pos = s.command.sec; this.playing = s.command.play }
    if (s.command.kind === 'stop') this.playing = false
    this.ratio = varispeed ? s.ratio : 1
  }
}

interface Source { rate: LtcRateId; startFrames: number; speed?: number; jitter?: number; dir?: 1 | -1; gaps?: [number, number][]; jumpAt?: number; jumpFrames?: number }

/** Runs a chase for `seconds`: frames every 1/fps/speed s, pulled in 20 ms bursts, transport updated every 10 ms. */
function run(settings: Partial<ChaseSettings>, src: Source, seconds: number, opts: { startPos?: number; varispeed?: boolean } = {}) {
  const chase = new TimecodeChase({ rate: src.rate, ...settings })
  const tr = new Transport()
  tr.pos = opts.startPos ?? 0
  const fd = frameCountSeconds(1, src.rate) / (src.speed ?? 1)
  let lcg = 7
  const rnd = () => { lcg = (lcg * 1664525 + 1013904223) >>> 0; return lcg / 2 ** 32 - 0.5 }
  const frames: { t: number; frames: number }[] = []
  for (let k = 0; k * fd < seconds; k++) {
    const t = 1 + k * fd
    if (src.gaps?.some(([a, b]) => t - 1 >= a && t - 1 < b)) continue
    const jumped = src.jumpAt !== undefined && t - 1 >= src.jumpAt ? (src.jumpFrames ?? 0) : 0
    frames.push({ t: t + (src.jitter ?? 0) * rnd(), frames: src.startFrames + (src.dir ?? 1) * k + jumped })
  }
  const log: { t: number; step: ChaseStep; pos: number; playing: boolean }[] = []
  let next = 0
  for (let u = 1; u < 1 + seconds; u += 0.01) {
    if (Math.round(u * 100) % 2 === 0) while (next < frames.length && frames[next]!.t <= u - 0.001) {
      const f = frames[next++]!
      chase.observe({ sec: frameCountSeconds(f.frames, src.rate), t: f.t, dir: src.dir ?? 1 })
    }
    tr.advance(u)
    const step = chase.update(u, { playing: tr.playing, positionSec: tr.pos })
    tr.apply(step, opts.varispeed ?? false)
    log.push({ t: u, step, pos: tr.pos, playing: tr.playing })
  }
  return { chase, tr, log }
}

const H1_25 = tcToFrameCount([1, 0, 0, 0], 2)

test('frame counts: drop-frame skips, round trips and real-time seconds for every rate', () => {
  for (const rate of [0, 1, 2, 3, 4, 5] as LtcRateId[]) for (let f = 0; f < 2_600_000; f += 7_919) {
    const tc = frameCountToTc(f, rate)
    if (f < tcToFrameCount([24, 0, 0, 0], rate)) assert.equal(tcToFrameCount(tc, rate), f)
  }
  assert.deepEqual(frameCountToTc(tcToFrameCount([0, 0, 59, 29], 3) + 1, 3), [0, 1, 0, 2])
  assert.deepEqual(frameCountToTc(tcToFrameCount([0, 9, 59, 29], 3) + 1, 3), [0, 10, 0, 0])
  assert.equal(formatTc([1, 2, 3, 4], true), '01:02:03;04')
  assert.ok(Math.abs(frameCountSeconds(tcToFrameCount([1, 0, 0, 0], 3), 3) - 3600) < 0.004, '29.97 DF hour is ~3600 s real time')
})

test('lock: chases after 3 frames, starts at the timecode minus the start offset, then holds within a frame', () => {
  const { log } = run({ startOffsetFrames: H1_25 }, { rate: 2, startFrames: H1_25 + 250 }, 10)
  const firstLocate = log.findIndex((l) => l.step.command.kind === 'locate')
  assert.ok(firstLocate >= 0)
  const lockTime = log[firstLocate]!.t - 1
  assert.ok(lockTime <= 0.16, `locked after ${lockTime.toFixed(3)} s (3 frames at 25 fps + pull)`)
  const at = log[firstLocate]!
  assert.ok(Math.abs(at.pos - (10 + lockTime)) < 0.005, `starts at ${at.pos} for 01:00:10:00 + ${lockTime}`)
  const after = log.slice(firstLocate + 1)
  assert.equal(after.filter((l) => l.step.command.kind !== 'none').length, 0, 'no further commands')
  assert.ok(after.every((l) => l.playing && Math.abs(l.step.errorFrames) < 1), 'within one frame')
})

test('MIDI-like jitter (+/-2 ms) stays locked without relocating', () => {
  const { log } = run({}, { rate: 5, startFrames: 3000, jitter: 0.004 }, 20)
  const cmds = log.filter((l) => l.step.command.kind !== 'none')
  assert.equal(cmds.length, 1)
  const tail = log.slice(-1500)
  assert.ok(tail.every((l) => Math.abs(l.step.errorFrames) < 0.5), `max error ${Math.max(...tail.map((l) => Math.abs(l.step.errorFrames))).toFixed(3)} frames`)
})

test('dropout: freewheels through 5 missing frames, stops after the freewheel window', () => {
  const short = run({ freewheelFrames: 8 }, { rate: 2, startFrames: 5000, gaps: [[3, 3.2]] }, 6)
  const during = short.log.filter((l) => l.t - 1 > 3.1 && l.t - 1 < 3.2)
  assert.ok(during.some((l) => l.step.state === 'freewheel'), 'freewheel during the gap')
  assert.ok(short.log.every((l) => l.t - 1 < 0.2 || l.playing), 'never stops for a short gap')
  assert.equal(short.log.filter((l) => l.step.command.kind !== 'none').length, 1, 'no relocate after the gap')
  const long = run({ freewheelFrames: 8 }, { rate: 2, startFrames: 5000, gaps: [[3, 10]] }, 6)
  const stop = long.log.find((l) => l.step.command.kind === 'stop')
  assert.ok(stop, 'stops after the freewheel window')
  assert.ok(stop!.t - 1 - 3 >= 8 * 0.04 && stop!.t - 1 - 3 <= 8 * 0.04 + 0.2, `stopped ${(stop!.t - 4).toFixed(3)} s after the timecode stopped`)
})

test('timecode jump: re-locks and jumps to the new position', () => {
  const { log } = run({}, { rate: 2, startFrames: 1000, jumpAt: 4, jumpFrames: 250 }, 8)
  const locates = log.filter((l) => l.step.command.kind === 'locate')
  assert.equal(locates.length, 2)
  const second = locates[1]!
  assert.ok(second.t - 1 - 4 < 0.3, `relocked ${(second.t - 5).toFixed(3)} s after the jump`)
  assert.ok(log.slice(-50).every((l) => Math.abs(l.step.errorFrames) < 1))
})

test('resolve: varispeed trims a small error, jump mode stays at nominal speed', () => {
  const vs = run({ resolve: 'varispeed', jumpThresholdFrames: 4 }, { rate: 2, startFrames: 1000, speed: 1.002 }, 20, { varispeed: true })
  const tail = vs.log.slice(-500)
  assert.ok(tail.every((l) => Math.abs(l.step.errorFrames) < 0.25), 'varispeed keeps the error small')
  assert.ok(tail.some((l) => l.step.ratio > 1.0015), 'ratio follows the faster source')
  assert.equal(vs.log.filter((l) => l.step.command.kind === 'locate').length, 1, 'no jumps while resolving')
  // 2000 ppm for 60 s = 0.12 s = 3 frames at 25 fps: beyond a 2-frame threshold, so jump mode must relocate once.
  const jp = run({ resolve: 'jump', jumpThresholdFrames: 2 }, { rate: 2, startFrames: 1000, speed: 1.002 }, 60)
  assert.ok(jp.log.every((l) => l.step.ratio === 1))
  assert.ok(jp.log.filter((l) => l.step.command.kind === 'locate').length >= 2, 'drift beyond 2 frames is corrected by a jump')
  assert.ok(Math.abs(jp.chase.driftPpm() - 2000) < 100, `measured drift ${jp.chase.driftPpm().toFixed(0)} ppm`)
})

test('source drift of 100 ppm is measured from the fitted slope', () => {
  const { chase } = run({}, { rate: 5, startFrames: 0, speed: 1.0001 }, 30)
  assert.ok(Math.abs(chase.driftPpm() - 100) < 20, `drift ${chase.driftPpm().toFixed(1)} ppm`)
})

test('reverse timecode: scrubs (locate, never play); before the start offset the transport parks at 0', () => {
  const rev = run({}, { rate: 2, startFrames: 2000, dir: -1 }, 3)
  assert.ok(rev.log.every((l) => !l.playing))
  const locs = rev.log.filter((l) => l.step.command.kind === 'locate')
  assert.ok(locs.length >= 3, 'follows backwards')
  assert.ok(locs.at(-1)!.pos < locs[0]!.pos)
  const early = run({ startOffsetFrames: H1_25 }, { rate: 2, startFrames: H1_25 - 50 }, 3, { startPos: 5 })
  const firstPlay = early.log.findIndex((l) => l.playing)
  assert.ok(early.log.slice(0, firstPlay).some((l) => l.step.command.kind === 'locate' && l.step.command.sec === 0))
  assert.ok(early.log[firstPlay]!.t - 1 >= 2 - 0.05, `starts when the timecode reaches 01:00:00:00 (${(early.log[firstPlay]!.t - 1).toFixed(3)} s)`)
})

test('per-source offset shifts the target; midnight wrap stays locked', () => {
  const a = run({ sourceOffsetMs: 20 }, { rate: 2, startFrames: 1000 }, 3)
  const b = run({ sourceOffsetMs: 0 }, { rate: 2, startFrames: 1000 }, 3)
  assert.ok(Math.abs((a.log.at(-1)!.step.targetSec - b.log.at(-1)!.step.targetSec) - 0.02) < 1e-6)
  const day = tcToFrameCount([24, 0, 0, 0], 2)
  const wrap = run({ startOffsetFrames: day - 100 }, { rate: 2, startFrames: day - 50 }, 5)
  assert.equal(wrap.log.filter((l) => l.step.command.kind !== 'none').length, 1, 'no relocate at midnight')
})
