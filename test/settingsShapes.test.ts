import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { normalizeAi, normalizeIndexing } from '../src/shared/ai'
import { qualityFromCrf } from '../src/shared/perf'
import { parseWorkspaceMode } from '../src/shared/workspaceMode'
import { parseStartup } from '../src/shared/windowState'
import { normalizeLayout, normalizeStudios } from '../src/shared/layoutPrefs'
import { DEFAULT_ADVANCED_LAYOUT } from '../src/shared/types'

// B0 safety net: settings files shaped like those written by 1.6.6 / 1.6.7 / 1.6.8 (representative fixtures in
// test/fixtures/settings-shapes/) are read by the shared normalizers that src/main/settings.ts `loadSettings` calls,
// unchanged. `loadSettings` itself cannot be imported by the unit-test runner yet (src/main/limits.ts and images.ts use
// TypeScript parameter properties, which strip-only mode rejects); that end-to-end load check is a recorded follow-up.
const FIX = path.join(process.cwd(), 'test', 'fixtures', 'settings-shapes')
const read = (name: string): Record<string, any> => JSON.parse(readFileSync(path.join(FIX, name), 'utf8'))

test('1.6.6 shape: boolean indexing stays off, crf-only convert maps to a quality level, old fields parse', () => {
  const s = read('settings-1.6.6.json')
  assert.equal(normalizeIndexing(s.indexing), 'off')
  assert.equal(s.performance, undefined, 'no performance block in 1.6.6')
  assert.ok(qualityFromCrf(s.convert.crf))
  assert.equal(s.ui.library.group, true, 'old "by month" checkbox is present in the file')
  assert.ok(normalizeLayout(s.ui.quick), 'missing layout falls back to a default')
  assert.equal(normalizeStudios(s.ui.studios), undefined)
  assert.equal(parseWorkspaceMode(s.ui.workspaceMode), parseWorkspaceMode(undefined))
})

test('1.6.7 shape: indexing level, window startup and layout defaults read unchanged', () => {
  const s = read('settings-1.6.7.json')
  assert.equal(normalizeIndexing(s.indexing), 'basic')
  assert.ok(parseStartup(s.ui.window.startup))
  assert.deepEqual(normalizeLayout(s.ui.advanced, DEFAULT_ADVANCED_LAYOUT), normalizeLayout(undefined, DEFAULT_ADVANCED_LAYOUT))
  assert.equal(s.performance.mode, 'custom')
})

test('1.6.8 shape: smart indexing, empty ai block, workspace mode and unknown fields read unchanged', () => {
  const s = read('settings-1.6.8.json')
  assert.equal(normalizeIndexing(s.indexing), 'smart')
  assert.doesNotThrow(() => normalizeAi(s.ai))
  assert.equal(parseWorkspaceMode(s.ui.workspaceMode), parseWorkspaceMode('pro'))
  assert.deepEqual(s.someFutureField, { kept: true })
})
