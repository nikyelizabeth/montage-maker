import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
// @ts-expect-error plain .mjs script
import { compareBudgets } from '../scripts/bench-budgets.mjs'

const budgets = JSON.parse(fs.readFileSync('docs/benchmarks/budgets.json', 'utf8'))

test('budgets.json: measured metrics have numeric value, unmeasured have a reason', () => {
  for (const [name, m] of Object.entries<any>(budgets.profiles.reference.metrics)) {
    if (m.status === 'measured') assert.equal(typeof m.value, 'number', name)
    else assert.ok(m.reason, name)
  }
  assert.equal(budgets.profiles.lowEnd.status, 'unmeasured')
})

test('compareBudgets: tolerance, zero and min directions', () => {
  const ok = compareBudgets(budgets, { 'export.x264.montageFinalMs': 8800, 'audioSoak.xruns': 0, 'export.x264.montageFrames': 4050 })
  const by = Object.fromEntries(ok.map((r: any) => [r.name, r.state]))
  assert.equal(by['export.x264.montageFinalMs'], 'ok')
  assert.equal(by['audioSoak.xruns'], 'ok')
  const bad = compareBudgets(budgets, { 'export.x264.montageFinalMs': 9000, 'audioSoak.xruns': 1, 'export.x264.montageFrames': 3000 })
  const by2 = Object.fromEntries(bad.map((r: any) => [r.name, r.state]))
  assert.equal(by2['export.x264.montageFinalMs'], 'FAIL')
  assert.equal(by2['audioSoak.xruns'], 'FAIL')
  assert.equal(by2['export.x264.montageFrames'], 'FAIL')
})

test('perf:budgets (20% tolerance): baseline passes, a doctored >20% regression fails', () => {
  const state = (ms: number): string =>
    compareBudgets(budgets, { 'export.x264.montageFinalMs': ms }, 'reference', 20).find((r: any) => r.name === 'export.x264.montageFinalMs').state
  assert.equal(state(8093), 'ok')
  assert.equal(state(9700), 'ok') // +19.9%
  assert.equal(state(9800), 'FAIL') // +21.1%
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  assert.match(pkg.scripts['perf:budgets'], /--tolerance 20/)
})

test('UX startup profile enforces both timings and the 20% boundary', () => {
  const values = { 'ux.homeProcessColdWarmCacheMs': 886, 'ux.projectOpenMs': 190 }
  const states = (v: object) => compareBudgets(budgets, v, 'uxSpeed', 20).map((r: any) => r.state)
  assert.deepEqual(states(values), ['ok', 'ok'])
  assert.deepEqual(states({ ...values, 'ux.homeProcessColdWarmCacheMs': 1063.2 }), ['ok', 'ok'])
  assert.deepEqual(states({ ...values, 'ux.homeProcessColdWarmCacheMs': 1072 }), ['FAIL', 'ok'])
  assert.deepEqual(states({ ...values, 'ux.projectOpenMs': 230 }), ['ok', 'FAIL'])
  assert.deepEqual(states({ 'ux.projectOpenMs': 190 }), ['missing', 'ok'])
})
