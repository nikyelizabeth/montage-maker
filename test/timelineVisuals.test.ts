import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contrastRatio, readableInk, clipFillAlpha,kindTrackVar, overviewBlocks, overviewScrollFor, overviewTimeAt, overviewViewBox, sectionBands, MIN_TICK_PX, TICK_STEPS, tickLabel, tickStepFor, trackSlotVar } from '../src/shared/timelineVisuals'

test('sectionBands: named range markers only, sorted, clipped to the length, never overlapping', () => {
  const m = (t: number, name: string, end?: number) => ({ t, end, name, color: '#112233' })
  assert.deepEqual(sectionBands(undefined, 30), [])
  assert.deepEqual(sectionBands([m(5, 'Point')], 30), [])
  assert.deepEqual(sectionBands([m(0, '  ', 5)], 30), [])
  const s = sectionBands([m(10, 'Road', 20), m(0, 'Intro', 10), m(18, 'Coast', 40), m(50, 'Gone', 60)], 30)
  assert.deepEqual(s.map((b) => [b.name, b.from, b.to]), [['Intro', 0, 10], ['Road', 10, 20], ['Coast', 20, 30]])
  assert.deepEqual(sectionBands([{ t: NaN, end: 4, name: 'x', color: '#000' }], 30), [])
})

test('tickStepFor picks the smallest step with enough pixels between ticks', () => {
  assert.equal(tickStepFor(100), 1) // 1 s * 100 px >= 70
  assert.equal(tickStepFor(700), 0.1)
  assert.equal(tickStepFor(10), 10)
  assert.equal(tickStepFor(0.0001), TICK_STEPS[TICK_STEPS.length - 1])
  for (const pps of [0.5, 3, 20, 140, 900]) assert.ok(tickStepFor(pps) * pps >= MIN_TICK_PX || tickStepFor(pps) === 7200)
})

test('kindTrackVar maps clip kinds onto the shared track palette', () => {
  assert.equal(kindTrackVar('video'), '--track-5')
  assert.equal(kindTrackVar('image'), '--track-2')
  assert.equal(kindTrackVar('gif'), '--track-3')
  assert.equal(kindTrackVar('other'), '--video')
})

test('overview strip geometry: blocks, view box, click-to-time, scroll centring', () => {
  const r = overviewBlocks([{ start: 10, end: 30, row: 1 }, { start: -5, end: 500, row: 9 }], 100, 2)
  assert.deepEqual(r[0], { leftPct: 10, widthPct: 20, topPct: 50, heightPct: 50, row: 1 })
  assert.equal(r[1].leftPct, 0)
  assert.equal(r[1].widthPct, 100)
  assert.equal(r[1].topPct, 50) // row clamped to last
  assert.deepEqual(overviewBlocks([], 0, 2), [])
  assert.deepEqual(overviewViewBox(90, 20, 100), { leftPct: 80, widthPct: 20 })
  assert.deepEqual(overviewViewBox(0, 500, 100), { leftPct: 0, widthPct: 100 })
  assert.equal(overviewTimeAt(0.25, 80), 20)
  assert.equal(overviewTimeAt(2, 80), 80)
  assert.equal(overviewScrollFor(50, 20, 100), 40)
  assert.equal(overviewScrollFor(2, 20, 100), 0)
  assert.equal(overviewScrollFor(99, 20, 100), 80)
})

test('trackSlotVar cycles through the 8 palette slots', () => {
  assert.equal(trackSlotVar(0), '--track-1')
  assert.equal(trackSlotVar(7), '--track-8')
  assert.equal(trackSlotVar(8), '--track-1')
  assert.equal(trackSlotVar(-1), '--track-8')
  assert.equal(trackSlotVar(NaN), '--track-1')
})

test('clipFillAlpha dims muted and strengthens selected', () => {
  assert.equal(clipFillAlpha(false, false), 0.4)
  assert.equal(clipFillAlpha(true, false), 0.6)
  assert.equal(clipFillAlpha(true, true), 0.25)
})

test('clip label ink meets WCAG AA (4.5:1) on every --track-N fill in tokens.css', () => {
  const css = readFileSync('src/renderer/src/ui/tokens.css', 'utf8')
  const fills = [...css.matchAll(/--track-(\d+):\s*(#[0-9a-fA-F]{6})/g)]
  assert.equal(fills.length, 8)
  for (const [, n, hex] of fills) {
    const ink = readableInk(hex)
    assert.ok(contrastRatio(hex, ink) >= 4.5, `--track-${n} ${hex} with ${ink}: ${contrastRatio(hex, ink).toFixed(2)}`)
  }
  assert.equal(readableInk('#000000'), '#ffffff')
  assert.equal(readableInk('not-a-colour'), '#000000')
})

test('tickLabel shows tenths only below one second steps', () => {
  assert.equal(tickLabel(65.5, 0.5), '1:05.5')
  assert.equal(tickLabel(0, 0.1), '0:00.0')
  assert.equal(tickLabel(65, 1), tickLabel(65, 5))
})
