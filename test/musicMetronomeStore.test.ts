import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyMusicSection } from '../src/shared/music/model'
import { validateMetronomeGraph } from '../src/shared/audioPlayback'
import { countInPlan, metronomeExtra, resetMetronomeForTest, setMetronome, getMetronome } from '../src/renderer/src/store/musicMetronome'

const section = emptyMusicSection()

test('metronome is off by default and sends nothing', () => {
  resetMetronomeForTest()
  assert.equal(getMetronome().enabled, false)
  assert.equal(metronomeExtra(section), undefined)
})

test('enabled metronome plans clicks at integer samples, first click is the accent', () => {
  resetMetronomeForTest()
  setMetronome({ enabled: true, subdivision: 2 })
  const x = metronomeExtra(section)!
  assert.ok(x.clicks.length > 1000)
  assert.deepEqual(x.clicks[0], [0, 0])
  assert.equal(x.clicks[1][1], 2) // subdivision click
  assert.ok(x.clicks.every((c) => Number.isInteger(c[0])))
  assert.notEqual(validateMetronomeGraph(x), 'bad')
  resetMetronomeForTest()
})

test('count-in plan ends at the start sample and the clicks are negative or before it', () => {
  const plan = countInPlan(section, 96000, 4)!
  assert.equal(plan.clicks.length, 4)
  assert.ok(plan.playFrom < 96000)
  assert.equal(plan.playFrom, plan.clicks[0])
  assert.equal(countInPlan(section, 96000, 0), null)
  const x = metronomeExtra(section, getMetronome(), plan.clicks)!
  assert.deepEqual(x.clicks[0], [plan.clicks[0], 0])
  assert.equal(x.clicks[1][1], 1)
})

test('bad metronome extras are refused', () => {
  assert.equal(validateMetronomeGraph({ clicks: [[5, 0], [1, 0]] }), 'bad')
  assert.equal(validateMetronomeGraph({ clicks: [[0, 9]] }), 'bad')
  assert.equal(validateMetronomeGraph('x'), 'bad')
})
