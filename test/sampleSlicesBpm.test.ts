import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KEY_NOT_ANALYSED, bpmLabel, tempoFromAnalysis } from '../src/shared/music/sampleSlices'
import type { AnalysisData } from '../src/shared/music/analysis'

/** DAW-D13c cp3: BPM comes only from a real tempo value in range; a missing or bad value is shown as not analysed. */

const analysis = (tempoBpm: unknown): AnalysisData => ({ sampleRate: 48000, hopSize: 512, tempoBpm: tempoBpm as number })

test('BPM: null, out-of-range and non-numeric tempo give no value and read "not analysed"', () => {
  assert.equal(tempoFromAnalysis(undefined), null, 'no analysis')
  assert.equal(tempoFromAnalysis(analysis(null)), null, 'analyser made no estimate')
  assert.equal(tempoFromAnalysis(analysis(19)), null, 'below 20 bpm')
  assert.equal(tempoFromAnalysis(analysis(401)), null, 'above 400 bpm')
  assert.equal(tempoFromAnalysis(analysis(Number.NaN)), null, 'not a number')
  assert.equal(tempoFromAnalysis(analysis('120')), null, 'a string is not a tempo')
  assert.equal(bpmLabel(tempoFromAnalysis(analysis(401))), 'BPM: not analysed')
  assert.equal(bpmLabel(null), 'BPM: not analysed')
  assert.equal(bpmLabel(Number.NaN), 'BPM: not analysed', 'a bad value passed in directly is not shown either')
})

test('BPM: a valid tempo is shown with one decimal; the key is always "not analysed" for now', () => {
  assert.equal(tempoFromAnalysis(analysis(20)), 20, 'the lower limit is valid')
  assert.equal(tempoFromAnalysis(analysis(400)), 400, 'the upper limit is valid')
  assert.equal(bpmLabel(tempoFromAnalysis(analysis(120))), '120 BPM')
  assert.equal(bpmLabel(tempoFromAnalysis(analysis(98.04))), '98 BPM')
  assert.equal(bpmLabel(tempoFromAnalysis(analysis(98.06))), '98.1 BPM')
  assert.equal(KEY_NOT_ANALYSED, 'Key: not analysed')
})
