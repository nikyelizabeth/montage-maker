// DAW-MC2: worker-count setting (auto | 0..15), the DAW-MC1 auto rule, and the dark default.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AUTO_MULTICORE_ENABLED, autoEngineWorkers, engineWorkerChoices, engineWorkersFromChoice, normalizeEngineWorkers, resolveEngineWorkers } from '../src/shared/engineWorkers'
import { SETTINGS_CONTROLS } from '../src/shared/settingsSections'

test('DAW-MC2b Processing threads choices: Auto, 1 (single), then 2..(logical - 1) threads; value = worker count', () => {
  const c = engineWorkerChoices(8)
  assert.deepEqual(c.map((x) => x.label), ['Auto (recommended)', '1 (single)', '2', '3', '4', '5', '6', '7'])
  assert.deepEqual(c.map((x) => x.value), ['auto', '0', '1', '2', '3', '4', '5', '6'])
  assert.deepEqual(engineWorkerChoices(2).map((x) => x.value), ['auto', '0'])
  assert.deepEqual(engineWorkerChoices(0).map((x) => x.value), ['auto', '0'])
  assert.equal(engineWorkerChoices(64).length, 1 + 16, 'capped by the protocol (15 workers = 16 threads)')
  // a saved count above this machine's range stays listed (never silently replaced)
  assert.deepEqual(engineWorkerChoices(4, 9).map((x) => x.value), ['auto', '0', '1', '2', '9'])
  assert.equal(engineWorkersFromChoice('auto'), 'auto')
  assert.equal(engineWorkersFromChoice('3'), 3)
  for (const bad of ['', '-1', '16', '2.5', 'x']) assert.equal(engineWorkersFromChoice(bad), null)
})

test('DAW-MC2b control: Settings > Audio wires the select to audio:engineWorkers get/set and Ctrl K finds it', () => {
  const src = readFileSync(join(process.cwd(), 'src/renderer/src/components/music/AudioDeviceSetup.tsx'), 'utf8')
  assert.ok(src.includes('label="Processing threads"'))
  assert.ok(src.includes('testId="audio-engine-workers"'))
  assert.ok(src.includes('data-setting="processing-threads"'))
  assert.ok(src.includes('loadEngineWorkers()') && src.includes('saveEngineWorkers('), 'the view goes through the model layer')
  const model = readFileSync(join(process.cwd(), 'src/renderer/src/store/audioDriverSettings.ts'), 'utf8')
  assert.ok(model.includes('window.api.audio.engineWorkersGet()') && model.includes('window.api.audio.engineWorkersSet('))
  const preload = readFileSync(join(process.cwd(), 'src/preload/index.ts'), 'utf8')
  assert.ok(preload.includes("'audio:engineWorkers:get'") && preload.includes("'audio:engineWorkers:set'"))
  const entry = SETTINGS_CONTROLS.find((x) => x.id === 'processing-threads')
  assert.equal(entry?.sectionId, 'audio-midi')
})

test('setting: auto or a whole count 0..15; anything else is refused', () => {
  assert.equal(normalizeEngineWorkers('auto'), 'auto')
  for (const n of [0, 1, 7, 15]) assert.equal(normalizeEngineWorkers(n), n)
  for (const bad of [-1, 16, 2.5, '3', null, undefined, NaN, {}]) assert.equal(normalizeEngineWorkers(bad), null)
})

test('auto rule (DAW-MC1): none below 4 logical cores; 4 at <= 64 frames, 8 above, never more than physical - 1', () => {
  assert.equal(autoEngineWorkers(2, 2, 256), 0)
  assert.equal(autoEngineWorkers(3, 3, 256), 0)
  assert.equal(autoEngineWorkers(4, 2, 256), 1)
  assert.equal(autoEngineWorkers(20, 10, 64), 4)
  assert.equal(autoEngineWorkers(20, 10, 128), 8)
  assert.equal(autoEngineWorkers(8, 4, 512), 3)
  assert.equal(autoEngineWorkers(64, 32, 1024), 8)
})

test('auto is on after the QUIET benchmark (DAW-MC2b); the dark switch still gives one thread; explicit counts capped by cores', () => {
  assert.equal(AUTO_MULTICORE_ENABLED, true)
  const cpu = { logical: 20, physical: 10 }
  assert.equal(resolveEngineWorkers('auto', cpu, 128), 8)
  assert.equal(resolveEngineWorkers('auto', cpu, 64), 4)
  assert.equal(resolveEngineWorkers('auto', { logical: 2, physical: 1 }, 128), 0, 'small machines stay single-threaded')
  assert.equal(resolveEngineWorkers('auto', cpu, 128, false), 0)
  assert.equal(resolveEngineWorkers(0, cpu, 128), 0)
  assert.equal(resolveEngineWorkers(3, cpu, 128), 3)
  assert.equal(resolveEngineWorkers(15, { logical: 4, physical: 2 }, 128), 3)
  assert.equal(resolveEngineWorkers(5, { logical: 1, physical: 1 }, 128), 0)
})
