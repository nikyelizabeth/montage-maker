import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRETCH_ENGINE_PROBLEM, stretchEngineProblem } from '../src/renderer/src/store/clipStretch'

test('POLISH-DAW-E9 N1: engine errors map to one plain next-step sentence', () => {
  for (const err of [
    'engine not ready',
    'engine stopped',
    'timeout',
    'The audio engine stopped during the render. Nothing was saved. Try again.',
  ]) {
    assert.equal(stretchEngineProblem(err), STRETCH_ENGINE_PROBLEM, err)
  }
  assert.equal(stretchEngineProblem('The clip could not be stretched.'), null)
  assert.match(STRETCH_ENGINE_PROBLEM, /status bar/i)
  assert.match(STRETCH_ENGINE_PROBLEM, /Apply stretch again/)
})
