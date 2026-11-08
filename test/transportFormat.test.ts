import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TempoMap } from '../src/shared/music/timebase'
import { lengthText, rangeText, tempoCaption } from '../src/shared/music/transportFormat'

const SR = 48000
const map = (key?: string): TempoMap => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }], key }, SR)
// 120 bpm 4/4: one bar = 2 s. Bar 43 beat 3 tick 346 = (42*4+2)*480+346 ticks = 81946 ticks.
const at = (ticks: number): number => Math.round(ticks / 480 * 0.5 * SR)

test('LCD range text is bar|beat|tick at a fixture position (bar 43)', () => {
  assert.equal(rangeText(at(81946), SR, map()), '043|3|346')
  assert.equal(rangeText(0, SR, map()), '001|1|000')
})

test('without a tempo map the range falls back to the plain time', () => {
  assert.equal(rangeText(SR * 65, SR, null), '1:05.00')
})

test('loop length is bars|beats|ticks', () => {
  assert.equal(lengthText(at(0), at(3 * 1920 + 2 * 480 + 310), SR, map()), '003|2|310')
})

test('tempo caption shows the signature and the key only when the project has one', () => {
  assert.equal(tempoCaption(map(), 0), 'BPM · 4/4')
  assert.equal(tempoCaption(map('C minor'), 0), 'BPM · 4/4 · C minor')
  assert.equal(tempoCaption(null, 0), 'BPM')
})
