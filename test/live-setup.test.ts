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
import { ingestEndpoint, runLiveSetupTest } from '../src/main/liveSetupTest'
import {
  SIMULATED_CAPACITY,
  applyRecommendationToProfile,
  capacityTierFromHardware,
  recommendSetup,
  uploadTierFromKbps
} from '../src/shared/live/setupRecommend'
import { defaultBroadcastProfile } from '../src/shared/live/broadcastProfile'

test('low/mid/high simulated fixtures select expected recommendations', () => {
  const low = recommendSetup(SIMULATED_CAPACITY.low)
  assert.equal(low.width, 854)
  assert.equal(low.height, 480)
  assert.equal(low.fps, 30)
  assert.equal(low.preset, 'ultrafast')
  assert.equal(low.source, 'simulated')
  assert.ok(low.videoKbps <= 1_500)
  assert.match(low.rationale, /Simulated/i)

  const mid = recommendSetup(SIMULATED_CAPACITY.mid)
  assert.equal(mid.width, 1280)
  assert.equal(mid.height, 720)
  assert.equal(mid.preset, 'veryfast')
  assert.ok(mid.videoKbps <= 3_500)

  const high = recommendSetup(SIMULATED_CAPACITY.high)
  assert.equal(high.width, 1920)
  assert.equal(high.height, 1080)
  assert.ok(high.videoKbps <= 6_000)
  assert.equal(high.encoder, 'libx264')

  const capped = recommendSetup({ tier: 'high', uploadKbps: 1_000, source: 'measured' })
  assert.equal(capped.videoKbps, 700)
  assert.match(capped.rationale, /Measured/)
})

test('hardware tier mapping and upload tiers', () => {
  assert.equal(capacityTierFromHardware({ logicalCores: 2, totalRamBytes: 4 * 1024 ** 3 }), 'low')
  assert.equal(capacityTierFromHardware({ logicalCores: 6, totalRamBytes: 8 * 1024 ** 3 }), 'mid')
  assert.equal(capacityTierFromHardware({ logicalCores: 12, totalRamBytes: 16 * 1024 ** 3 }), 'high')
  assert.equal(uploadTierFromKbps(2_000), 'low')
  assert.equal(uploadTierFromKbps(5_000), 'mid')
  assert.equal(uploadTierFromKbps(12_000), 'high')
  assert.equal(uploadTierFromKbps(null), null)
})

test('applyRecommendationToProfile keeps urls and never invents a key field', () => {
  const p = { ...defaultBroadcastProfile('main', 'Live'), serverUrl: 'rtmp://127.0.0.1:1935/live' }
  const next = applyRecommendationToProfile(p, recommendSetup(SIMULATED_CAPACITY.mid))
  assert.equal(next.serverUrl, p.serverUrl)
  assert.equal(next.width, 1280)
  assert.equal(JSON.stringify(next).includes('streamKey'), false)
  assert.equal(JSON.stringify(next).includes('credential'), false)
})

test('ingestEndpoint parses only the typed URL; no default platform host', () => {
  const ok = ingestEndpoint('rtmp://127.0.0.1:1935/live')
  assert.ok(!('error' in ok))
  if (!('error' in ok)) {
    assert.equal(ok.host, '127.0.0.1')
    assert.equal(ok.port, 1935)
    assert.equal(ok.tls, false)
  }
  const bad = ingestEndpoint('https://twitch.tv/x')
  assert.ok('error' in bad)
})

test('runLiveSetupTest simulate never goes live and labels source', async () => {
  const r = await runLiveSetupTest({ simulate: true, simulateTier: 'low' })
  assert.equal(r.ok, true)
  assert.equal(r.wentLive, false)
  assert.equal(r.reached, false)
  assert.equal(r.sample.source, 'simulated')
  assert.equal(r.recommendation.tier, 'low')
  assert.equal(r.recommendation.width, 854)
})

test('runLiveSetupTest measured path uses injected connect and never goes live', async () => {
  let called = 0
  const r = await runLiveSetupTest({
    serverUrl: 'rtmp://127.0.0.1:19999/live',
    hardware: { logicalCores: 8, totalRamBytes: 16 * 1024 ** 3, tests: [] },
    connectMs: async (host, port, tls) => {
      called++
      assert.equal(host, '127.0.0.1')
      assert.equal(port, 19999)
      assert.equal(tls, false)
      return { ok: true, rttMs: 12 }
    }
  })
  assert.equal(called, 1)
  assert.equal(r.ok, true)
  assert.equal(r.reached, true)
  assert.equal(r.rttMs, 12)
  assert.equal(r.wentLive, false)
  assert.equal(r.sample.source, 'measured')
})

function fakeSink(): LiveBroadcastSink & { starts: number } {
  let active = false
  const st = (): SinkStatus => ({
    state: active ? 'live' : 'idle', attempt: 0, backup: false, framesSent: 0, framesDropped: 0,
    framesSkipped: 0, bytesSent: 0, encoderPending: 0, targetKbps: null, lastError: null
  })
  return {
    starts: 0,
    get active() { return active },
    async start() { this.starts++; active = true; return null },
    async stop() { active = false },
    pushFrame() { return true },
    status: st
  } as LiveBroadcastSink & { starts: number }
}
function creds(): LiveCredentialStore {
  return { has: async () => false, get: async () => null, set: async () => null, remove: async () => undefined }
}

test('live:setup-test IPC: click required, never starts sink, dark when flag off', async () => {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livesetup-')), () => ({ protected: false })))
  const sink = fakeSink()
  const dark = createLiveHandlers({
    controller, enabled: () => false, load: async () => null, save: async () => undefined,
    broadcast: { sink, credentials: creds() }
  })
  await assert.rejects(Promise.resolve(dark['live:setup-test'](null, { simulate: true }, true)), /not available/)

  const h = createLiveHandlers({
    controller, enabled: () => true, load: async () => null, save: async () => undefined,
    broadcast: { sink, credentials: creds() },
    setupHardware: () => ({ logicalCores: 12, totalRamBytes: 16 * 1024 ** 3, tests: [] })
  })
  const noClick = (await h['live:setup-test'](null, { simulate: true, simulateTier: 'mid' }, false)) as { ok: boolean; wentLive?: boolean }
  assert.equal(noClick.ok, false)
  assert.equal(noClick.wentLive, false)
  assert.equal(sink.starts, 0)

  const ok = (await h['live:setup-test'](null, { simulate: true, simulateTier: 'high' }, true)) as {
    ok: boolean; wentLive: boolean; recommendation: { width: number }; sample: { source: string }
  }
  assert.equal(ok.ok, true)
  assert.equal(ok.wentLive, false)
  assert.equal(ok.sample.source, 'simulated')
  assert.equal(ok.recommendation.width, 1920)
  assert.equal(sink.starts, 0)
  assert.equal(sink.active, false)
})
