import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { normalizeAi, normalizeIndexing } from '../src/shared/ai'
import { qualityFromCrf } from '../src/shared/perf'
import { parseWorkspaceMode } from '../src/shared/workspaceMode'
import { parseStartup } from '../src/shared/windowState'
import { normalizeLayout, normalizeStudios } from '../src/shared/layoutPrefs'
import { DEFAULT_ADVANCED_LAYOUT } from '../src/shared/types'

// B0 safety net: settings files shaped like those written by 1.6.6 / 1.6.7 / 1.6.8 (representative fixtures in
// test/fixtures/settings-shapes/) are read by the shared normalizers that src/main/settings.ts `loadSettings` calls,
// unchanged; the last three tests below run `loadSettings` itself against a temp userData (MM_STUB_USERDATA).
const root = mkdtempSync(path.join(tmpdir(), 'mm-settings-shapes-'))
process.env.MM_STUB_USERDATA = path.join(root, 'userdata')
const { loadSettings } = await import('../src/main/settings')
const loadFixture = async (name: string): Promise<any> => {
  const dir = path.join(root, 'userdata')
  mkdirSync(dir, { recursive: true })
  copyFileSync(path.join(FIX, name), path.join(dir, 'settings.json'))
  return loadSettings()
}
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

test('loadSettings 1.6.6: saved values kept, old checkbox/crf/boolean forms migrate in memory', async () => {
  const s = await loadFixture('settings-1.6.6.json')
  assert.equal(s.outputDir, 'C:\\Users\\tester\\Videos\\Montage Maker')
  assert.equal(s.ui.library.groupBy, 'month')
  assert.equal(s.ui.library.sort, 'modified')
  assert.equal(s.ui.zoom, 1.25)
  assert.equal(s.indexing, 'off')
  assert.equal(s.convert.crf, 20)
  assert.equal(s.convert.videoQuality, qualityFromCrf(20))
  assert.equal(s.taskConcurrency, 3)
  assert.equal(s.convertPresets[0].name, 'Phone')
  assert.equal(s.exportPresets[0].resolution, '1280x720')
  assert.equal(s.exportPresets[0].quality, 'small')
})

test('loadSettings 1.6.7: indexing level, performance and window prefs kept', async () => {
  const s = await loadFixture('settings-1.6.7.json')
  assert.equal(s.indexing, 'basic')
  assert.equal(s.indexProtected, false)
  assert.equal(s.preparation, 'balanced')
  assert.equal(s.protectNewProjects, true)
  assert.equal(s.performance.mode, 'custom')
  assert.equal(s.ui.library.groupBy, 'type')
  assert.equal(s.ui.window.startup, parseStartup('restore'), 'startup value is normalised by the shared parser')
  assert.equal(s.convert.videoQuality, 'high')
})

test('loadSettings 1.6.8: smart indexing, folders, collision and unknown fields kept', async () => {
  const s = await loadFixture('settings-1.6.8.json')
  assert.equal(s.indexing, 'smart')
  assert.equal(s.libraryDir, 'D:\\Media')
  assert.equal(s.exportCollision, 'replace')
  assert.equal(s.folders.convert, 'D:\\Out\\Convert')
  assert.ok(Array.isArray(s.folders.favorites) && s.folders.favorites.includes('D:\\Media'))
  // the default mode is stored as absent, any other saved mode is kept
  assert.equal(s.ui.workspaceMode, parseWorkspaceMode('pro') === parseWorkspaceMode(undefined) ? undefined : 'pro')
  assert.deepEqual(s.someFutureField, { kept: true })
  // UX-project-lock: existing profiles without the key migrate to ON
  assert.equal(s.lockOpenProjectsWhenAppLocks, true)
  // Explicit false is kept
  const dir = process.env.MM_STUB_USERDATA!
  writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ ...read('settings-1.6.8.json'), lockOpenProjectsWhenAppLocks: false }))
  const off = await loadSettings()
  assert.ok(off)
  assert.equal(off.lockOpenProjectsWhenAppLocks, false)
})
