/**
 * UX-export-estimate-why-this-strategy (3514nab): the estimate shows how each output is made
 * (label) with the planner's own reason sentence behind the "i" popover; older replies show nothing.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { EstimateStrategy, STRATEGY_LABELS, estimateParts, strategyItems } from '../src/renderer/src/components/ExportEstimate'
import { exportStrategy, type ExportEstimate } from '../src/shared/estimate'
import { shortEncoderLabel } from '../src/shared/perf'

const reasons = {
  remux: exportStrategy({ picture: 'cached' } as Parameters<typeof exportStrategy>[0]).reason,
  full: 'The picture is new or changed, so the video is rendered.',
  copy: 'Every scene is already rendered: they are joined and copied, nothing is re-encoded.'
}

function est(batches: Array<{ label: string; strategy?: string; reason?: string }>): ExportEstimate {
  return { batches } as unknown as ExportEstimate
}

test('each strategy maps to its short label and keeps the planner reason', () => {
  for (const s of ['copy', 'remux', 'full'] as const) {
    const items = strategyItems(est([{ label: 'a.mp4', strategy: s, reason: reasons[s] }]))
    assert.deepEqual(items, [{ file: 'a.mp4', label: STRATEGY_LABELS[s], reason: reasons[s] }])
  }
  assert.equal(STRATEGY_LABELS.remux, 'Reused picture')
  assert.equal(STRATEGY_LABELS.copy, 'Joined from rendered scenes')
  assert.equal(STRATEGY_LABELS.full, 'Rendered')
  assert.match(reasons.remux, /reused/)
})

test('single output: label plus an "i" button about how this export is made, no file name', () => {
  const out = html(<EstimateStrategy est={est([{ label: 'a.mp4', strategy: 'remux', reason: reasons.remux }])} />)
  assert.match(out, /Reused picture/)
  assert.match(out, /aria-label="About how this export is made"/)
  assert.doesNotMatch(out, /a\.mp4/)
  // The sentence lives in the popover, not on screen.
  assert.doesNotMatch(out, /only the sound is added/)
})

test('several outputs list each with its own popover', () => {
  const out = html(
    <EstimateStrategy
      est={est([
        { label: 'a.mp4', strategy: 'remux', reason: reasons.remux },
        { label: 'b.webm', strategy: 'full', reason: reasons.full }
      ])}
    />
  )
  assert.match(out, /a\.mp4: <\/span>Reused picture/)
  assert.match(out, /b\.webm: <\/span>Rendered/)
  assert.match(out, /About how a\.mp4 is made/)
  assert.match(out, /About how b\.webm is made/)
})

test('identical strategy on every row collapses to one shared line (3514nbb1b)', () => {
  const same = est([
    { label: 'a.mp4', strategy: 'shared', reason: 'Made in one pass.' },
    { label: 'b.mp4', strategy: 'shared', reason: 'Made in one pass.' },
    { label: 'c.mp4', strategy: 'shared', reason: 'Made in one pass.' }
  ])
  assert.deepEqual(strategyItems(same), [{ file: 'All 3 files', label: STRATEGY_LABELS.shared, reason: 'Made in one pass.' }])
  const out = html(<EstimateStrategy est={same} />)
  assert.match(out, /All 3 files/)
  assert.match(out, /Made together/)
  assert.doesNotMatch(out, /a\.mp4/)
})

test('shortEncoderLabel strips device tail; estimateParts uses it (3514nbb1b)', () => {
  assert.equal(shortEncoderLabel('NVIDIA NVENC on NVIDIA GeForce RTX 4080'), 'NVIDIA NVENC')
  assert.equal(shortEncoderLabel('CPU (x264)'), 'CPU (x264)')
  const full = {
    batches: [],
    volumes: [],
    durations: [1],
    size: { low: 1, mid: 2e6, high: 3 },
    time: { low: 1, mid: 2, high: 3 },
    encoderLabel: 'NVIDIA NVENC on NVIDIA GeForce RTX 4080'
  } as unknown as ExportEstimate
  assert.equal(estimateParts(full).encoder, 'NVIDIA NVENC')
})

test('older reply without strategy shows nothing', () => {
  const old = est([{ label: 'a.mp4' }])
  assert.deepEqual(strategyItems(old), [])
  assert.equal(html(<EstimateStrategy est={old} />), '')
})
