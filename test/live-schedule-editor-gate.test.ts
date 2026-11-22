/**
 * FIX-REVIEW-1.7.1-ml: a scheduled Go Live / record never fires without the flag and an acknowledged editor
 * (the window that shows LIVE + Stop). Mirrors the scheduled-capture editorAcked() guard.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createLiveHandlers, SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE, type LiveBroadcastSink, type LiveScheduledStarter, type LiveScheduleFireNotice } from '../src/main/liveIpc'
import type { LiveCredentialStore } from '../src/main/liveCredentials'
import type { SinkStatus } from '../src/main/liveNetworkSink'
import { LiveScheduleHost } from '../src/main/liveScheduleHost'
import { defaultBroadcastProfile } from '../src/shared/live/broadcastProfile'
import { emptyLiveScheduleDoc, type LiveScheduleEntry } from '../src/shared/live/schedule'

const T0 = 1_700_000_000_000
const profile = { ...defaultBroadcastProfile('p1', 'Show'), serverUrl: 'rtmps://ingest.example.com/live', width: 320, height: 180 }

function entry(kind: 'stream' | 'record'): LiveScheduleEntry {
  return {
    id: 's1', executionId: 'ex-1', name: 'Show', kind, atMs: T0 - 1000, timeZone: 'UTC', profileId: 'p1',
    serverUrl: profile.serverUrl, consent: true, missedRunPolicy: 'skip', status: 'scheduled', cancelled: false, graceMs: 5 * 60 * 1000
  }
}

function fakeSink(): LiveBroadcastSink & { starts: number } {
  let active = false
  return {
    starts: 0,
    get active() { return active },
    async start() { this.starts++; active = true; return null },
    async stop() { active = false },
    pushFrame() { return true },
    status: (): SinkStatus => ({
      state: active ? 'live' : 'idle', attempt: 0, backup: false, framesSent: 0, framesDropped: 0,
      framesSkipped: 0, bytesSent: 0, encoderPending: 0, targetKbps: active ? 3500 : null, lastError: null
    })
  } as LiveBroadcastSink & { starts: number }
}

async function rig(opts: { editorId?: number | null; enabled?: boolean; kind?: 'stream' | 'record' } = {}) {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livesched-')), () => ({ protected: false })))
  const sink = fakeSink()
  const saved = new Map<string, string>([['p1', 'live_123456_SECRETKEYvalue']])
  const credentials: LiveCredentialStore = {
    has: async (id) => saved.has(id), get: async (id) => saved.get(id) ?? null,
    set: async (id, k) => { saved.set(id, k); return null }, remove: async (id) => { saved.delete(id) }
  }
  const notices: LiveScheduleFireNotice[] = []
  let starter: LiveScheduledStarter | null = null
  let editor: number | null = opts.editorId === undefined ? 7 : opts.editorId
  const recordFires: string[] = []
  const host = new LiveScheduleHost({
    now: () => T0,
    isLocked: () => false,
    hasCredential: () => true,
    canFire: () => (starter ? starter.canFire() : 'not ready'),
    onDeferred: (_e, notice) => { notices.push({ ok: false, kind: 'stream', notice }) },
    onFire: async (e) => {
      if (e.kind === 'record') { recordFires.push(e.id); return null }
      return starter!.start({ ...profile })
    }
  })
  const h = createLiveHandlers({
    controller, enabled: () => opts.enabled ?? true, load: async () => null, save: async () => undefined,
    broadcast: { sink, credentials },
    schedule: {
      load: async () => ({ state: 'new', doc: emptyLiveScheduleDoc() }) as never,
      save: async () => ({ ok: true }) as never,
      isLocked: () => false,
      host,
      editorSenderId: () => editor,
      notifyFire: (p) => { notices.push(p) },
      bind: (s) => { starter = s }
    }
  })
  host.load({ ...emptyLiveScheduleDoc(), revision: 1, entries: [entry(opts.kind ?? 'stream')] })
  return { h, sink, host, notices, recordFires, setEditor: (id: number | null) => { editor = id } }
}

test('scheduled stream with no acknowledged editor: refused with notice, sink.start not called, entry stays due', async () => {
  const r = await rig()
  await r.host.tickNow()
  assert.equal(r.sink.starts, 0)
  assert.equal(r.notices.length, 1)
  assert.equal(r.notices[0]!.notice, SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE)
  assert.equal(r.host.snapshot().entries[0]!.status, 'scheduled')
})

test('scheduled stream does not fire when the flag is off, even with an acked editor', async () => {
  const r = await rig({ enabled: false })
  await assert.rejects(Promise.resolve(r.h['live:schedule-ack']({ sender: { id: 7 } })), /not available/)
  await r.host.tickNow()
  assert.equal(r.sink.starts, 0)
  assert.match(r.notices[0]!.notice ?? '', /not available/)
})

test('an ack from a different window does not open the gate', async () => {
  const r = await rig({ editorId: 7 })
  await r.h['live:schedule-ack']({ sender: { id: 99 } })
  await r.host.tickNow()
  assert.equal(r.sink.starts, 0)
})

test('with an acked editor the fire goes through the go-live path: liveProfile set and LIVE notify sent', async () => {
  const r = await rig()
  await r.host.tickNow() // deferred: no editor yet
  assert.equal(r.sink.starts, 0)
  await r.h['live:schedule-ack']({ sender: { id: 7 } }) // editor appears -> due entry fires
  await new Promise((res) => setTimeout(res, 20))
  assert.equal(r.sink.starts, 1)
  const live = r.notices.find((n) => n.ok)
  assert.ok(live, 'LIVE notify sent')
  assert.equal(live!.kind, 'stream')
  assert.equal(live!.profile?.id, 'p1')
  assert.equal(r.host.snapshot().entries[0]!.status, 'fired')
  // liveProfile is set: a program frame is accepted for the profile (otherwise sent:false).
  const f = (await r.h['live:go-live-frame'](null, new Uint8Array(profile.width * profile.height * 4))) as { sent: boolean }
  assert.equal(f.sent, true)
})

test('record-kind schedule is held by the same editor assertion until an editor is acknowledged', async () => {
  const r = await rig({ kind: 'record' })
  await r.host.tickNow()
  assert.deepEqual(r.recordFires, [])
  assert.equal(r.notices[0]!.notice, SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE)
  await r.h['live:schedule-ack']({ sender: { id: 7 } })
  await new Promise((res) => setTimeout(res, 20))
  assert.deepEqual(r.recordFires, ['s1'])
})
