import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mayRenderDirect } from '../src/main/renderComplexityHelpers'

/** The single full-frame direct encode is only for a plain one-scene, whole-range, one-version run (ARCH-complexity-main-render-ts). */
const plain = { sceneCount: 1, split: false, versions: 0, cut: false, j2k: false, skipMain: false, layerMedia: false, timing: false, referenceOut: false, laneMod: 0 }

test('a plain single-scene run may render directly', () => {
  assert.equal(mayRenderDirect(plain), true)
})

test('every condition that needs the segment pipeline blocks the direct path', () => {
  assert.equal(mayRenderDirect({ ...plain, sceneCount: 2 }), false)
  for (const key of ['split', 'cut', 'j2k', 'skipMain', 'layerMedia', 'timing', 'referenceOut'] as const) {
    assert.equal(mayRenderDirect({ ...plain, [key]: true }), false, key)
  }
  assert.equal(mayRenderDirect({ ...plain, versions: 1 }), false)
  assert.equal(mayRenderDirect({ ...plain, laneMod: 3 }), false)
})
