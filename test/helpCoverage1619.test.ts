import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

// 1.6.19 colour help pages (COLOUR-help-i18n-debt): each user-visible feature has a page + COVERAGE row.
const PAGES = [
  'docs/help/video/colour-correction.md',
  'docs/help/video/luts.md',
  'docs/help/video/lut-export.md',
  'docs/help/video/lens-correction.md',
  'docs/help/video/heic-photos.md',
  'docs/help/video/raw-stills.md'
] as const

const COVERAGE = readFileSync('docs/help/COVERAGE.md', 'utf8')
const INDEX = readFileSync('docs/help/OFFLINE-INDEX.md', 'utf8')
const WHATS = readFileSync('docs/help/whats-new.md', 'utf8')

test('every 1.6.19 colour help page exists on disk', () => {
  for (const p of PAGES) assert.ok(existsSync(p), p)
})

test('COVERAGE.md names every 1.6.19 colour help page', () => {
  for (const p of PAGES) {
    const rel = p.replace(/^docs\/help\//, '')
    assert.ok(COVERAGE.includes(rel.replace(/\\/g, '/')), `COVERAGE.md links ${rel}`)
  }
  assert.match(COVERAGE, /Manual add \(COLOUR-help-i18n-debt, 2026-11-20\)/)
  assert.match(COVERAGE, /Manual add \(COLOUR-HEIC, 2026-11-20\)/)
  assert.match(COVERAGE, /Manual add \(COLOUR-RAW, 2026-11-20\)/)
})

test('OFFLINE-INDEX and whats-new list 1.6.19 colour topics', () => {
  assert.match(INDEX, /colour-correction/)
  assert.match(INDEX, /raw-stills/)
  assert.match(INDEX, /heic-photos/)
  assert.match(WHATS, /Release 1\.6\.19: Colour/)
  assert.match(WHATS, /Camera RAW/)
})
