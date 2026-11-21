/**
 * FIX-REVIEW-1.6.23-capture-guard: a scheduled capture never enters recording without an acknowledged editor,
 * auto-stops when no chunk arrives, and the preload exposes exactly one `capture` bridge. Null device, fake timers only.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'path'
import { CaptureController } from '../src/main/captureController'
import { CaptureStore } from '../src/main/captureStore'
import { createCaptureHandlers, SCHEDULE_NEEDS_EDITOR_NOTICE, SCHEDULE_NO_DATA_NOTICE } from '../src/main/captureIpc'
import type { ScheduleTimerHandle } from '../src/main/captureScheduleHost'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'

const nullSrc: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const PLAIN: Protection = { protected: false }

async function rig(editorId: () => number | null, store?: CaptureStore) {
  let t = 1_000_000
  const timers: { fn: () => void; h: ScheduleTimerHandle }[] = []
  const dogs: { fn: () => void; h: object; ms: number }[] = []
  const notices: Array<{ ok: boolean; notice: string | null }> = []
  const s = store ?? new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capguard-')), () => PLAIN)
  const controller = new CaptureController(s, true, () => t)
  const h = createCaptureHandlers({
    controller,
    enabled: () => true,
    brokerSource: async () => nullSrc,
    scan: () => s.scan(),
    discard: (id) => s.discardCapture(id),
    loadAudioManifest: async () => null,
    notifyScheduleFire: (p) => { notices.push(p) },
    editorSenderId: editorId,
    scheduleTimers: {
      now: () => t,
      setTimer: (fn) => { const hh = { __brand: 'schedule-timer' as const }; timers.push({ fn, h: hh }); return hh },
      clearTimer: (hh) => { const i = timers.findIndex((x) => x.h === hh); if (i >= 0) timers.splice(i, 1) }
    },
    watchdog: {
      set: (fn, ms) => { const o = {}; dogs.push({ fn, h: o, ms }); return o },
      clear: (o) => { const i = dogs.findIndex((x) => x.h === o); if (i >= 0) dogs.splice(i, 1) }
    },
    firstChunkTimeoutMs: 5_000
  })
  const fire = async () => {
    t += 1_000
    const due = timers.splice(0)
    const before = notices.length
    for (const x of due) x.fn()
    // Start does real file I/O: wait for the fire's notice instead of a fixed number of ticks.
    for (let i = 0; i < 200 && notices.length === before; i++) await new Promise((r) => setTimeout(r, 5))
  }
  return { h, controller, notices, dogs, fire }
}

test('fire with no editor window: no recording, notice shown', async () => {
  const r = await rig(() => null)
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'idle')
  assert.equal(r.controller.captureId, null)
  assert.deepEqual(r.notices, [{ ok: false, mode: 'delay', fireIndex: 0, notice: SCHEDULE_NEEDS_EDITOR_NOTICE }])
  assert.match(SCHEDULE_NEEDS_EDITOR_NOTICE, /open the editor to record/)
})

test('Player-only / editor not acknowledged: window exists but never acked -> no recording', async () => {
  const r = await rig(() => 7)
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'idle')
  assert.equal(r.notices[0]?.notice, SCHEDULE_NEEDS_EDITOR_NOTICE)
})

test('ack from a different window (player) does not count; unack removes the editor ack', async () => {
  const r = await rig(() => 7)
  await r.h['capture:schedule-ack']({ sender: { id: 9 } })
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'idle')

  await r.h['capture:schedule-ack']({ sender: { id: 7 } })
  await r.h['capture:schedule-unack']({ sender: { id: 7 } })
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'idle')
})

test('locked profile: acknowledged editor but the store refuses to write -> no recording, notice relayed', async () => {
  const locked = new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capguard-lock-')), () => { throw new Error('This profile is locked.') })
  const r = await rig(() => 7, locked)
  await r.h['capture:schedule-ack']({ sender: { id: 7 } })
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'idle')
  assert.equal(r.notices.at(-1)?.ok, false)
  assert.equal(r.dogs.length, 0)
})

test('acknowledged editor: fire records, then no chunk -> auto-stop and state cleared', async () => {
  const r = await rig(() => 7)
  await r.h['capture:schedule-ack']({ sender: { id: 7 } })
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  assert.equal(r.controller.state.state, 'recording')
  assert.equal(r.controller.indicator.stopEnabled, true)
  assert.equal(r.dogs.length, 1)
  assert.equal(r.dogs[0]!.ms, 5_000)

  const before = r.notices.length
  r.dogs[0]!.fn()
  for (let i = 0; i < 200 && r.notices.length === before; i++) await new Promise((x) => setTimeout(x, 5))
  assert.notEqual(r.controller.state.state, 'recording')
  assert.equal(r.notices.at(-1)?.notice, SCHEDULE_NO_DATA_NOTICE)
})

test('a chunk before the timeout disarms the watchdog; the take keeps recording', async () => {
  const r = await rig(() => 7)
  await r.h['capture:schedule-ack']({ sender: { id: 7 } })
  await r.h['capture:arm'](null, { mode: 'delay', everyMs: 1_000 }, true)
  await r.fire()
  await r.h['capture:chunk'](null, new Uint8Array([1, 2, 3]))
  assert.equal(r.dogs.length, 0)
  assert.equal(r.controller.state.state, 'recording')
  await r.h['capture:stop'](null)
})

test('preload exposes exactly one capture bridge', async () => {
  const src = await readFile(path.join(import.meta.dirname, '..', 'src', 'preload', 'index.ts'), 'utf8')
  const hits = src.match(/^\s{2}capture:\s*\{/gm) ?? []
  assert.equal(hits.length, 1)
  assert.match(src, /scheduleAck/)
})
