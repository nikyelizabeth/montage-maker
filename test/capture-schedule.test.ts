/**
 * CAP-schedule: arming model + privacy. Fake clock only — no hardware, no real capture.
 * Silent-capture impossibility is the checkpoint-1 acceptance gate.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'path'
import {
  CAPTURE_DELAY_PRESETS_MS,
  CAPTURE_INTERVAL_PRESETS_MS,
  CAPTURE_SCHEDULE_CAPS,
  CaptureArmScheduler,
  fireIsUserInitiated,
  type CaptureFireEvent
} from '../src/shared/captureSchedule'
import { CaptureScheduleHost, type ScheduleTimerHandle } from '../src/main/captureScheduleHost'
import { CaptureController } from '../src/main/captureController'
import { CaptureStore } from '../src/main/captureStore'
import { createCaptureHandlers } from '../src/main/captureIpc'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'
import { indicatorFor } from '../src/shared/capture'
import { commandById } from '../src/shared/commands'

function clock() {
  let t = 1_000_000
  return { now: () => t, tick: (ms: number) => { t += ms } }
}

const nullSrc: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const PLAIN: Protection = { protected: false }
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-capsched-'))

test('presets cover 3/5/10 s delays and second/minute intervals', () => {
  assert.deepEqual([...CAPTURE_DELAY_PRESETS_MS], [3_000, 5_000, 10_000])
  assert.ok(CAPTURE_INTERVAL_PRESETS_MS.includes(5_000))
  assert.ok(CAPTURE_INTERVAL_PRESETS_MS.includes(60_000))
  assert.ok(CAPTURE_SCHEDULE_CAPS.minEveryMs >= 1_000)
})

test('silent capture is impossible: no arm without userInitiated; no fire without arm; cancel before fire leaves zero fires', () => {
  const k = clock()
  const s = new CaptureArmScheduler(k.now)
  assert.equal(s.status.phase, 'idle')
  assert.equal(s.status.visible, false)

  // Automation cannot arm.
  const refused = s.arm({ mode: 'delay', everyMs: 3_000, userInitiated: false })
  assert.equal(refused.phase, 'idle')
  assert.equal(refused.visible, false)
  assert.match(refused.notice ?? '', /choose it/i)
  k.tick(60_000)
  assert.deepEqual(s.tick().fires, [])

  // Explicit arm is visible.
  const armed = s.arm({ mode: 'delay', everyMs: 5_000, userInitiated: true })
  assert.equal(armed.phase, 'armed')
  assert.equal(armed.visible, true)
  assert.equal(armed.cancelEnabled, true)
  assert.match(armed.label, /5 seconds/i)
  assert.ok((armed.remainingMs ?? 0) <= 5_000)

  // Cancel before the due time: no fire, idle, nothing for CaptureController to start.
  k.tick(2_000)
  const cancelled = s.cancel()
  assert.equal(cancelled.phase, 'idle')
  assert.equal(cancelled.visible, false)
  assert.equal(cancelled.fireCount, 0)
  assert.match(cancelled.notice ?? '', /cancelled/i)
  k.tick(60_000)
  assert.deepEqual(s.tick().fires, [])
})

test('delay: fires once with userInitiated true; indicator path stays honest when start uses that fire', async () => {
  const k = clock()
  const s = new CaptureArmScheduler(k.now)
  s.arm({ mode: 'delay', everyMs: 3_000, userInitiated: true })
  k.tick(2_999)
  assert.deepEqual(s.tick().fires, [])
  k.tick(1)
  const { fires, status } = s.tick()
  assert.equal(fires.length, 1)
  assert.equal(fires[0]!.userInitiated, true)
  assert.equal(fires[0]!.mode, 'delay')
  assert.equal(fires[0]!.fireIndex, 0)
  assert.ok(fireIsUserInitiated(fires[0]!))
  assert.equal(status.phase, 'idle')
  assert.equal(status.fireCount, 1)

  // Glue contract: only start when the fire says so (same rule as capture:start).
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  const ev: CaptureFireEvent = fires[0]!
  assert.equal((await c.start(nullSrc, false)).state, 'idle') // would-be silent path refused
  const live = await c.start(nullSrc, ev.userInitiated)
  assert.equal(live.state, 'recording')
  assert.deepEqual(indicatorFor(live), { visible: true, label: 'Recording Null device', stopEnabled: true, paused: false })
  assert.equal(c.indicator.stopEnabled, true)
  await c.stop()
})

test('interval: repeats until cancel; each fire is user-initiated; cancel stops further fires', () => {
  const k = clock()
  const s = new CaptureArmScheduler(k.now)
  s.arm({ mode: 'interval', everyMs: 10_000, userInitiated: true, maxFires: 5 })
  assert.match(s.status.label, /every 10 seconds/i)

  const seen: CaptureFireEvent[] = []
  for (let i = 0; i < 3; i++) {
    k.tick(10_000)
    const { fires } = s.tick()
    assert.equal(fires.length, 1)
    seen.push(fires[0]!)
  }
  assert.equal(seen.length, 3)
  assert.ok(seen.every((f) => f.userInitiated === true && f.mode === 'interval'))
  assert.deepEqual(seen.map((f) => f.fireIndex), [0, 1, 2])
  assert.equal(s.status.phase, 'armed')
  assert.equal(s.status.visible, true)

  s.cancel()
  k.tick(60_000)
  assert.deepEqual(s.tick().fires, [])
  assert.equal(s.status.fireCount, 3)
})

test('invalid everyMs and delay maxFires=1; interval respects maxFires cap', () => {
  const k = clock()
  const s = new CaptureArmScheduler(k.now)
  assert.equal(s.arm({ mode: 'delay', everyMs: 100, userInitiated: true }).phase, 'idle')
  assert.match(s.status.notice ?? '', /at least/i)

  s.arm({ mode: 'delay', everyMs: 1_000, userInitiated: true })
  k.tick(1_000)
  assert.equal(s.tick().fires.length, 1)
  k.tick(1_000)
  assert.deepEqual(s.tick().fires, []) // delay never re-fires

  s.arm({ mode: 'interval', everyMs: 1_000, userInitiated: true, maxFires: 2 })
  k.tick(1_000)
  assert.equal(s.tick().fires.length, 1)
  k.tick(1_000)
  assert.equal(s.tick().fires.length, 1)
  assert.equal(s.status.phase, 'idle')
  k.tick(1_000)
  assert.deepEqual(s.tick().fires, [])
})

test('host: fake timers fire into onFire with userInitiated; cancel before due leaves zero starts', async () => {
  const k = clock()
  const pending: { fn: () => void; at: number; h: ScheduleTimerHandle }[] = []
  let starts = 0
  const host = new CaptureScheduleHost({
    now: k.now,
    setTimer: (fn, ms) => {
      const h = { __brand: 'schedule-timer' as const }
      pending.push({ fn, at: k.now() + ms, h })
      return h
    },
    clearTimer: (h) => {
      const i = pending.findIndex((p) => p.h === h)
      if (i >= 0) pending.splice(i, 1)
    },
    onFire: async (ev) => {
      assert.equal(ev.userInitiated, true)
      starts += 1
    }
  })

  host.arm({ mode: 'delay', everyMs: 3_000, userInitiated: false })
  assert.equal(host.status.phase, 'idle')
  assert.equal(pending.length, 0)

  host.arm({ mode: 'delay', everyMs: 3_000, userInitiated: true })
  assert.equal(host.status.visible, true)
  assert.equal(pending.length, 1)
  host.cancel()
  assert.equal(pending.length, 0)
  k.tick(10_000)
  assert.equal(starts, 0)

  host.arm({ mode: 'delay', everyMs: 2_000, userInitiated: true })
  k.tick(2_000)
  const due = pending.filter((p) => p.at <= k.now())
  for (const p of due) {
    const i = pending.indexOf(p)
    if (i >= 0) pending.splice(i, 1)
    p.fn()
  }
  await new Promise((r) => setImmediate(r))
  assert.equal(starts, 1)
  assert.equal(host.status.phase, 'idle')
})

test('IPC arm: refuses without userInitiated; cancel before fire leaves no capture; fire starts with indicator', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const controller = new CaptureController(store, true, k.now)
  const fires: CaptureFireEvent[] = []
  const host = new CaptureScheduleHost({
    now: k.now,
    // No real timers — tests drive due fires with tickNow after advancing the clock.
    setTimer: () => ({ __brand: 'schedule-timer' as const }),
    clearTimer: () => {},
    onFire: async (ev) => {
      fires.push(ev)
      await controller.start(nullSrc, ev.userInitiated)
    }
  })
  const h = createCaptureHandlers({
    controller,
    enabled: () => true,
    brokerSource: async () => nullSrc,
    scan: () => store.scan(),
    discard: (id) => store.discardCapture(id),
    loadAudioManifest: async () => null,
    scheduleHost: host
  })

  const refused = (await h['capture:arm'](null, { mode: 'delay', everyMs: 3_000 }, false)) as { schedule: { phase: string }; session: { state: string } }
  assert.equal(refused.schedule.phase, 'idle')
  assert.equal(refused.session.state, 'idle')
  assert.equal(controller.captureId, null)

  await h['capture:arm'](null, { mode: 'delay', everyMs: 3_000 }, true)
  await h['capture:arm-cancel'](null, true)
  k.tick(60_000)
  assert.deepEqual((await host.tickNow()).fires, [])
  assert.equal(fires.length, 0)
  assert.deepEqual(await store.scan(), [])

  await h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  k.tick(1_000)
  const { fires: due } = await host.tickNow()
  assert.equal(due.length, 1)
  assert.equal(fires.length, 1)
  assert.equal(controller.state.state, 'recording')
  assert.equal(controller.indicator.stopEnabled, true)
  await controller.stop()
})

test('capture.schedule command is registered for Ctrl K', () => {
  const c = commandById('capture.schedule')
  assert.ok(c)
  assert.match(c!.label, /Scheduled recording/i)
  assert.match(c!.description, /never|Cancel|picker/i)
})
