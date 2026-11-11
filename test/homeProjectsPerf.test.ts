/**
 * Home stays responsive with 200 projects (merge/filter is pure and cheap).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { homeLibraryCandidates, homeProjectFiles } from '../src/shared/homeProjects'

test('homeProjectFiles with 200 paths stays under 50 ms for 200 merge passes', () => {
  const recent = Array.from({ length: 200 }, (_, i) => `C:\\proj\\r${i}.montage.json`)
  const pinned = Array.from({ length: 50 }, (_, i) => `C:\\proj\\p${i}.montage.json`)
  const hidden = recent.filter((_, i) => i % 7 === 0)
  // Warm once so the timed loop is steady.
  homeProjectFiles(recent, pinned, hidden, 8)
  const t0 = performance.now()
  let n = 0
  for (let i = 0; i < 200; i++) {
    n += homeProjectFiles(recent, pinned, hidden, 8).length
    n += homeLibraryCandidates(recent, pinned, hidden).length
  }
  const ms = performance.now() - t0
  assert.ok(n > 0)
  // Recorded ~1–15 ms on a quiet Windows laptop; 50 ms leaves headroom for CI noise.
  assert.ok(ms < 50, `expected <50ms for 200 iterations, got ${ms.toFixed(2)}ms`)
})
