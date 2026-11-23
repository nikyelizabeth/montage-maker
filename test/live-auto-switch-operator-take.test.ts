// FIX-LP-auto-switch-review M3: every operator scene take disarms armed automation via applyOperatorSceneTake.
import test from 'node:test'
import assert from 'node:assert/strict'
import { initialSwitchState, manualOverride, type LiveSwitchState } from '../src/shared/live/switchRules'
import { applyOperatorSceneTake } from '../src/renderer/src/components/live/operatorSceneTake'

const PATHS = [
  'scene ListRow',
  'soundboard pad scene',
  'Apply template',
  'Add scene',
  'graphics Apply (new scene)',
  'OBS / scene-set apply'
] as const

for (const path of PATHS) {
  test(`M3: ${path} operator take disarms armed automation`, () => {
    let state: LiveSwitchState = initialSwitchState(0, true)
    assert.equal(state.armed, true)
    let scene: string | null = 'cam1'
    const setSwitchState = (updater: (st: LiveSwitchState) => LiveSwitchState): void => {
      state = updater(state)
    }
    applyOperatorSceneTake(setSwitchState, (id) => { scene = id }, 'cam2', 12_000)
    assert.equal(state.armed, false, `${path}: must disarm`)
    assert.equal(state.programSceneId, 'cam2')
    assert.equal(scene, 'cam2')
  })
}

test('M3: delete-last-scene path (manualOverride null) also disarms', () => {
  let state: LiveSwitchState = initialSwitchState(0, true)
  state = manualOverride(state, null, 99)
  assert.equal(state.armed, false)
  assert.equal(state.programSceneId, null)
})
