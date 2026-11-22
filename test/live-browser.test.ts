import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createLiveHandlers } from '../src/main/liveIpc'
import { createLiveBrowserBroker, type LiveBrowserSession } from '../src/main/liveBrowser'
import {
  LIVE_BROWSER_FIXTURES,
  LIVE_BROWSER_MAX_FPS,
  LIVE_BROWSER_MAX_HEIGHT,
  LIVE_BROWSER_MAX_WIDTH,
  authorizeLiveBrowserUrl,
  liveBrowserAfterFault,
  liveBrowserPartition
} from '../src/shared/live/browserPolicy'
import {
  applyLiveBrowserFault,
  liveBrowserFrameForState,
  liveBrowserPictureFrame
} from '../src/shared/live/browserAdapter'
import { composeLiveProgram } from '../src/shared/live/compositor'
import type { LiveSceneSet } from '../src/shared/live/scene'
import { addSource, setBrowserSourceUrl, removeSource } from '../src/shared/live/sceneEdit'

const browserSet = (): LiveSceneSet => ({
  sources: [{ id: 'b1', kind: 'browser', label: 'Overlay' }],
  scenes: [{ id: 's1', name: 'Main', layout: { id: 'single' }, sources: ['b1'] }]
})

function mockSession(onClear?: () => void): LiveBrowserSession & { cancelled: string[] } {
  const cancelled: string[] = []
  const ses: LiveBrowserSession & { cancelled: string[] } = {
    cancelled,
    clearStorageData: async () => { onClear?.() },
    setPermissionRequestHandler: (h) => { h(null, 'media', (allow) => assert.equal(allow, false)) },
    setPermissionCheckHandler: (h) => { assert.equal(h(), false) },
    setDisplayMediaRequestHandler: (h) => { h({}, (streams) => assert.deepEqual(streams, {})) },
    setDevicePermissionHandler: (h) => { assert.equal(h(), false) },
    webRequest: {
      onBeforeRequest: (_filter, listener) => {
        listener({ url: 'file:///tmp/x' }, (r) => { if (r.cancel) cancelled.push('file') })
        listener({ url: 'https://example.com/ok' }, (r) => { if (r.cancel) cancelled.push('https') })
      }
    }
  }
  return ses
}

