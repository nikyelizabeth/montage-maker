import test from 'node:test'
import assert from 'node:assert/strict'
import { getCombinedAxis, patchCombinedAxis } from '../src/renderer/src/store/combinedAxis'

test('combined axis: patches merge, release resets', () => {
  patchCombinedAxis({ active: true, pps: 40 })
  patchCombinedAxis({ scrollX: 120, zoom: 60 })
  assert.deepEqual(getCombinedAxis(), { active: true, pps: 40, zoom: 60, scrollX: 120 })
  patchCombinedAxis({ active: false, pps: null, zoom: null, scrollX: 0 })
  assert.deepEqual(getCombinedAxis(), { active: false, pps: null, zoom: null, scrollX: 0 })
})
