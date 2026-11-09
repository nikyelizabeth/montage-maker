import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PAGE_DESTINATIONS, currentPage, pillDotColour, studioTabStates } from '../src/shared/pageDestinations'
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

const MODES = ['video', 'music', 'combined'] as const

test('on a page no studio tab is checked; the project studio keeps the tab stop with a hint', () => {
  for (const page of ['library', 'browser', 'split', 'convert', 'jobs', 'player'] as const) {
    const tabs = studioTabStates(MODES, 'video', page)
    assert.equal(tabs.filter((t) => t.checked).length, 0, page)
    assert.deepEqual(tabs.filter((t) => t.tabStop).map((t) => t.id), ['video'])
    assert.deepEqual(tabs.filter((t) => t.projectStudio).map((t) => t.id), ['video'])
  }
})

test('in Music Video Studio the three tabs show, Music Video checked', () => {
  const tabs = studioTabStates(MODES, 'combined', null)
  assert.deepEqual(tabs.map((t) => t.id), ['video', 'music', 'combined'])
  assert.deepEqual(tabs.filter((t) => t.checked).map((t) => t.id), ['combined'])
  assert.equal(tabs.filter((t) => t.projectStudio).length, 0)
  const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
  const fn = header.slice(header.indexOf('const studioTabs ='), header.indexOf('const barMenus'))
  assert.doesNotMatch(fn, /'combined'/, 'studioTabs no longer hides itself in Music Video Studio')
})

test('pill dot uses existing tokens: studio colour in a studio, neutral on a page, green for Browser', () => {
  assert.equal(pillDotColour('video', null), 'var(--track-5)')
  assert.equal(pillDotColour('music', null), 'var(--mirage-pink)')
  assert.equal(pillDotColour('combined', null), 'var(--mirage-violet)')
  assert.equal(pillDotColour('video', 'library'), 'var(--muted)')
  assert.equal(pillDotColour('music', 'browser'), 'var(--ok)')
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
