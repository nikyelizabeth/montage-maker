import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createLiveHandlers, type LiveBroadcastSink } from '../src/main/liveIpc'
import type { LiveCredentialStore } from '../src/main/liveCredentials'
import type { SinkStatus } from '../src/main/liveNetworkSink'
import { defaultBroadcastProfile } from '../src/shared/live/broadcastProfile'
import { LIVE_PRIVACY_SAFE_SLATE_RGB } from '../src/shared/live/privacyCurtain'

const KEY = 'live_123456_SECRETKEYvalue'
const profile = { ...defaultBroadcastProfile('p1', 'Test'), serverUrl: 'rtmps://ingest.example.com/live', width: 320, height: 180 }

function fakeSink(): LiveBroadcastSink & { frames: Uint8Array[]; starts: number } {
  let active = false
  const frames: Uint8Array[] = []
  const st = (): SinkStatus => ({
    state: active ? 'live' : 'idle', attempt: 0, backup: false, framesSent: frames.length, framesDropped: 0,
    framesSkipped: 0, bytesSent: 0, encoderPending: 0, targetKbps: active ? 3500 : null, lastError: null
  })
  return {
    frames, starts: 0,
    get active() { return active },
    async start() { this.starts++; active = true; return null },
    async stop() { active = false },
    pushFrame(b) { frames.push(b); return true },
    status: st
  } as LiveBroadcastSink & { frames: Uint8Array[]; starts: number }
}
function creds(): LiveCredentialStore & { saved: Map<string, string> } {
  const saved = new Map<string, string>()
  return { saved, has: async (id) => saved.has(id), get: async (id) => saved.get(id) ?? null, set: async (id, k) => { saved.set(id, k); return null }, remove: async (id) => { saved.delete(id) } }
}
async function mk(enabled: boolean) {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livebc-')), () => ({ protected: false })))
  const sink = fakeSink()
  const credentials = creds()
  const h = createLiveHandlers({ controller, enabled: () => enabled, load: async () => null, save: async () => undefined, broadcast: { sink, credentials } })
  return { h, sink, credentials, controller }
}

test('Go Live refuses without a click, without a key, with a bad address, and while dark; nothing connects', async () => {
  const dark = await mk(false)
  await assert.rejects(Promise.resolve(dark.h['live:go-live'](null, profile, true)), /not available/)
  const { h, sink, credentials } = await mk(true)
  const noClick = (await h['live:go-live'](null, profile, false)) as { ok: boolean; error: string }
  assert.equal(noClick.ok, false)
  const noKey = (await h['live:go-live'](null, profile, true)) as { ok: boolean; error: string }
  assert.equal(noKey.ok, false)
  assert.match(noKey.error, /stream key/)
  credentials.saved.set('p1', KEY)
  const bad = (await h['live:go-live'](null, { ...profile, serverUrl: 'https://x.example/live' }, true)) as { ok: boolean }
  assert.equal(bad.ok, false)
  assert.equal(sink.starts, 0)
})

test('key channels: need a click; the renderer can only ask whether a key exists', async () => {
  const { h, credentials } = await mk(true)
  await assert.rejects(Promise.resolve(h['live:broadcast-key-set'](null, 'p1', KEY, false)), /Invalid request/)
  assert.deepEqual(await h['live:broadcast-key-set'](null, 'p1', KEY, true), { ok: true })
  assert.equal(credentials.saved.get('p1'), KEY)
  const has = (await h['live:broadcast-key-has'](null, 'p1')) as Record<string, unknown>
  assert.deepEqual(has, { has: true })
  assert.equal(JSON.stringify(await h['live:go-live-status'](null)).includes(KEY), false)
  assert.ok(((await h['live:broadcast-key-set'](null, 'p1', 'has space', true)) as { ok: boolean }).ok === false)
  await h['live:broadcast-key-remove'](null, 'p1', true)
  assert.deepEqual(await h['live:broadcast-key-has'](null, 'p1'), { has: false })
})

test('Go Live → frames → curtain sends only the slate (renderer bytes never read) → Stop leaves the recording alone', async () => {
  const { h, sink, credentials, controller } = await mk(true)
  credentials.saved.set('p1', KEY)
  const set = { sources: [{ id: 'a', kind: 'camera' as const, label: 'Cam' }], scenes: [{ id: 's1', name: 'Main', layout: { id: 'single' as const }, sources: ['a'] }] }
  await h['live:program-start'](null, set, 's1', true)
  assert.equal(controller.state.state, 'recording')
  const r = (await h['live:go-live'](null, profile, true)) as { ok: boolean }
  assert.equal(r.ok, true)
  assert.equal(sink.starts, 1)
  const sensitive = new Uint8Array(320 * 180 * 4).fill(255)
  await h['live:go-live-frame'](null, sensitive)
  assert.equal(sink.frames[0], sensitive)
  await h['live:privacy-set'](null, true, true, { reason: 'command' })
  await h['live:go-live-frame'](null, sensitive)
  const sent = sink.frames[1]!
  assert.notEqual(sent, sensitive)
  assert.equal(sent.byteLength, 320 * 180 * 4)
  assert.deepEqual([sent[0], sent[1], sent[2]], [...LIVE_PRIVACY_SAFE_SLATE_RGB])
  await h['live:go-live-stop'](null)
  assert.equal(sink.active, false)
  assert.equal(controller.state.state, 'recording', 'stopping the broadcast does not stop the local recording')
  await h['live:program-stop'](null)
})
