/**
 * BC-markers-schedule / LV-12 + LV-13b: local markers, platform-mark fail-safe, private-test honesty.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createLiveHandlers } from '../src/main/liveIpc'
import type { LiveCredentialStore } from '../src/main/liveCredentials'
import type { LiveBroadcastSink } from '../src/main/liveIpc'
import type { SinkStatus } from '../src/main/liveNetworkSink'
import { defaultBroadcastProfile } from '../src/shared/live/broadcastProfile'
import { resolvePlatformMark, redactMarkerNotice } from '../src/shared/live/streamMarkers'
import { privateTestCapability, resolvePrivateTestRequest, assertNeverPublicDefault } from '../src/shared/live/platformPrivacy'
import type { CaptureSource } from '../src/shared/capture'

const nullSrc: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }

function sink(): LiveBroadcastSink {
  let active = false
  const st = (): SinkStatus => ({
    state: active ? 'live' : 'idle', attempt: 0, backup: false, framesSent: 0, framesDropped: 0,
    framesSkipped: 0, bytesSent: 0, encoderPending: 0, targetKbps: null, lastError: null
  })
  return {
    get active() { return active },
    async start() { active = true; return null },
    async stop() { active = false },
    pushFrame() { return true },
    status: st
  }
}
function creds(): LiveCredentialStore {
  const saved = new Map<string, string>()
  return {
    has: async (id) => saved.has(id),
    get: async (id) => saved.get(id) ?? null,
    set: async (id, k) => { saved.set(id, k); return null },
    remove: async (id) => { saved.delete(id) }
  }
}

async function mk(opts: { token?: boolean } = {}) {
  const controller = new CaptureController(
    new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livemark-')), () => ({ protected: false }))
  )
  const h = createLiveHandlers({
    controller,
    enabled: () => true,
    load: async () => null,
    save: async () => undefined,
    broadcast: { sink: sink(), credentials: creds() },
    hasPlatformMarkToken: async () => opts.token === true
  })
  return { h, controller }
}

test('marker-local-while-recording: hotkey path writes local mark; no key in payload', async () => {
  const { h, controller } = await mk()
  await controller.start(nullSrc, true)
  const r = (await h['live:marker'](null, { name: 'Cue' }, true)) as {
    ok: boolean; marker?: { name: string; id: string; t: number }; platform?: { localOnly?: boolean }
  }
  assert.equal(r.ok, true)
  assert.equal(r.marker?.name, 'Cue')
  assert.ok(typeof r.marker?.t === 'number')
  const blob = JSON.stringify(r)
  assert.equal(blob.includes('SECRET'), false)
  assert.equal(blob.includes('rtmp'), false)
  await controller.stop()
})

test('platform-mark-opt-in-missing-token: fail-safe refuse for platform side', () => {
  const missing = resolvePlatformMark({ userInitiated: true, platformMark: true, hasToken: false })
  assert.equal(missing.ok, false)
  if (!missing.ok) assert.match(missing.error, /token/i)
  const localOnly = resolvePlatformMark({ userInitiated: true, platformMark: false, hasToken: false })
  assert.equal(localOnly.ok, true)
  if (localOnly.ok) assert.equal(localOnly.sent, false)
})

test('platform mark via IPC with missing token reports platform error; local mark still kept when recording', async () => {
  const { h, controller } = await mk({ token: false })
  await controller.start(nullSrc, true)
  const r = (await h['live:marker'](null, { platformMark: true, profileId: 'main' }, true)) as {
    ok: boolean; marker?: { id: string }; platform?: { ok: boolean; error?: string }
  }
  assert.equal(r.ok, true)
  assert.ok(r.marker?.id)
  assert.equal(r.platform?.ok, false)
  assert.match(r.platform?.error ?? '', /token/i)
  await controller.stop()
})

test('private test: custom RTMP honest unavailable; never public default', async () => {
  const cap = privateTestCapability('custom-rtmp')
  assert.equal(cap.supported, false)
  const noClick = resolvePrivateTestRequest('custom-rtmp', false)
  assert.equal(noClick.ok, false)
  const { h } = await mk()
  const r = (await h['live:private-test'](null, { kind: 'custom-rtmp' }, true)) as {
    ok: boolean; error?: string; wentLive?: boolean
  }
  assert.equal(r.ok, false)
  assert.equal(r.wentLive, false)
  assert.match(r.error ?? '', /private|unlisted|RTMP/i)
  assert.equal(assertNeverPublicDefault(null), true)
  assert.equal(assertNeverPublicDefault('public'), false)
})

test('marker refused without click; dark liveStudio gate', async () => {
  const controller = new CaptureController(
    new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livemark2-')), () => ({ protected: false }))
  )
  const dark = createLiveHandlers({
    controller, enabled: () => false, load: async () => null, save: async () => undefined
  })
  await assert.rejects(Promise.resolve(dark['live:marker'](null, {}, true)), /not available/i)
  const lit = createLiveHandlers({
    controller, enabled: () => true, load: async () => null, save: async () => undefined, broadcast: { sink: sink(), credentials: creds() }
  })
  const noClick = (await lit['live:marker'](null, {}, false)) as { ok: boolean }
  assert.equal(noClick.ok, false)
})

test('redactMarkerNotice strips rtmp and long tokens', () => {
  const out = redactMarkerNotice('see rtmps://ingest.example/live and tok_ABCDEFGHIJKLMNOPQRSTUV')
  assert.equal(out.includes('ingest.example'), false)
  assert.equal(out.includes('ABCDEFGHIJKLMNOPQRSTUV'), false)
})

test('Go Live profile still has no visibility smuggling field required', () => {
  const p = defaultBroadcastProfile('main', 'Live')
  assert.equal('visibility' in p, false)
})
