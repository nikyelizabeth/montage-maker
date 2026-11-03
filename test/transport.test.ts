import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Clock } from '../src/renderer/src/preview/clock'
import { atBoundary, clockAt, frameAt, isPlayRate, nearestRate, PLAY_RATES, rateButtons, rateLabel, reverseSkipped, stepRate } from '../src/shared/transport'
import { COMMANDS, extrapolate, parseUiIntent } from '../src/shared/uiSync'

const fakeCtx = (): { ctx: AudioContext; set: (t: number) => void } => {
  const o = { currentTime: 0, state: 'running', resume: async () => {} }
  return { ctx: o as unknown as AudioContext, set: (t) => void (o.currentTime = t) }
}

test('transport buttons: labels and which speed buttons can act', () => {
  assert.equal(rateLabel(1), '1x')
  assert.equal(rateLabel(0.25), '0.25x')
  assert.equal(rateLabel(1.5), '1.5x')
  assert.deepEqual(rateButtons(1), { slower: true, faster: true, reset: false })
  assert.deepEqual(rateButtons(0.25), { slower: false, faster: true, reset: true })
  assert.deepEqual(rateButtons(4), { slower: true, faster: false, reset: true })
  // walking Slower from the top reaches the bottom and then the button is off
  let r = 4
  while (rateButtons(r).slower) r = stepRate(r, -1)
  assert.equal(r, 0.25)
})

test('rates: listed values only, stepping stays inside the list', () => {
  assert.ok(isPlayRate(1) && isPlayRate(0.25) && !isPlayRate(3) && !isPlayRate('1') && !isPlayRate(NaN))
  assert.equal(stepRate(1, 1), 1.5)
  assert.equal(stepRate(1, -1), 0.5)
  assert.equal(stepRate(0.25, -1), 0.25)
  assert.equal(stepRate(4, 1), 4)
  assert.equal(nearestRate(1.2), 1)
  assert.equal(nearestRate(NaN), 1)
  assert.equal(nearestRate(100), PLAY_RATES[PLAY_RATES.length - 1])
})

test('clockAt scales by rate, reverses and clamps', () => {
  assert.equal(clockAt(2, 1, 1, 1, 10), 3)
  assert.equal(clockAt(2, 1, 2, 1, 10), 4)
  assert.equal(clockAt(2, 1, 0.5, 2, 10), 3)
  assert.equal(clockAt(2, -1, 1, 5, 10), 0)
  assert.equal(clockAt(9, 1, 4, 5, 10), 10)
  assert.ok(atBoundary(10, 1, 10) && !atBoundary(9.9, 1, 10) && atBoundary(0, -1, 10) && !atBoundary(0, 1, 10))
})

test('Clock: rate changes re-anchor, the reading never jumps', async () => {
  const { ctx, set } = fakeCtx()
  const c = new Clock(ctx)
  c.duration = 100
  await c.play()
  set(2)
  assert.equal(c.now(), 2)
  c.setRate(2)
  assert.equal(c.now(), 2)
  set(3)
  assert.equal(c.now(), 4)
  c.setRate(0.5)
  set(5)
  assert.equal(c.now(), 5)
  c.pause()
  set(50)
  assert.equal(c.now(), 5)
  c.seek(10)
  await c.play()
  set(52)
  assert.equal(c.now(), 11)
})

test('Clock: the end is reached, flagged once, and play restarts from 0', async () => {
  const { ctx, set } = fakeCtx()
  const c = new Clock(ctx)
  c.duration = 10
  c.setRate(4)
  await c.play()
  assert.equal(c.atBoundary, false)
  set(5)
  assert.equal(c.now(), 10)
  assert.equal(c.atBoundary, true)
  c.pause()
  assert.equal(c.atBoundary, false)
  assert.equal(c.now(), 10)
  await c.play()
  assert.equal(c.now(), 0)
})

test('Clock: reverse runs down, clamps at 0 and reports the boundary', async () => {
  const { ctx, set } = fakeCtx()
  const c = new Clock(ctx)
  c.duration = 10
  c.seek(6)
  c.setDir(-1)
  await c.play()
  set(2)
  assert.equal(c.now(), 4)
  set(9)
  assert.equal(c.now(), 0)
  assert.equal(c.atBoundary, true)
  c.pause()
  await c.play()
  assert.equal(c.now(), 10)
})

test('commands: rate takes only listed values; stop takes none', () => {
  assert.equal(COMMANDS['rate']!(2), 2)
  assert.equal(COMMANDS['rate']!(3), null)
  assert.equal(COMMANDS['rate']!('2'), null)
  assert.equal(COMMANDS['rate']!(undefined), null)
  assert.ok(COMMANDS['stop']!(undefined))
  assert.deepEqual(parseUiIntent({ kind: 'cmd', name: 'rate', args: 0.5 }), { kind: 'cmd', name: 'rate', args: 0.5 })
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'rate', args: 7 }), null)
})

test('reverse: command is accepted; frame helpers; drops are noted only at 1x or slower', () => {
  assert.ok(COMMANDS['reverse']!(undefined))
  assert.deepEqual(parseUiIntent({ kind: 'cmd', name: 'reverse' }), { kind: 'cmd', name: 'reverse', args: {} })
  assert.equal(frameAt(1, 30), 30)
  assert.equal(frameAt(1 - 1e-9, 30), 30)
  assert.equal(frameAt(1.0166, 30), 30)
  assert.equal(reverseSkipped(50, 49, 1), false)
  assert.equal(reverseSkipped(50, 50, 0.25), false)
  assert.equal(reverseSkipped(50, 48, 1), true)
  assert.equal(reverseSkipped(50, 40, 2), false)
})

test('Clock: reverse runs back from the end, stops at 0, direction change re-anchors', async () => {
  const f = fakeCtx()
  const c = new Clock(f.ctx)
  c.duration = 10
  c.setDir(-1)
  await c.play()
  assert.equal(c.now(), 10)
  f.set(2)
  assert.equal(c.now(), 8)
  c.setRate(2)
  f.set(3)
  assert.equal(c.now(), 6)
  c.setDir(1)
  f.set(4)
  assert.equal(c.now(), 8)
  c.setDir(-1)
  f.set(100)
  assert.equal(c.now(), 0)
  assert.equal(c.atBoundary, true)
})

test('a view extrapolates the editor clock at its rate and direction, inside [0, duration]', () => {
  const base = { now: 5, duration: 10 }
  assert.equal(extrapolate({ ...base }, 1), 6)
  assert.equal(extrapolate({ ...base, rate: 2 }, 1), 7)
  assert.equal(extrapolate({ ...base, rate: 0.5 }, 2), 6)
  assert.equal(extrapolate({ ...base, rate: 4 }, 10), 10)
  assert.equal(extrapolate({ ...base, rate: 1, dir: -1 }, 10), 0)
  // malformed rate from an older or hostile sender falls back to 1
  assert.equal(extrapolate({ ...base, rate: 3 as number }, 1), 6)
  assert.equal(extrapolate({ ...base, rate: NaN }, 1), 6)
})
