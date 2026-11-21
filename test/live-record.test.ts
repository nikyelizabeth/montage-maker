import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { startLiveProgram } from '../src/main/liveRecord'
import { blockPeak, defaultTapSettings, LiveAudioTap, tapLinearGain, tapSyncSamples } from '../src/shared/live/audioTap'
import { devLiveStudioFlag } from '../src/shared/testHooks'
import type { LiveSceneSet } from '../src/shared/live/scene'

const set: LiveSceneSet = {
  sources: [{ id: 'a', kind: 'camera', label: 'Cam' }],
  scenes: [{ id: 's1', name: 'Main', layout: { id: 'single' }, sources: ['a'] }]
}
const mk = async () => new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-live-')), () => ({ protected: false })))

test('Live program records through the shared CaptureController (null device)', async () => {
  const c = await mk()
  const r = await startLiveProgram(c, set, true, { enabled: () => true })
  assert.equal(r.error, null)
  assert.equal(r.session?.state, 'recording')
  assert.equal(c.indicator.visible, true)
  await c.push(new Uint8Array(16).fill(1))
  const j = await c.stop()
  assert.equal(j?.chunks, 1)
  assert.equal(c.indicator.visible, false)
})

test('Live program never starts when dark, not user-initiated, or with an invalid scene set', async () => {
  const dark = await startLiveProgram(await mk(), set, true, { enabled: () => false })
  assert.equal(dark.session, null)
  const silent = await startLiveProgram(await mk(), set, false, { enabled: () => true })
  assert.notEqual(silent.error, null)
  const bad = await startLiveProgram(await mk(), { sources: [], scenes: [{ id: 's', name: 'x', layout: { id: 'single' }, sources: ['zz'] }] }, true, { enabled: () => true })
  assert.notEqual(bad.error, null)
})

test('liveStudio flag needs test hooks plus its env; packaged ignores it', () => {
  assert.equal(devLiveStudioFlag({ MM_FLAG_LIVE_STUDIO: '1' }, false), false)
  assert.equal(devLiveStudioFlag({ MM_TEST_HOOKS: '1', MM_FLAG_LIVE_STUDIO: '1' }, true), false)
})

test('audio tap drops the oldest block when full and never blocks', () => {
  const t = new LiveAudioTap(2)
  const b = (n: number) => ({ samples: new Float32Array([n]), sampleRate: 48000 })
  assert.equal(t.push(b(1)), true)
  assert.equal(t.push(b(2)), true)
  assert.equal(t.push(b(3)), false)
  assert.equal(t.dropped, 1)
  assert.equal(t.pop()?.samples[0], 2)
  assert.equal(t.pop()?.samples[0], 3)
  assert.equal(t.pop(), null)
})

test('tap settings: mute, gain clamp, sync samples, peak', () => {
  assert.equal(tapLinearGain({ ...defaultTapSettings(), muted: true }), 0)
  assert.ok(Math.abs(tapLinearGain({ ...defaultTapSettings(), gainDb: 6 }) - 1.9953) < 1e-3)
  assert.equal(tapLinearGain({ ...defaultTapSettings(), gainDb: 99 }), tapLinearGain({ ...defaultTapSettings(), gainDb: 12 }))
  assert.equal(tapSyncSamples({ ...defaultTapSettings(), syncMs: 100 }, 48000), 4800)
  assert.equal(tapSyncSamples({ ...defaultTapSettings(), syncMs: 9999 }, 48000), 24000)
  assert.equal(blockPeak(new Float32Array([0.1, -0.7, 0.3])), Math.fround(0.7))
})
