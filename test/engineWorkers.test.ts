// DAW-MC2: worker-count setting (auto | 0..15), the DAW-MC1 auto rule, and the dark default.
import assert from 'node:assert/strict'
import test from 'node:test'
import { AUTO_MULTICORE_ENABLED, autoEngineWorkers, normalizeEngineWorkers, resolveEngineWorkers } from '../src/shared/engineWorkers'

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

test('auto ships dark: single thread until the QUIET benchmark enables it; explicit counts apply now, capped by cores', () => {
  assert.equal(AUTO_MULTICORE_ENABLED, false)
  const cpu = { logical: 20, physical: 10 }
  assert.equal(resolveEngineWorkers('auto', cpu, 128), 0)
  assert.equal(resolveEngineWorkers('auto', cpu, 128, true), 8)
  assert.equal(resolveEngineWorkers(0, cpu, 128), 0)
  assert.equal(resolveEngineWorkers(3, cpu, 128), 3)
  assert.equal(resolveEngineWorkers(15, { logical: 4, physical: 2 }, 128), 3)
  assert.equal(resolveEngineWorkers(5, { logical: 1, physical: 1 }, 128), 0)
})
