import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

// CE-help-demo-i18n checkpoint 1: every 1.6.17 core-editing feature that is on develop
// has a help page, and COVERAGE.md names that page. Pages for lane B features are listed
// separately and are not asserted here until they merge.
const CORE_EDITING_PAGES: ReadonlyArray<readonly [feature: string, page: string]> = [
  ['Source and program monitors', 'docs/help/video/source-and-program-monitors.md'],
  ['Three/four-point edits', 'docs/help/video/three-four-point-edits.md'],
  ['Trim mode', 'docs/help/video/trim-mode.md'],
  ['Match frame', 'docs/help/video/match-frame.md'],
  ['J and L cuts', 'docs/help/video/jl-cuts.md'],
  ['Subclips and range markers', 'docs/help/video/subclips-and-chapters.md'],
  ['Disable clip', 'docs/help/video/disable-clip.md'],
  ['Edit index', 'docs/help/video/edit-index.md'],
  ['Lane lock and sync lock', 'docs/help/video/lane-lock-sync-lock.md'],
  ['Keyboard-first editing', 'docs/help/video/keyboard-editing.md'],
  ['Burn-in review copy', 'docs/help/video/review-copy-burn-in.md'],
]

const COVERAGE = readFileSync('docs/help/COVERAGE.md', 'utf8')

test('every 1.6.17 core-editing feature on develop has a non-empty help page', () => {
  for (const [feature, page] of CORE_EDITING_PAGES) {
    assert.ok(existsSync(page), `${feature}: ${page} exists`)
    assert.ok(statSync(page).size > 400, `${feature}: ${page} has real content`)
    const body = readFileSync(page, 'utf8')
    assert.match(body, /^# /m, `${feature}: ${page} has a heading`)
  }
})

test('COVERAGE.md names every 1.6.17 core-editing help page', () => {
  for (const [feature, page] of CORE_EDITING_PAGES) {
    const rel = page.replace(/^docs\/help\//, '')
    assert.ok(COVERAGE.includes(rel), `${feature}: COVERAGE.md links ${rel}`)
  }
})

test('the 1.6.17 manual-add footer records the lane B pages that have not merged yet', () => {
  assert.match(COVERAGE, /Manual add \(CE-help-demo-i18n, 2026-11-19\)/)
  for (const name of ['generators', 'credits-roll', 'clip-normalize-gate', 'waveform']) {
    assert.match(COVERAGE, new RegExp(name), `${name} noted as pending merge`)
  }
})
