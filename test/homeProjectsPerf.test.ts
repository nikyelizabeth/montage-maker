/**
 * Home stays responsive with 200 projects (merge/filter is pure and cheap).
 * Wall-clock budget uses warmup + median of 5 runs so parallel suite noise
 * does not flake a single spiked measurement (1.6.16 release: 74 ms once).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { homeLibraryCandidates, homeProjectFiles } from '../src/shared/homeProjects'

const BUDGET_MS = 50
const RUNS = 5

const median = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1]!

const onePassMs = (recent: string[], pinned: string[], hidden: string[]): { ms: number; n: number } => {
  const t0 = performance.now()
  let n = 0
  for (let i = 0; i < 200; i++) {
    n += homeProjectFiles(recent, pinned, hidden, 8).length
    n += homeLibraryCandidates(recent, pinned, hidden).length
  }
  return { ms: performance.now() - t0, n }
}

test('homeProjectFiles with 200 paths stays under 50 ms for 200 merge passes', () => {
  const recent = Array.from({ length: 200 }, (_, i) => `C:\\proj\\r${i}.montage.json`)
  const pinned = Array.from({ length: 50 }, (_, i) => `C:\\proj\\p${i}.montage.json`)
  const hidden = recent.filter((_, i) => i % 7 === 0)
  // Warm once so the timed runs are steady (same pattern as mmencThroughput).
  homeProjectFiles(recent, pinned, hidden, 8)
  const times: number[] = []
  let n = 0
  for (let r = 0; r < RUNS; r++) {
    const pass = onePassMs(recent, pinned, hidden)
    times.push(pass.ms)
    n += pass.n
  }
  const ms = median(times)
  assert.ok(n > 0)
  // Recorded ~1–15 ms quiet; 50 ms on the median leaves headroom without raising the budget.
  assert.ok(
    ms < BUDGET_MS,
    `expected median <${BUDGET_MS}ms over ${RUNS} runs, got median=${ms.toFixed(2)}ms raw=[${times.map((t) => t.toFixed(2)).join(',')}]`
  )
})
