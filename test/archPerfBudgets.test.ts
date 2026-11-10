import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// @ts-expect-error plain .mjs script without types
import { checkArchPerf } from '../scripts/arch-perf-budgets.mjs'

// ARCH-B1: the D6 perf budgets of the studio framework, checked against the committed baseline.
const base = JSON.parse(readFileSync('planning/app/shots/arch-perf-baseline.json', 'utf8'))
const clone = (): any => JSON.parse(JSON.stringify(base))

test('the baseline passes against itself and every gated metric is present', () => {
  const r = checkArchPerf(base, base)
  assert.equal(r.ok, true, JSON.stringify(r.rows.filter((x: any) => !x.ok)))
  assert.ok(r.rows.filter((x: any) => x.gated).every((x: any) => typeof x.base === 'number'))
})

test('each budget fails just past its limit and passes inside it', () => {
  const cases: [(c: any) => void, string, boolean][] = [
    [(c) => (c.results.studioSwitch.combined.p50 = base.results.studioSwitch.combined.p50 * 1.11), 'switch p50 combined (ms)', false],
    [(c) => (c.results.studioSwitch.combined.p50 = base.results.studioSwitch.combined.p50 * 1.09), 'switch p50 combined (ms)', true],
    [(c) => (c.results.scroll.video.fps = base.results.scroll.video.fps * 0.94), 'scroll fps video', false],
    [(c) => (c.results.scroll.video.fps = base.results.scroll.video.fps * 0.96), 'scroll fps video', true],
    [(c) => (c.results.heap.music.usedMB = base.results.heap.music.usedMB * 1.11), 'heap used music (MB)', false],
    [(c) => (c.results.startup.firstContentfulPaintMs = base.results.startup.firstContentfulPaintMs * 1.11), 'first contentful paint (ms)', false]
  ]
  for (const [mut, metric, ok] of cases) {
    const c = clone()
    mut(c)
    const r = checkArchPerf(base, c)
    assert.equal(r.rows.find((x: any) => x.metric === metric).ok, ok, metric)
    assert.equal(r.ok, ok, metric)
  }
})

test('music scroll fps is informational; a missing value or a run error fails', () => {
  const c = clone()
  c.results.scroll.music.fps = 60
  assert.equal(checkArchPerf(base, c).ok, true)
  delete c.results.heap.video
  assert.equal(checkArchPerf(base, c).ok, false)
  assert.equal(checkArchPerf(base, { ...clone(), error: 'boom' }).ok, false)
})
