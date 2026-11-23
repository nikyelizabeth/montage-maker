import test from 'node:test'
import assert from 'node:assert/strict'
import { runSwitchTick, peakToDb } from '../src/shared/live/switchLoop'
import { cleanSwitchConfig, initialSwitchState, manualOverride } from '../src/shared/live/switchRules'

const cfg = cleanSwitchConfig({
  minDwellMs: 0,
  rules: [{ id: 'r1', kind: 'speaker', enabled: true, priority: 1, sceneId: 'cam2', sourceId: 'mic1', thresholdDb: -30, holdMs: 0 }]
})
const base = (over: Record<string, unknown> = {}) => ({
  nowMs: 10_000, cfg, state: initialSwitchState(0, true), sceneIds: ['cam1', 'cam2'],
  peaks: { mic1: 0.5 }, focusedApp: '', activity: false, locked: false, takeScene: () => true, ...over
}) as Parameters<typeof runSwitchTick>[0]

test('peakToDb maps silence and full scale', () => {
  assert.equal(peakToDb(0), -120)
  assert.equal(peakToDb(1), 0)
})

test('stubbed speaker input switches scene through takeScene and records program scene', () => {
  const taken: string[] = []
  const r = runSwitchTick(base({ takeScene: (id: string) => { taken.push(id); return true } }))
  assert.equal(r.decision.action, 'switch')
  assert.deepEqual(taken, ['cam2'])
  assert.equal(r.state.programSceneId, 'cam2')
})

test('locked refuses and never takes a scene', () => {
  let called = false
  const r = runSwitchTick(base({ locked: true, takeScene: () => { called = true; return true } }))
  assert.equal(r.decision.action, 'refuse')
  assert.equal(called, false)
})

test('manual override disarms: no switch until re-armed', () => {
  const r = runSwitchTick(base({ state: manualOverride(initialSwitchState(0, true), 'cam1', 5_000) }))
  assert.equal(r.decision.action, 'none')
})

test('refused take is reported and program scene is not updated', () => {
  const r = runSwitchTick(base({ takeScene: () => false }))
  assert.equal(r.decision.action, 'refuse')
  assert.equal(r.state.programSceneId, null)
})