test('policy: user-initiated https ok; protected / file / data / js refused', () => {
  const ok = authorizeLiveBrowserUrl(LIVE_BROWSER_FIXTURES.benignAnimated.url, {
    protectedProfile: false,
    userInitiated: true
  })
  assert.equal(ok.ok, true)
  if (ok.ok) assert.match(ok.url, /^https:\/\//)

  assert.equal(
    authorizeLiveBrowserUrl(LIVE_BROWSER_FIXTURES.benignAnimated.url, {
      protectedProfile: false,
      userInitiated: false
    }).ok,
    false
  )
  assert.match(
    (authorizeLiveBrowserUrl(LIVE_BROWSER_FIXTURES.benignAnimated.url, {
      protectedProfile: true,
      userInitiated: true
    }) as { error: string }).error,
    /protected profile/
  )
  for (const bad of [
    LIVE_BROWSER_FIXTURES.maliciousFile,
    LIVE_BROWSER_FIXTURES.maliciousData,
    LIVE_BROWSER_FIXTURES.maliciousJs
  ]) {
    const r = authorizeLiveBrowserUrl(bad.url, { protectedProfile: false, userInitiated: true })
    assert.equal(r.ok, false, bad.id)
  }
})

test('policy: resolution and fps caps', () => {
  const over = authorizeLiveBrowserUrl('https://example.com/x', {
    protectedProfile: false,
    userInitiated: true,
    limits: { width: LIVE_BROWSER_MAX_WIDTH + 1, height: 720, fps: 30 }
  })
  assert.equal(over.ok, false)
  const fps = authorizeLiveBrowserUrl('https://example.com/x', {
    protectedProfile: false,
    userInitiated: true,
    limits: { width: 1280, height: LIVE_BROWSER_MAX_HEIGHT, fps: LIVE_BROWSER_MAX_FPS + 1 }
  })
  assert.equal(fps.ok, false)
})

test('partition names isolate profiles and never use persist:', () => {
  const a = liveBrowserPartition('profile-A', 'src1')
  const b = liveBrowserPartition('profile-B', 'src1')
  assert.notEqual(a, b)
  assert.ok(!a.startsWith('persist:'))
  assert.ok(!b.startsWith('persist:'))
})

test('crash/overload → fallback keeps recording flag', () => {
  const crash = liveBrowserAfterFault('live', 'crash')
  assert.equal(crash.state, 'fallback')
  assert.equal(crash.keepRecording, true)
  const overload = applyLiveBrowserFault('authorized', 'overload')
  assert.equal(overload.state, 'fallback')
  assert.equal(overload.keepRecording, true)
  const rev = liveBrowserAfterFault('live', 'revoke')
  assert.equal(rev.state, 'revoked')
})

test('adapter: benign fixture + fallback compose through shared compositor', () => {
  const set = browserSet()
  const scene = set.scenes[0]!
  const benign = liveBrowserPictureFrame('b1', 'fixture-benign', { width: 64, height: 36, tMs: 100 })
  const composed = composeLiveProgram(scene, set.sources, [benign], 64, 36, { backend: 'preview-canvas' })
  assert.deepEqual(composed.painted, ['b1'])
  assert.equal(composed.skipped.length, 0)
  const mean = composed.rgba.reduce((a, v) => a + v, 0) / composed.rgba.length
  assert.ok(mean > 1)

  const fault = liveBrowserFrameForState('b1', 'fallback', { width: 64, height: 36 })
  assert.equal(fault.label, 'fallback')
  assert.ok(fault.frame)
  const fb = composeLiveProgram(scene, set.sources, [fault.frame!], 64, 36)
  assert.deepEqual(fb.painted, ['b1'])
})

test('scene edit: authorize URL on browser source; revoke removes source', () => {
  let set = browserSet()
  const a = setBrowserSourceUrl(set, 'b1', 'https://example.com/overlay.html')
  assert.equal(a.error, null)
  assert.equal(a.set.sources[0]?.browserUrl, 'https://example.com/overlay.html')
  const bad = setBrowserSourceUrl(set, 'b1', '')
  assert.ok(bad.error)
  const cam = addSource(set, 'camera', 'Cam')
  set = cam.set
  const wrong = setBrowserSourceUrl(set, set.sources.find((s) => s.kind === 'camera')!.id, 'https://example.com/')
  assert.match(wrong.error ?? '', /browser/)
  const gone = removeSource(a.set, 'b1')
  assert.equal(gone.error, null)
  assert.equal(gone.set.sources.length, 0)
  assert.deepEqual(gone.set.scenes[0]?.sources, [])
})

test('broker dry-run: authorize, revoke clears entry; protected refuses', async () => {
  let cleared = 0
  const factory = (): LiveBrowserSession => mockSession(() => { cleared++ })
  const broker = createLiveBrowserBroker({
    protectedProfile: () => false,
    profileKey: () => 'test-profile',
    sessionFactory: factory
  })
  const r = await broker.authorize('b1', LIVE_BROWSER_FIXTURES.benignAnimated.url, true)
  assert.equal(r.ok, true)
  if (r.ok) assert.ok(r.partition && !r.partition.startsWith('persist:'))
  assert.equal((broker.status('b1') as { state: string }).state, 'authorized')
  assert.ok(cleared >= 1)

  const faulted = broker.fault('b1', 'crash')
  assert.equal(faulted?.state, 'fallback')

  const rev = await broker.revoke('b1', true)
  assert.equal(rev.ok, true)
  assert.equal(broker.status('b1'), null)
  assert.ok(cleared >= 2)

  const locked = createLiveBrowserBroker({
    protectedProfile: () => true,
    profileKey: () => 'p',
    sessionFactory: null
  })
  const denied = await locked.authorize('b1', 'https://example.com/', true)
  assert.equal(denied.ok, false)
})

test('IPC: authorize + revoke round-trip; protected refuse; dark gate', async () => {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livebr-')), () => ({ protected: false })))
  let stored: unknown = null
  let protectedProfile = false
  const browser = createLiveBrowserBroker({
    protectedProfile: () => protectedProfile,
    profileKey: () => 'ipc-profile',
    sessionFactory: null
  })
  const h = createLiveHandlers({
    controller,
    enabled: () => true,
    load: async () => stored,
    save: async (s) => { stored = s },
    browser
  })
  const set = browserSet()
  await h['live:scenes-save'](null, set, true)

  const badUser = (await h['live:browser-authorize'](null, set, 'b1', LIVE_BROWSER_FIXTURES.benignAnimated.url, false)) as { ok: boolean }
  assert.equal(badUser.ok, false)

  const file = (await h['live:browser-authorize'](null, set, 'b1', LIVE_BROWSER_FIXTURES.maliciousFile.url, true)) as { ok: boolean }
  assert.equal(file.ok, false)

  const ok = (await h['live:browser-authorize'](null, set, 'b1', LIVE_BROWSER_FIXTURES.benignAnimated.url, true)) as {
    ok: boolean
    set: LiveSceneSet
    url: string
  }
  assert.equal(ok.ok, true)
  assert.match(ok.url, /^https:\/\//)
  assert.equal(ok.set.sources[0]?.browserUrl, ok.url)
  stored = ok.set

  protectedProfile = true
  const refused = (await h['live:browser-authorize'](null, ok.set, 'b1', 'https://example.com/other', true)) as { ok: boolean; error: string }
  assert.equal(refused.ok, false)
  assert.match(refused.error, /protected/)
  protectedProfile = false

  const rev = (await h['live:browser-revoke'](null, ok.set, 'b1', true)) as { ok: boolean; set: LiveSceneSet }
  assert.equal(rev.ok, true)
  assert.equal(rev.set.sources.length, 0)

  const dark = createLiveHandlers({
    controller,
    enabled: () => false,
    load: async () => null,
    save: async () => {},
    browser
  })
  await assert.rejects(Promise.resolve(dark['live:browser-authorize'](null, set, 'b1', 'https://example.com/', true)), /not available/)
})
