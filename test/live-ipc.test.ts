import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { LIVE_CHANNELS, createLiveHandlers } from '../src/main/liveIpc'
import type { LiveSceneSet } from '../src/shared/live/scene'

const set: LiveSceneSet = {
  sources: [{ id: 'a', kind: 'camera', label: 'Cam' }],
  scenes: [{ id: 's1', name: 'Main', layout: { id: 'single' }, sources: ['a'] }]
}

async function mk(enabled: boolean) {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-liveipc-')), () => ({ protected: false })))
  let stored: unknown = null
  const h = createLiveHandlers({ controller, enabled: () => enabled, load: async () => stored, save: async (s) => { stored = s } })
  return { h, controller, stored: () => stored, plant: (v: unknown) => { stored = v } }
}

test('dark: every Live channel refuses', async () => {
  const { h } = await mk(false)
  for (const ch of LIVE_CHANNELS) await assert.rejects(Promise.resolve(h[ch](null, set, 's1', true)), /not available/)
})

test('program start refuses without a user click and records nothing', async () => {
  const { h, controller } = await mk(true)
  const r = (await h['live:program-start'](null, set, 's1', false)) as { error: string | null }
  assert.notEqual(r.error, null)
  assert.equal(controller.state.state, 'idle')
  const r2 = (await h['live:program-start'](null, set, 's1', undefined)) as { error: string | null }
  assert.notEqual(r2.error, null)
  assert.equal(controller.indicator.visible, false)
})

test('program start then stop goes through the shared controller', async () => {
  const { h, controller } = await mk(true)
  const r = (await h['live:program-start'](null, set, 's1', true)) as { error: string | null }
  assert.equal(r.error, null)
  assert.equal(controller.state.state, 'recording')
  assert.equal(controller.indicator.visible, true)
  await h['live:program-stop'](null)
  assert.equal(controller.indicator.visible, false)
})

test('program start rejects an invalid scene set', async () => {
  const { h, controller } = await mk(true)
  const r = (await h['live:program-start'](null, { sources: [], scenes: [{ id: 's', name: 'x', layout: { id: 'single' }, sources: ['zz'] }] }, 's', true)) as { error: string | null }
  assert.notEqual(r.error, null)
  assert.equal(controller.state.state, 'idle')
  const r2 = (await h['live:program-start'](null, 'nope', 's', true)) as { error: string | null }
  assert.notEqual(r2.error, null)
})

test('scenes save needs a user click, validates, round-trips; damaged file loads empty', async () => {
  const t = await mk(true)
  await assert.rejects(Promise.resolve(t.h['live:scenes-save'](null, set, false)), /Invalid request/)
  assert.equal(t.stored(), null)
  const bad = (await t.h['live:scenes-save'](null, { sources: [], scenes: [{ id: 's', name: 'x', layout: { id: 'single' }, sources: ['zz'] }] }, true)) as { ok: boolean }
  assert.equal(bad.ok, false)
  assert.equal(t.stored(), null)
  assert.deepEqual(await t.h['live:scenes-save'](null, set, true), { ok: true })
  assert.deepEqual(await t.h['live:scenes-load'](null), set)
  t.plant({ garbage: true })
  assert.deepEqual(await t.h['live:scenes-load'](null), { sources: [], scenes: [] })
})
