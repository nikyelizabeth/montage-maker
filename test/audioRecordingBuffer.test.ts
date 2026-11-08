import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RecordingBufferSwitcher, TakeXruns, type BufferDevices } from '../src/main/audioRecordingBuffer'
import { CLOSED_STATE, type DeviceChoice, type DeviceState, type RecordingPreset } from '../src/shared/audioDevices'

function fake(opts: { frames?: number; reported?: number[]; failAt?: number; driverPicks?: number } = {}) {
  const f = {
    opens: [] as number[],
    state: { ...CLOSED_STATE, state: 'open', backend: 'wasapi-exclusive', outputId: 'out', inputId: 'in', sampleRate: 48000, bufferFrames: opts.frames ?? 512 } as DeviceState,
    reportedSizes: () => opts.reported,
    async open(c: DeviceChoice) {
      f.opens.push(c.bufferFrames)
      if (c.bufferFrames === opts.failAt) {
        f.state = { ...CLOSED_STATE }
        return { ok: false as const, error: 'refused' }
      }
      f.state = { ...f.state, state: 'open', bufferFrames: opts.driverPicks ?? c.bufferFrames }
      return { ok: true as const, value: f.state }
    }
  }
  return f satisfies BufferDevices & { opens: number[] }
}
const on = (frames = 64): RecordingPreset => ({ enabled: true, frames })
const make = (d: BufferDevices, preset: RecordingPreset, normal = 512) => new RecordingBufferSwitcher(d, async () => preset, async () => normal)
const ctx = (armedOrMonitoring: boolean, takeActive = false) => () => ({ armedOrMonitoring, takeActive })

test('arm switches to the preset size, stop of recording with nothing armed restores the normal size', async () => {
  const d = fake()
  const s = make(d, on(64))
  assert.equal((await s.sync(ctx(true))).switchedTo, 64)
  assert.equal((await s.sync(ctx(true))).switchedTo, null, 'already at the preset size: no second reopen')
  assert.equal((await s.sync(ctx(false))).switchedTo, 512)
  assert.deepEqual(d.opens, [64, 512])
  assert.equal((await s.sync(ctx(false))).switchedTo, null)
})

test('never reopens while a take is active, in either direction', async () => {
  const d = fake()
  const s = make(d, on(64))
  await s.sync(ctx(true))
  assert.equal((await s.sync(ctx(false, true))).switchedTo, null)
  assert.equal((await s.sync(ctx(true, true))).switchedTo, null)
  assert.deepEqual(d.opens, [64])
  assert.equal((await s.sync(ctx(false))).switchedTo, 512, 'restored once the take is over')
  const d2 = fake()
  assert.equal((await make(d2, on(64)).sync(ctx(true, true))).switchedTo, null)
  assert.deepEqual(d2.opens, [])
})

test('the takeActive flag is read when the job runs, not when it was queued', async () => {
  const d = fake()
  const s = make(d, on(64))
  let take = false
  const p = s.sync(() => ({ armedOrMonitoring: true, takeActive: take }))
  take = true
  assert.equal((await p).switchedTo, null)
  assert.deepEqual(d.opens, [])
})

test('a take that starts while the preset is being read wins: no reopen (re-checked right before open)', async () => {
  const d = fake()
  let take = false
  const s = new RecordingBufferSwitcher(d, async () => { take = true; return on(64) }, async () => 512)
  assert.equal((await s.sync(() => ({ armedOrMonitoring: true, takeActive: take }))).switchedTo, null)
  assert.deepEqual(d.opens, [])
  const d2 = fake()
  const s2 = new RecordingBufferSwitcher(d2, async () => on(64), async () => 512)
  s2.beginStart()
  assert.equal((await s2.sync(ctx(true))).switchedTo, null)
  s2.endStart()
  assert.equal((await s2.sync(ctx(true))).switchedTo, 64)
})

test('preset off or device closed: nothing happens', async () => {
  const d = fake()
  assert.equal((await make(d, { enabled: false, frames: 64 }).sync(ctx(true))).switchedTo, null)
  const closed = fake()
  closed.state = { ...CLOSED_STATE }
  assert.equal((await make(closed, on(64)).sync(ctx(true))).switchedTo, null)
  assert.deepEqual([...d.opens, ...closed.opens], [])
})

test('a size the device lacks falls back to the nearest with a notice', async () => {
  const d = fake({ reported: [128, 256, 512] })
  const r = await make(d, on(32)).sync(ctx(true))
  assert.equal(r.switchedTo, 128)
  assert.match(r.notice ?? '', /does not support a 32-frame buffer; recording uses 128/)
})

test('a failed open puts the device back at its old size and says so', async () => {
  const d = fake({ failAt: 64 })
  const s = make(d, on(64))
  const r = await s.sync(ctx(true))
  assert.equal(r.switchedTo, null)
  assert.match(r.error ?? '', /could not be used/)
  assert.deepEqual(d.opens, [64, 512])
  assert.equal(d.state.state, 'open')
  assert.equal(d.state.bufferFrames, 512)
  assert.equal((await s.sync(ctx(false))).switchedTo, null, 'nothing to restore after a failed switch')
})

test('shared mode: a driver that picks another size does not cause a reopen on every arm change', async () => {
  const d = fake({ driverPicks: 480 })
  const s = make(d, on(64))
  const r = await s.sync(ctx(true))
  assert.match(r.notice ?? '', /driver used 480 frames instead of 64/)
  assert.equal((await s.sync(ctx(true))).switchedTo, null)
  assert.deepEqual(d.opens, [64])
  assert.equal((await s.sync(ctx(false))).switchedTo, 512)
})

test('a size the person chose is not touched when this class did not switch', async () => {
  const d = fake({ frames: 256 })
  const s = make(d, on(64), 512) // saved normal 512, but the device runs 256 and nothing was switched here
  assert.equal((await s.sync(ctx(false))).switchedTo, null)
  assert.deepEqual(d.opens, [])
})

test('take xruns: counted since the take started; a reopened device restarts the count; idle reports null', () => {
  const x = new TakeXruns()
  assert.equal(x.read(7), null)
  x.start(5)
  assert.equal(x.read(9), 4)
  x.reopened() // device counter restarted at 0
  assert.equal(x.read(2), 2)
  assert.equal(x.end(3), 3)
  assert.equal(x.read(3), null)
  x.reopened()
  assert.equal(x.read(3), null, 'reopening with no take does nothing')
  x.start(9)
  assert.equal(x.read(3), 0, 'a smaller counter never gives a negative count')
})

test('whenIdle waits for a reopen in progress', async () => {
  const d = fake()
  const s = make(d, on(64))
  const p = s.sync(ctx(true))
  await s.whenIdle()
  assert.deepEqual(d.opens, [64])
  await p
})
