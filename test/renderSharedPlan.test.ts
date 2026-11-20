import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupDeliverables, sharedMemMB, sharedStrategy, shareFits, variantFilter, variantSize } from '../src/shared/estimate'

/** PERF-export-shared-compose-deliverables (3514nb) cp1 + cp3: grouping, memory guard, variant filters, planner reason. */

test('outputs of the same picture are grouped; different layouts never are', () => {
  const a = 'scene:aaa|overlays:none|cut:0-600'
  const b = 'scene:bbb|overlays:none|cut:0-600' // other layout = other scene keys
  const groups = groupDeliverables([
    { source: a, protected: false, hardware: false },
    { source: b, protected: false, hardware: false },
    { source: a, protected: false, hardware: false },
    { source: a, protected: false, hardware: false }
  ])
  assert.deepEqual(groups, [[0, 2, 3], [1]])
})

test('protected and unprotected outputs of one picture are never grouped together', () => {
  const a = 'scene:aaa'
  const groups = groupDeliverables([
    { source: a, protected: true, hardware: false },
    { source: a, protected: false, hardware: false },
    { source: a, protected: true, hardware: false }
  ])
  assert.deepEqual(groups, [[0, 2], [1]])
})

test('hardware outputs run alone, CPU outputs of the same picture share', () => {
  const a = 'scene:aaa'
  const groups = groupDeliverables([
    { source: a, protected: false, hardware: true },
    { source: a, protected: false, hardware: false },
    { source: a, protected: false, hardware: true },
    { source: a, protected: false, hardware: false }
  ])
  assert.deepEqual(groups, [[0], [1, 3], [2]])
})

test('memory guard: prototype numbers, 60 % of free memory', () => {
  const p1080 = 1920 * 1080
  assert.equal(sharedMemMB(1, p1080), 1110)
  assert.equal(sharedMemMB(4, p1080), 2205)
  assert.equal(sharedMemMB(4, 640 * 360), Math.round(2205 * 0.25)) // floor at a quarter
  assert.equal(shareFits(4, p1080, 4000), true) // 2205 <= 2400
  assert.equal(shareFits(4, p1080, 3600), false) // 2205 > 2160
  assert.equal(shareFits(1, p1080, 64000), false) // nothing to share
})

test('planner: shared vs low-memory fallback, plain reasons', () => {
  const p1080 = 1920 * 1080
  assert.deepEqual(sharedStrategy(4, p1080, 16000), { strategy: 'shared', reason: '4 versions are made from one pass over the panels.' })
  const low = sharedStrategy(4, p1080, 2000)
  assert.equal(low.strategy, 'full')
  assert.match(low.reason, /one after another: there is not enough free memory/)
  assert.equal(sharedStrategy(1, p1080, 16000).strategy, 'full')
})

test('variant sizes and per-output filters', () => {
  assert.deepEqual(variantSize({ kind: 'scale', height: 720 }, 1920, 1080), { width: 1280, height: 720 })
  assert.equal(variantFilter({ kind: 'scale', height: 720 }, 1920, 1080), 'scale=1280:720:flags=bicubic,setsar=1')
  assert.equal(variantFilter({ kind: 'scale', height: 1080 }, 1920, 1080), '')
  assert.equal(variantFilter({ kind: 'scale', height: 2160 }, 1920, 1080), '') // never upscaled
  assert.deepEqual(variantSize({ kind: 'vertical' }, 1920, 1080), { width: 608, height: 1080 })
  assert.equal(variantFilter({ kind: 'vertical' }, 1920, 1080), 'crop=608:1080:656:0,setsar=1')
  assert.equal(variantFilter({ kind: 'vertical' }, 1080, 1920), '') // already narrower than 9:16
  assert.deepEqual(variantSize({ kind: 'square' }, 1920, 1080), { width: 1080, height: 1080 })
  assert.equal(variantFilter({ kind: 'square' }, 1920, 1080), 'crop=1080:1080:420:0,setsar=1')
  assert.equal(variantFilter({ kind: 'square' }, 1080, 1080), '') // already square
  assert.equal(variantFilter({ kind: 'main' }, 1920, 1080), '')
})
