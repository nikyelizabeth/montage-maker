import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutTracks, trackStyle, RAIL, CENTER_MIN, SIDE_MIN, type TrackInput } from '../src/shared/advancedLayout'

const base = (over: Partial<TrackInput> = {}): TrackInput => ({
  width: 1600,
  height: 900,
  saved: { left: 360, right: 380, bottom: 300 },
  hidden: { left: false, right: false, bottom: false },
  away: { left: false, center: false, right: false, bottom: false },
  ...over
})
const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0)

test('everything docked: saved sizes, centre takes the slack', () => {
  const t = layoutTracks(base())
  assert.deepEqual(t.cols, [360, 6, 1600 - 360 - 380 - 12, 6, 380])
  assert.deepEqual(t.rows, [900 - 306, 6, 300])
  assert.ok(t.cols[2] >= CENTER_MIN)
})

test('sums always equal the container over many combinations', () => {
  const flags = [false, true]
  for (const w of [900, 1280, 1600, 2560])
    for (const h of [600, 900, 1440])
      for (const hl of flags) for (const hr of flags) for (const hb of flags)
        for (const al of flags) for (const ac of flags) for (const ar of flags) for (const ab of flags) {
          const t = layoutTracks(base({ width: w, height: h, hidden: { left: hl, right: hr, bottom: hb }, away: { left: al, center: ac, right: ar, bottom: ab } }))
          const key = JSON.stringify([w, h, hl, hr, hb, al, ac, ar, ab])
          assert.equal(sum(t.cols), w, 'cols ' + key)
          assert.equal(sum(t.rows), h, 'rows ' + key)
          assert.ok([...t.cols, ...t.rows].every((n) => n >= 0 && Number.isInteger(n)), 'sane ' + key)
          if (!ac && !(hl && hr) ) {
            // a docked region never drops below its minimum
            if (!hl && !al) assert.ok(t.cols[0] >= SIDE_MIN, 'left min ' + key)
            if (!hr && !ar) assert.ok(t.cols[4] >= SIDE_MIN, 'right min ' + key)
          }
        }
})

test('a detached bottom is a 24 px strip and the top row grows by the freed height', () => {
  const docked = layoutTracks(base())
  const away = layoutTracks(base({ away: { left: false, center: false, right: false, bottom: true } }))
  assert.equal(away.rows[2], RAIL)
  assert.equal(away.rows[1], 0)
  assert.equal(away.rows[0], docked.rows[0] + docked.rows[2] + docked.rows[1] - RAIL)
  assert.equal(away.mode.bottom, 'strip')
})

test('detached or hidden side: 24 px rail, splitter gone, centre grows', () => {
  const docked = layoutTracks(base())
  for (const t of [layoutTracks(base({ away: { left: true, center: false, right: false, bottom: false } })), layoutTracks(base({ hidden: { left: true, right: false, bottom: false } }))]) {
    assert.equal(t.cols[0], RAIL)
    assert.equal(t.cols[1], 0)
    assert.equal(t.cols[2], docked.cols[2] + 360 + 6 - RAIL)
    assert.equal(t.mode.left, 'rail')
  }
})

test('docking back restores the layout exactly (saved sizes are not changed by reflow)', () => {
  const input = base()
  const before = layoutTracks(input)
  layoutTracks({ ...input, away: { left: true, center: true, right: true, bottom: true } })
  assert.deepEqual(layoutTracks(input), before)
  assert.deepEqual(input.saved, { left: 360, right: 380, bottom: 300 })
})

test('centre away: sides share the slack up to 40 % each', () => {
  const t = layoutTracks(base({ away: { left: false, center: true, right: false, bottom: false } }))
  assert.ok(t.cols[0] <= 640 && t.cols[4] <= 640)
  assert.ok(t.cols[0] > 360 && t.cols[4] > 380)
  assert.equal(t.mode.center === 'docked', false)
  assert.equal(sum(t.cols), 1600)
})

test('centre and sides away with the bottom docked: thin strip row, bottom takes the slack', () => {
  const t = layoutTracks(base({ away: { left: true, center: true, right: true, bottom: false } }))
  assert.equal(t.rows[0], RAIL)
  assert.equal(t.rows[0] + t.rows[1] + t.rows[2], 900)
  assert.deepEqual([t.mode.left, t.mode.center, t.mode.right], ['strip', 'strip', 'strip'])
  assert.equal(t.cols[1] + t.cols[3], 0)
})

test('vertical rails only when the top row is tall enough', () => {
  const tall = layoutTracks(base({ hidden: { left: true, right: false, bottom: false } }))
  assert.equal(tall.mode.left, 'rail')
  const short = layoutTracks(base({ height: 210, saved: { left: 360, right: 380, bottom: 90 }, hidden: { left: true, right: false, bottom: false } }))
  assert.ok(short.rows[0] < 120)
  assert.equal(short.mode.left, 'strip')
})

test('small windows: sides give way before the centre goes below its minimum', () => {
  const t = layoutTracks(base({ width: 900 }))
  assert.ok(t.cols[2] >= CENTER_MIN)
  assert.equal(sum(t.cols), 900)
})

test('trackStyle: top row and docked centre are flexible', () => {
  const s = trackStyle(layoutTracks(base()), true)
  assert.match(s.gridTemplateRows, /^minmax\(0, 1fr\) 6px 300px$/)
  assert.match(s.gridTemplateColumns, /minmax\(0, 1fr\)/)
})
