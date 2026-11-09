import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PAGE_DESTINATIONS, currentPage } from '../src/shared/pageDestinations'
import { commandById } from '../src/shared/commands'

const PAGES = ['home', 'library', 'player', 'browser', 'split', 'convert', 'jobs']

test('every page appears exactly once in the shared page list, each opened by a registry command', () => {
  assert.deepEqual(PAGE_DESTINATIONS.map((d) => d.id), PAGES)
  assert.equal(new Set(PAGE_DESTINATIONS.map((d) => d.label)).size, PAGES.length)
  for (const d of PAGE_DESTINATIONS) assert.ok(commandById(d.command), `${d.id}: command ${d.command} is in the registry (Ctrl K)`)
})

test('currentPage names the page, or null for a studio', () => {
  assert.equal(currentPage('browser', false), 'browser')
  assert.equal(currentPage('library', false), 'library')
  assert.equal(currentPage('montage', false), null)
  assert.equal(currentPage('montage', true), 'player')
})

test('the studio bar has one page selector: the left pill (studios + every page once), no centred page menu', () => {
  const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
  assert.doesNotMatch(header, /studio-bar-title/)
  assert.doesNotMatch(header, /title="Switch page"/)
  // The pill menu: the studios, a separator, then every page of the shared list (each once).
  const items = header.slice(header.indexOf('const pagePillItems ='), header.indexOf('const studioTabs ='))
  assert.equal(items.match(/PAGE_DESTINATIONS\.map/g)?.length, 1)
  assert.match(items, /modes\.map/)
  // Every bar that is not Home starts with the pill: Video/Music Video studio, Music studio, Player and the page bar.
  assert.equal(header.match(/\{pagePill\(/g)?.length, 4)
  // Only one Menu carries the studio-pill class (built once in pagePill).
  assert.equal(header.match(/className="studio-pill"/g)?.length, 1)
})
