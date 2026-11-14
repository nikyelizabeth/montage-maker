import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTimecodeFollower, parseFollowStep, FOLLOW_MIN_INTERVAL_MS, type TimecodeFollowDeps, type VideoFollowTarget } from '../src/renderer/src/store/timecodeFollow'

function rig(opts: { video?: boolean } = {}) {
  const calls: unknown[][] = []
  let playing = false
  let now = 0
  const video: VideoFollowTarget & { calls: unknown[][] } = {
    calls: [], rate: 1,
    seek(t) { this.calls.push(['seek', t]) }, play() { this.calls.push(['play']) }, pause() { this.calls.push(['pause']) },
    setSyncRate(r) { this.calls.push(['rate', r]); (this as { rate: number }).rate = r },
  }
  const deps: TimecodeFollowDeps = {
    locate: async s => { calls.push(['locate', s]) },
    play: async () => { calls.push(['play']); playing = true },
    stop: async () => { calls.push(['stop']); playing = false },
    playing: () => playing,
    video: () => (opts.video ? video : null),
    now: () => now,
  }
  return { follow: createTimecodeFollower(deps), calls, video, advance: (ms: number) => { now += ms }, setPlaying: (p: boolean) => { playing = p } }
}
const flush = () => new Promise(r => setTimeout(r, 0))
const locate = (sec: number, play = true, ratio = 1) => ({ state: 'locked', targetSec: sec, errorFrames: 0, ratio, command: { kind: 'locate', sec, play }, sampleRate: 48000, timecode: '01:00:00:00' })

test('locate+play -> music transport locate (samples at the transport rate) then play; stop -> stop', async () => {
  const r = rig()
  r.follow(locate(2.5))
  await flush()
  assert.deepEqual(r.calls, [['locate', 120000], ['play']])
  r.advance(FOLLOW_MIN_INTERVAL_MS + 1)
  r.follow({ state: 'idle', targetSec: 0, errorFrames: 0, ratio: 1, command: { kind: 'stop' }, sampleRate: 48000 })
  await flush()
  assert.deepEqual(r.calls.at(-1), ['stop'])
})

test('locate without play while playing stops after locating (scrub / park before start)', async () => {
  const r = rig()
  r.setPlaying(true)
  r.follow(locate(0, false))
  await flush()
  assert.deepEqual(r.calls, [['locate', 0], ['stop']])
})

test('throttle: a burst of the same command within the interval reaches the transport once', async () => {
  const r = rig()
  for (let i = 0; i < 10; i++) { r.follow(locate(1 + i * 0.01)); await flush(); r.advance(5) }
  assert.equal(r.calls.filter(c => c[0] === 'locate').length, 1)
  r.advance(FOLLOW_MIN_INTERVAL_MS)
  r.follow(locate(3))
  await flush()
  assert.equal(r.calls.filter(c => c[0] === 'locate').length, 2)
})

test('video player follows: seek + play on locate, speed trim only from a varispeed ratio (rate-limited), back to 1 on stop', async () => {
  const r = rig({ video: true })
  r.follow(locate(4, true, 1.02))
  await flush()
  assert.deepEqual(r.video.calls.slice(0, 3), [['seek', 4], ['rate', 1.02], ['play']])
  const none = (ratio: number) => ({ state: 'locked', targetSec: 4, errorFrames: 0, ratio, command: { kind: 'none' }, sampleRate: 48000 })
  r.follow(none(1.03)) // within RATIO_INTERVAL_MS of the last trim: dropped
  assert.equal(r.video.rate, 1.02)
  r.advance(150)
  r.follow(none(1.5)) // clamped to +10 %
  assert.equal(r.video.rate, 1.1)
  r.advance(150)
  r.follow({ state: 'idle', targetSec: 0, errorFrames: 0, ratio: 1, command: { kind: 'stop' }, sampleRate: 48000 })
  assert.deepEqual(r.video.calls.slice(-2), [['pause'], ['rate', 1]])
  await flush()
  assert.equal(r.calls.filter(c => c[0] === 'stop').length, 1, 'music was playing (locate+play): one stop')
  r.advance(150)
  r.follow({ state: 'idle', targetSec: 0, errorFrames: 0, ratio: 1, command: { kind: 'stop' }, sampleRate: 48000 })
  await flush()
  assert.equal(r.calls.filter(c => c[0] === 'stop').length, 1, 'already stopped: no second stop')
})

test('malformed steps are ignored (numbers only, bounded)', async () => {
  const r = rig({ video: true })
  for (const bad of [null, 'x', { state: 'locked' }, { ...locate(1), command: { kind: 'locate', sec: -1, play: true } }, { ...locate(1), ratio: 9 }, { ...locate(1), state: 'boss' }, { ...locate(1), command: { kind: 'eject' } }]) {
    assert.equal(parseFollowStep(bad), null)
    r.follow(bad)
  }
  await flush()
  assert.equal(r.calls.length + r.video.calls.length, 0)
  const noRate = parseFollowStep({ ...locate(1), sampleRate: 'x' })
  assert.equal(noRate?.sampleRate, 0)
})
